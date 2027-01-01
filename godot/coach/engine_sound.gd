## Fahrklang des elektrischen Tourenwagens, ohne Wiedergabe. Entspricht src/coach/engineSound.ts.
class_name EngineSound
extends RefCounted

## Motordrehzahl (1/s), bei der die Schleifen aufgenommen sind.
const LOOP_REVS := 200
const LOOP_SECONDS := 3
const LOOP_TURNS := LOOP_REVS * LOOP_SECONDS
const SPEED_OF_SOUND := 343.0
## Riemenrad auf der Mittelwelle, rund 4,7-mal langsamer als der Motor.
const PULLEY_TEETH := 20
const PULLEY_TURNS := 128

## Nach Hörproben ausgewählt. Mehr teeth und rattle klingt ruppiger.
const CHARACTER := {
	"hum": 1.0,
	"teeth": 0.7,
	"rattle": 0.5,
	"flutter": 10.0,
}


class CarSound extends RefCounted:
	var vx: float
	## -1 = volle Bremse, 0 = Motor läuft leer mit, +1 = volle Motorkraft
	var motor_load: float
	var slide: float
	var gear_ratio: float
	var wheel_radius: float
	var on_grass: bool
	var indoor: bool
	var airborne: bool


class SoundLevels extends RefCounted:
	var revs: float
	var coast: float
	var pull: float
	var roll: float
	var scrub: float
	var grass: float
	var rattle: float


## Wo der Fahrer steht und wohin er schaut. right zeigt im Bild nach rechts.
class Ear extends Vec2:
	var height: float
	var right: Vec2


class Hearing extends RefCounted:
	var gain: float
	var pan: float
	var cutoff: float
	var distance: float


static func sound_levels(c: CarSound) -> SoundLevels:
	var v := absf(c.vx)
	var revs := v / (TAU * c.wheel_radius) * c.gear_ratio
	var spinning := MathUtil.smooth(4.0, 60.0, revs)
	# Nur der Motor reagiert auf den Hebel: Gas weg muss man sofort hören.
	var motor_load := c.motor_load if c.motor_load >= 0.0 else -c.motor_load * 0.55
	var pace := 0.35 + 0.65 * clampf(revs / 300.0, 0.0, 1.0)
	var levels := SoundLevels.new()
	levels.revs = revs
	levels.coast = spinning * pace * 0.5
	levels.pull = spinning * pace * sqrt(clampf(motor_load, 0.0, 1.0))
	levels.roll = (0.0 if c.airborne else (0.3 if c.on_grass else 1.0)) * pow(clampf(v / 12.0, 0.0, 1.0), 1.4)
	levels.scrub = 0.0 if c.on_grass else c.slide * MathUtil.smooth(1.0, 5.0, v)
	levels.grass = MathUtil.smooth(0.2, 4.0, v) if c.on_grass else 0.0
	levels.rattle = 0.0 if c.airborne else pow(clampf(v / 11.0, 0.0, 1.0), 1.2) * (1.6 if c.on_grass else 1.0)
	return levels


static func hearing(ear: Ear, car: Vec2) -> Hearing:
	var dx := car.x - ear.x
	var dy := car.y - ear.y
	var distance := sqrt(dx * dx + dy * dy + ear.height * ear.height)
	var heard := Hearing.new()
	heard.gain = 1.0 / (1.0 + distance / 7.0)
	heard.pan = clampf((dx * ear.right.x + dy * ear.right.y) / maxf(distance, 1.0) * 0.7, -0.7, 0.7)
	heard.cutoff = 15000.0 / (1.0 + distance / 14.0)
	heard.distance = distance
	return heard


## Sprünge beim Zurücksetzen ändern die Tonhöhe nicht.
static func doppler(before: float, now: float, dt: float) -> float:
	var away := (now - before) / dt if dt > 0.0 else 0.0
	return 1.0 if absf(away) > 25.0 else SPEED_OF_SOUND / (SPEED_OF_SOUND + away)


