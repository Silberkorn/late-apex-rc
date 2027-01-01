## Spielt den Fahrklang ab. Das Original leitet den Klang durch eigene Filter; Godot kennt dafür feste
## Effekte je Kanal. Was sich nicht ändert, wird deshalb vorab in die Schleifen gerechnet.
class_name EngineAudio
extends Node

const RATE := 44100.0
## Gesamtlautstärke; Ansagen und Hinweistöne müssen immer deutlich darüber liegen.
const VOLUME := 0.62
## Eigenklang von Chassis und Karosserie: bleibt gleich, egal wie schnell der Motor dreht. Frequenz, Güte, Pegel
const BODY := [[410.0, 2.5, 0.7], [860.0, 4.0, 1.1], [1430.0, 5.0, 1.2], [2350.0, 5.0, 0.9], [3700.0, 4.0, 0.4]]
const DIRECT := 0.4
## Mitten der 21 Regler in Godot
const BANDS := [22.0, 32.0, 44.0, 63.0, 90.0, 125.0, 175.0, 250.0, 350.0, 500.0, 700.0, 1000.0, 1400.0, 2000.0, 2800.0, 4000.0, 5600.0, 8000.0, 11000.0, 16000.0, 22000.0]
## Mitte des Abrollgeräuschs in der Schleife, Hz
const ROLL_TONE := 700.0


class Part extends RefCounted:
	var player := AudioStreamPlayer.new()
	## Ausgleich, weil die Schleife bis zum Anschlag ausgesteuert ist
	var level := 1.0
	var gain := 0.0
	var pitch := 1.0

	func move(target: float, dt: float, time: float) -> void:
		gain += (target - gain) * (1.0 - exp(-dt / time))

	func apply(shake: float = 1.0) -> void:
		player.volume_db = linear_to_db(maxf(gain * level * shake, 0.00001))
		player.pitch_scale = clampf(pitch, 0.02, 8.0)


var _parts: Dictionary[String, Part] = {}
var _flutter := PackedFloat32Array()
var _flutter_at := 0.0
var _air := AudioEffectLowPassFilter.new()
var _echo := AudioEffectReverb.new()
var _pan := AudioEffectPanner.new()
var _out := 0.0
var _near := 0.0
var _distance := NAN
var _task := -1
var _loops: Dictionary[String, Dictionary] = {}


func _ready() -> void:
	_air.cutoff_hz = 9000
	_echo.wet = 0.0
	_echo.dry = 0.0
	_echo.room_size = 0.75
	_echo.damping = 0.5
	_bus("Luft", "Fahrt", [_air, _echo, _pan])
	_bus("Antrieb", "Luft", [_body()])
	_task = WorkerThreadPool.add_task(_compute)


func _exit_tree() -> void:
	if _task >= 0:
		WorkerThreadPool.wait_for_task_completion(_task)


static func _bus(name: String, target: String, effects: Array) -> void:
	if AudioServer.get_bus_index(name) < 0:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, name)
	var i := AudioServer.get_bus_index(name)
	AudioServer.set_bus_send(i, target)
	while AudioServer.get_bus_effect_count(i):
		AudioServer.remove_bus_effect(i, 0)
	for e: AudioEffect in effects:
		AudioServer.add_bus_effect(i, e)


## Antwort eines Bandpasses mit 0 dB in der Mitte
static func _pass(f: float, hz: float, q: float) -> Vector2:
	var x := q * (f / hz - hz / f)
	return Vector2(1, -x) / (1.0 + x * x)


static func _body() -> AudioEffectEQ21:
	var eq := AudioEffectEQ21.new()
	for i: int in BANDS.size():
		# Mittel über die Breite des Reglers, sonst fehlt ein schmaler Ton zwischen zwei Reglern.
		var power := 0.0
		for k: int in 9:
			var f: float = BANDS[i] * pow(2.0, (k - 4) / 18.0)
			var sum := Vector2(DIRECT, 0)
			for b: Array in BODY:
				sum += _pass(f, b[0], b[1]) * b[2]
			power += sum.length_squared() / 9.0 / (1.0 + pow(110.0 / f, 4.0))
		eq.set_band_gain_db(i, clampf(10.0 * log(maxf(power, 0.000001)) / log(10.0), -60.0, 24.0))
	return eq


## Bandpass wie im Browser, zweimal durchlaufen, damit die Schleife ohne Knacken schließt
static func _band(samples: PackedFloat32Array, hz: float, q: float) -> PackedFloat32Array:
	var w := TAU * hz / RATE
	var alpha := sin(w) / (2.0 * q)
	var b := alpha / (1.0 + alpha)
	var a1 := -2.0 * cos(w) / (1.0 + alpha)
	var a2 := (1.0 - alpha) / (1.0 + alpha)
	var out := PackedFloat32Array()
	out.resize(samples.size())
	var x1 := 0.0
	var x2 := 0.0
	var y1 := 0.0
	var y2 := 0.0
	for turn: int in 2:
		for i: int in samples.size():
			var x := samples[i]
			var y := b * (x - x2) - a1 * y1 - a2 * y2
			x2 = x1
			x1 = x
			y2 = y1
			y1 = y
			out[i] = y
	return out


