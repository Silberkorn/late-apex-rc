## Sagt Kurven an, zählt zum Bremspunkt herunter und bewertet jede Durchfahrt.
class_name BrakeCoach
extends RefCounted

var corners: Array[RaceCorner]
var _line: Path
var _profile: SpeedProfile
var _index := 0
var _rec := Braking.Recording.new()
var _next_count := 3
var _announced := false
## Erst ab einem vollständig gefahrenen Abschnitt werten.
var _complete := false


func _init(line: Path, profile: SpeedProfile, race_corners: Array[RaceCorner], start_s: float) -> void:
	_line = line
	_profile = profile
	corners = race_corners
	for i: int in corners.size():
		if line.wrap_s(start_s - corners[i].from) < line.wrap_s(corners[i].to - corners[i].from):
			_index = i
			break
	var c := corner()
	_complete = line.wrap_s(start_s - c.from) <= maxf(0.0, line.delta(c.from, c.s_brake)) + 0.1


func corner() -> RaceCorner:
	return corners[_index]


## Sekunden bis zum Bremspunkt, NAN wenn für diese Kurve nicht gebremst werden muss.
func seconds_to_brake(s: float, speed: float) -> float:
	var c := corner()
	if not c.needs_brake or _line.delta(s, c.s_apex) < 0.0:
		return NAN
	var point := Braking.brake_point_for(_line, _profile, c, speed)
	return NAN if is_nan(point) else _line.delta(s, point) / maxf(1.0, speed)


## `hit`: gerade spürbar an eine Bande gestoßen. Ereignisse: `announce` mit Kurve,
## `count` (3, 2, 1 und 0 = jetzt bremsen) und `corner` mit dem Ergebnis.
func update(dt: float, s: float, offset: float, speed: float, throttle: float, on_track: bool, hit: bool = false) -> Array[Dictionary]:
	var events: Array[Dictionary] = []
	var c := corner()
	_rec.time += dt
	if not on_track:
		_rec.off_track = true
	if hit:
		_rec.hit = true

	var to_apex := _line.delta(s, c.s_apex)
	if not _announced and to_apex / maxf(2.0, speed) < 1.9:
		_announced = true
		events.append({"type": "announce", "corner": c.id})
	var eta := seconds_to_brake(s, speed)
	if not is_nan(eta) and _next_count >= 0 and is_nan(_rec.brake_delta) and eta <= _next_count * Braking.COUNT_INTERVAL:
		while _next_count > 0 and eta <= (_next_count - 1) * Braking.COUNT_INTERVAL:
			_next_count -= 1
		events.append({"type": "count", "n": _next_count})
		_next_count -= 1
	if is_nan(_rec.brake_delta) and throttle < -0.12 and to_apex > 0.0 and c.needs_brake:
		var ideal := Braking.brake_point_for(_line, _profile, c, speed)
		_rec.brake_delta = 0.0 if is_nan(ideal) else _line.delta(ideal, s)
	if _line.delta(c.s_entry, s) > -Braking.MEASURE_BEFORE and _line.delta(s, c.s_exit) > -Braking.MEASURE_AFTER:
		_rec.min_speed = minf(_rec.min_speed, speed)
	if absf(to_apex) < 0.8:
		_rec.apex_miss = minf(_rec.apex_miss, absf(offset))

	if _line.delta(c.to, s) >= 0.0 and _line.delta(c.s_apex, s) > 0.0:
		if _complete:
			events.append({"type": "corner", "result": Braking.judge_corner(c, _rec)})
		_index = (_index + 1) % corners.size()
		_rec = Braking.Recording.new()
		_next_count = 3
		_announced = false
		_complete = true
	return events