## Läuft leer mit: überwiegend Riemen und Lager.
static func coast_loop(rate: float) -> PackedFloat32Array:
	var teeth := _teeth_loop(rate, 1, 0.45)
	var hum := _hum_loop(rate, [[1, 0.5], [2, 0.3], [6, 0.35]], 2)
	return _normalize(_mix(teeth, CHARACTER.teeth, hum, CHARACTER.hum * 0.4))


## Unter Last: Magnetfeld des 2-poligen Motors und Riemen unter Zug.
static func pull_loop(rate: float) -> PackedFloat32Array:
	var teeth := _teeth_loop(rate, 3, 0.7)
	var hum := _hum_loop(rate, [[1, 0.25], [2, 0.3], [6, 1.0], [12, 0.45], [18, 0.15]], 4)
	return _normalize(_mix(teeth, CHARACTER.teeth, hum, CHARACTER.hum))


## Die Stärke jedes Zahns wiederholt sich je Umdrehung. Zeitpunkt und Härte schwanken.
static func _teeth_loop(rate: float, initial: int, hardness: float) -> PackedFloat32Array:
	var out := _buffer(rate, LOOP_SECONDS)
	var random := _Seeded.new(initial)
	var wear := PackedFloat64Array()
	for k: int in PULLEY_TEETH:
		wear.append(0.55 + 0.9 * random.next())
	var hits := PULLEY_TEETH * PULLEY_TURNS
	var gap := float(out.size()) / hits
	var length := ceili(gap * 0.9)
	for k: int in hits:
		var at := (k + (random.next() - 0.5) * 0.22) * gap
		var force := wear[k % PULLEY_TEETH] * (0.7 + 0.6 * random.next())
		var start := MathUtil.round_js(at) + out.size()
		for i: int in length:
			var fade := exp(-6.0 * i / length)
			var knock := sin(TAU * i / (gap * 0.5))
			# Am Ende umbrechen, damit die Schleife nicht knackt.
			out[(start + i) % out.size()] += force * fade * (knock + (random.next() * 2.0 - 1.0) * hardness * 1.6)
	return _normalize(out)


## Magnetisches Singen: je Ordnung ein schmales Tonbündel statt eines reinen Tons.
static func _hum_loop(rate: float, orders: Array, initial: int) -> PackedFloat32Array:
	var out := _buffer(rate, LOOP_SECONDS)
	var random := _Seeded.new(initial)
	for pair: Array in orders:
		var order: int = pair[0]
		var level: float = pair[1]
		for k: int in range(-5, 6):
			var spread := 1.0 if k == 0 else 0.5 * exp(-k * k / 9.0) * (0.5 + 0.5 * random.next())
			var cycles := MathUtil.round_js(order * LOOP_TURNS + k * (9.0 + order * 2.7))
			_add_tone(out, cycles, level * spread, random.next() * TAU)
	return _normalize(out)


## Gedrehter Zeiger statt Sinus je Abtastwert: Die Schleifen entstehen beim Start.
static func _add_tone(out: PackedFloat32Array, cycles: int, level: float, phase: float) -> void:
	var step := TAU * cycles / out.size()
	var cosine := cos(step)
	var sine := sin(step)
	var re := cos(phase) * level
	var im := sin(phase) * level
	for i: int in out.size():
		out[i] += im
		var next := re * cosine - im * sine
		im = re * sine + im * cosine
		re = next


static func _mix(a: PackedFloat32Array, level_a: float, b: PackedFloat32Array, level_b: float) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(a.size())
	for i: int in out.size():
		# Schon nach dem ersten Anteil rundet das Float32Array.
		out[i] = a[i] * level_a
		out[i] += b[i] * level_b
	return out