static func _wav(samples: PackedFloat32Array) -> Dictionary:
	var peak := 0.0001
	for v: float in samples:
		peak = maxf(peak, absf(v))
	var bytes := PackedByteArray()
	bytes.resize(samples.size() * 2)
	for i: int in samples.size():
		bytes.encode_s16(i * 2, roundi(samples[i] / peak * 32767.0))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = roundi(RATE)
	wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wav.loop_end = samples.size()
	wav.data = bytes
	return {"wav": wav, "level": peak}


## Läuft nebenher, denn es dauert mehrere Sekunden.
func _compute() -> void:
	var noise := EngineSound.noise_loop(RATE)
	var loops: Dictionary[String, Dictionary] = {
		"coast": _wav(EngineSound.coast_loop(RATE)), "pull": _wav(EngineSound.pull_loop(RATE)),
		"roll": _wav(_band(noise, ROLL_TONE, 0.6)), "scrub": _wav(_band(noise, 1250.0 / 0.83, 2.2)), "grass": _wav(_band(noise, 2600.0 / 1.21, 0.5)),
		"rattle": _wav(_band(EngineSound.rattle_loop(RATE), 1700, 0.8)),
	}
	_flutter = EngineSound.flutter_loop(RATE)
	_loops = loops
	_start.call_deferred()


func _start() -> void:
	for key: String in _loops:
		var p := Part.new()
		p.player.stream = _loops[key].wav
		p.level = _loops[key].level
		p.player.bus = "Antrieb" if key in ["coast", "pull"] else "Luft"
		p.pitch = {"scrub": 0.83, "grass": 1.21}.get(key, 1.0)
		p.apply()
		add_child(p.player)
		p.player.play()
		_parts[key] = p


## `quieter` macht Platz, solange jemand spricht.
func update(car: EngineSound.CarSound, at: Vec2, ear: EngineSound.Ear, quieter: bool, dt: float) -> void:
	if _parts.is_empty() or dt <= 0.0:
		return
	var level := EngineSound.sound_levels(car)
	var heard := EngineSound.hearing(ear, at)
	var shift := 1.0 if is_nan(_distance) else EngineSound.doppler(_distance, heard.distance, dt)
	_distance = heard.distance
	var v := absf(car.vx)
	var glide := func(now: float, target: float, time: float) -> float: return now + (target - now) * (1.0 - exp(-dt / time))

	_flutter_at = fposmod(_flutter_at + dt * RATE * (0.5 + v / 9.0), _flutter.size())
	# Die Schleife hat im Mittel den Pegel 0,25.
	var tremble := _flutter[int(_flutter_at)]
	var cents: float = EngineSound.CHARACTER.flutter
	var rate := maxf(0.02, level.revs / EngineSound.LOOP_REVS * shift)
	for key: String in ["coast", "pull"]:
		var p := _parts[key]
		p.set_meta("rate", glide.call(p.get_meta("rate", rate), rate, 0.025))
		p.pitch = p.get_meta("rate") * pow(2.0, tremble * cents * 4.0 / 1200.0)
	_parts.roll.pitch = glide.call(_parts.roll.pitch, (450.0 + v * 55.0) / ROLL_TONE, 0.06)
	_parts.coast.move(level.coast, dt, 0.04)
	_parts.pull.move(level.pull, dt, 0.03)
	_parts.roll.move(level.roll * 0.8, dt, 0.06)
	_parts.scrub.move(level.scrub * 0.9, dt, 0.05)
	_parts.grass.move(level.grass * 0.7, dt, 0.05)
	_parts.rattle.move(level.rattle * EngineSound.CHARACTER.rattle * 0.45, dt, 0.06)
	for key: String in _parts:
		_parts[key].apply(1.0 + tremble * cents * 0.045 if key in ["coast", "pull"] else 1.0)

	_air.cutoff_hz = glide.call(_air.cutoff_hz, heard.cutoff, 0.05)
	_pan.pan = glide.call(_pan.pan, heard.pan, 0.05)
	_near = glide.call(_near, heard.gain, 0.05)
	_echo.dry = _near
	# Der Nachhall wird mit der Entfernung kaum leiser, deshalb klingt „weit weg“ halliger.
	# Im Freien gibt es keinen: Dort stehen keine Wände, die ihn zurückwerfen.
	_echo.wet = 0.17 if car.indoor else 0.0
	_out = glide.call(_out, VOLUME * (0.4 if quieter else 1.0), 0.04 if quieter else 0.15)
	_volume()


func _volume() -> void:
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Luft"), linear_to_db(maxf(_out, 0.00001)))


func stop() -> void:
	_distance = NAN
	_out = 0.0
	_volume()
