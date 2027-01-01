## Töne und Ansagen. Ansagen sind Aufnahmen und klingen überall gleich; die Systemstimme
## springt nur ein, wenn eine Aufnahme fehlt. Zeitkritisches kommt zusätzlich als Ton.
class_name CoachAudio
extends Node

const RATE := 44100
const VOICES := "res://assets/stimme/%s/%s.mp3"

## Hinweistöne und Fahrgeräusche haben eigene Regler; Ansagen werden gar nicht erst gestartet.
var _sounds := {"voice": true, "signals": true, "car": true}
var _muted := false
var _speaker := AudioStreamPlayer.new()
var _players: Array[AudioStreamPlayer] = []
var _next := 0
var _tones: Dictionary[String, AudioStreamWAV] = {}
var _engine: EngineAudio


func _ready() -> void:
	for bus: String in ["Hinweise", "Fahrt"]:
		if AudioServer.get_bus_index(bus) < 0:
			AudioServer.add_bus()
			AudioServer.set_bus_name(AudioServer.bus_count - 1, bus)
	add_child(_speaker)
	for i: int in 8:
		_players.append(AudioStreamPlayer.new())
		add_child(_players[i])
	_engine = EngineAudio.new()
	add_child(_engine)
	set_sounds(_sounds)


func set_muted(muted: bool) -> void:
	_muted = muted
	AudioServer.set_bus_mute(0, muted)
	if muted:
		hush()


func set_sounds(sounds: Dictionary) -> void:
	_sounds = sounds.duplicate()
	AudioServer.set_bus_mute(AudioServer.get_bus_index("Hinweise"), not sounds.signals)
	AudioServer.set_bus_mute(AudioServer.get_bus_index("Fahrt"), not sounds.car)
	if not sounds.voice:
		hush()


## Es spricht immer nur eine Ansage: Die neueste ist die wichtigste.
func hush() -> void:
	_speaker.stop()
	if DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH) and DisplayServer.tts_is_speaking():
		DisplayServer.tts_stop()


func say(text: String, rate: float = 1.05) -> void:
	if _muted or not _sounds.voice:
		return
	hush()
	var file := VOICES % [I18n.language, Voice.voice_key(text)]
	if ResourceLoader.exists(file):
		_speaker.stream = load(file)
		_speaker.play()
		return
	if DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		var voices := DisplayServer.tts_get_voices_for_language(I18n.language)
		if voices:
			DisplayServer.tts_speak(text, voices[0], 50, 1.0, rate)


static func _wave(from: float, to: float, seconds: float, volume: float, type: String, delay: float) -> AudioStreamWAV:
	var lead := roundi(delay * RATE)
	var n := roundi(seconds * RATE)
	var out := PackedByteArray()
	out.resize((lead + n) * 2)
	var phase := 0.0
	var fade := maxf(0.01, seconds - 0.05)
	for i: int in n:
		var t := float(i) / RATE
		phase += (from + (to - from) * t / seconds) / RATE
		var at := phase - floorf(phase)
		var v := sin(at * TAU)
		if type == "triangle":
			v = 1.0 - 4.0 * absf(fposmod(at + 0.25, 1.0) - 0.5)
			v = -v
		elif type == "square":
			v = 1.0 if at < 0.5 else -1.0
		var level := t / 0.01 if t < 0.01 else 1.0 if t < fade else maxf(0.0, (seconds - t) / (seconds - fade))
		out.encode_s16((lead + i) * 2, roundi(v * level * volume * 32767.0))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = out
	return wav


func _tone(from: float, to: float, seconds: float, volume: float, type: String = "sine", delay: float = 0.0, bus: String = "Hinweise") -> void:
	var key := "%.0f/%.0f/%.2f/%.2f/%s/%.2f" % [from, to, seconds, volume, type, delay]
	if not _tones.has(key):
		_tones[key] = _wave(from, to, seconds, volume, type, delay)
	var p := _players[_next]
	_next = (_next + 1) % _players.size()
	p.bus = bus
	p.stream = _tones[key]
	p.play()


## Gleitet so lange abwärts, wie ruhiges Zurückführen dauern soll: Man hört das Tempo.
func unwind_glide() -> void:
	_tone(880, 440, 0.6, 0.28, "triangle")
	_tone(440, 440, 0.18, 0.22, "triangle", 0.6)


func turn_in() -> void:
	_tone(440, 660, 0.18, 0.18, "triangle")


## 3, 2, 1 kurz und steigend, 0 = lang und tief: bremsen.
func brake_count(n: int) -> void:
	if n == 0:
		_tone(330, 330, 0.32, 0.35, "square")
	else:
		_tone(1100 - n * 130, 1100 - n * 130, 0.07, 0.2)


func cone() -> void:
	_tone(180, 70, 0.14, 0.4, "triangle", 0.0, "Fahrt")


## Aufsetzen nach einem Sprung, `speed` in m/s
func land(speed: float) -> void:
	# Auf Zehntel gerundet, damit die Töne wiederverwendet werden
	var force := roundf(minf(1.0, speed / 3.0) * 10.0) / 10.0
	_tone(120, 48, 0.09 + 0.05 * force, 0.16 + 0.22 * force, "triangle", 0.0, "Fahrt")


func star(index: int) -> void:
	var hz: float = [660.0, 830.0, 990.0][mini(index, 2)]
	_tone(hz, hz, 0.22, 0.25, "triangle", index * 0.28)


func lap() -> void:
	_tone(740, 740, 0.1, 0.22)
	_tone(990, 990, 0.2, 0.22, "sine", 0.12)


## Fahrklang des Autos, wie er am Standort `ear` ankommt; einmal je Bild aufrufen.
func drive(sound: EngineSound.CarSound, at: Vec2, ear: EngineSound.Ear, dt: float) -> void:
	_engine.update(sound, at, ear, _speaker.playing, dt)


func stop_engine() -> void:
	_engine.stop()