## Unregelmäßiges Schwanken (2 bis 30 Hz) durch Bodenwellen, Spiel im Antrieb und Reifen.
static func flutter_loop(rate: float) -> PackedFloat32Array:
	var out := _buffer(rate, LOOP_SECONDS)
	var random := _Seeded.new(5)
	for hz: int in range(2, 31):
		var cycles := MathUtil.round_js(hz * LOOP_SECONDS + random.next() * 2.0)
		_add_tone(out, cycles, 1.0 / sqrt(hz), random.next() * TAU)
	return _normalize(out)


## Karosserie und Akku klappern auf dem Asphalt.
static func rattle_loop(rate: float) -> PackedFloat32Array:
	var out := _buffer(rate, LOOP_SECONDS)
	var random := _Seeded.new(6)
	var length := MathUtil.round_js(rate * 0.012)
	for k: int in 38 * LOOP_SECONDS:
		var at := floori(random.next() * out.size())
		var force := pow(random.next(), 2.5)
		for i: int in length:
			out[(at + i) % out.size()] += force * (random.next() * 2.0 - 1.0) * exp(-7.0 * i / length)
	return _normalize(out)


## Rückwürfe von Zaun, Zelten und Bäumen, dann schnell verklingend.
static func outdoor_echo(rate: float, channel: int) -> PackedFloat32Array:
	return _echo(rate, 7 + channel, 0.45, 0.012, 0.12, 13.0, 0.006,
			[[0.021, 0.7], [0.037, 0.5], [0.058, 0.42], [0.094, 0.3]])


## Harte Wände und niedrige Decke, dichter und länger als im Freien.
static func hall_echo(rate: float, channel: int) -> PackedFloat32Array:
	return _echo(rate, 17 + channel, 0.95, 0.006, 0.2, 6.2, 0.004,
			[[0.008, 0.6], [0.015, 0.55], [0.027, 0.45], [0.043, 0.35], [0.061, 0.3]])


static func _echo(rate: float, initial: int, seconds: float, delay: float, level: float,
		decay: float, jitter: float, reflections: Array) -> PackedFloat32Array:
	var out := _buffer(rate, seconds)
	var random := _Seeded.new(initial)
	for i: int in out.size():
		var s := i / rate
		if s > delay:
			out[i] = (random.next() * 2.0 - 1.0) * level * exp(-s * decay)
	for pair: Array in reflections:
		var at := MathUtil.round_js((float(pair[0]) + random.next() * jitter) * rate)
		out[at] += float(pair[1])
	return _normalize(out)


## Reifenrauschen, langsam an- und abschwellend wie eine unebene Fahrbahn.
static func noise_loop(rate: float) -> PackedFloat32Array:
	var out := _buffer(rate, LOOP_SECONDS)
	var n := out.size()
	var random := _Seeded.new(3)
	for i: int in n:
		var wave := 1.0 + 0.16 * sin(TAU * 23 * i / n) + 0.12 * sin(TAU * 37 * i / n) + 0.1 * sin(TAU * 61 * i / n)
		out[i] = (random.next() * 2.0 - 1.0) * wave
	return _normalize(out)


static func _buffer(rate: float, seconds: float) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(MathUtil.round_js(rate * seconds))
	return out


## Auf gleiche mittlere Lautstärke bringen, damit die Pegel vergleichbar sind.
static func _normalize(out: PackedFloat32Array) -> PackedFloat32Array:
	var sum := 0.0
	for v: float in out:
		sum += v * v
	var scale := 0.25 / sqrt(sum / out.size())
	for i: int in out.size():
		out[i] *= scale
	return out


class _Seeded extends RefCounted:
	var _a: int

	func _init(initial: int) -> void:
		_a = initial * 0x9e3779b9

	func next() -> float:
		# Wie Math.imul nur die unteren 32 Bit behalten. So schiebt >> wie >>> Nullen nach.
		_a = (_a + 0x6d2b79f5) & 0xFFFFFFFF
		var t := ((_a ^ (_a >> 15)) * (1 | _a)) & 0xFFFFFFFF
		t = ((t + (t ^ (t >> 7)) * (61 | t)) ^ t) & 0xFFFFFFFF
		return (t ^ (t >> 14)) / 4294967296.0
