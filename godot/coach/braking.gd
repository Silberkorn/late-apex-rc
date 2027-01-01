## Kurven mit ihren Bremspunkten und die Wahl des einen Hinweises, der am meisten bringt.
class_name Braking
extends RefCounted

## Das Tempo in der Kurve wird von kurz davor bis kurz danach gemessen, m
const MEASURE_BEFORE := 1.5
const MEASURE_AFTER := 0.5
const COUNT_INTERVAL := 0.32


## Was in einer Kurve gemessen wurde
class Recording extends RefCounted:
	var time := 0.0
	## m, positiv = zu spät; NAN = nicht gebremst
	var brake_delta := NAN
	var min_speed := INF
	var apex_miss := INF
	var off_track := false
	var hit := false


static func build_race_corners(center: Path, line: Path, profile: SpeedProfile, ids: Array[String]) -> Array[RaceCorner]:
	var v := profile.target
	var n := v.size()
	var step := line.step()
	var corners: Array[RaceCorner] = []
	var apexes := PackedInt32Array()
	for c: PathCorner in center.corners():
		var corner := RaceCorner.new()
		corner.dir = c.dir
		corner.s_entry = line.project(center.at(c.s_entry)).s
		corner.s_exit = line.project(center.at(c.s_exit)).s
		var entry := line.index_at(corner.s_entry)
		var apex := entry
		for i: int in MathUtil.round_js(line.wrap_s(corner.s_exit - corner.s_entry) / step) + 1:
			if v[(entry + i) % n] < v[apex]:
				apex = (entry + i) % n
		corners.append(corner)
		apexes.append(apex)
	for k: int in corners.size():
		var c := corners[k]
		var apex := apexes[k]
		# Gebremst wird ab dem höchsten Tempo zwischen dem vorigen und diesem Scheitel.
		var prev_apex := apexes[(k - 1 + corners.size()) % corners.size()]
		var brake := apex
		var i := apex
		while i != prev_apex:
			if v[i] > v[brake]:
				brake = i
			i = (i - 1 + n) % n
		# Den flachen Teil (Vollgas am Limit) nicht als Bremszone zählen.
		while brake != apex and v[brake] - v[(brake + 5) % n] < 0.12:
			brake = (brake + 1) % n
		c.id = ids[k] if k < ids.size() else str(k + 1)
		c.s_brake = line.points[brake].s
		c.s_apex = line.points[apex].s
		c.needs_brake = v[brake] - v[apex] > 1.2
		c.ideal_speed = v[apex]
		c.ideal_minimum = INF
		var span := line.wrap_s(c.s_exit - c.s_entry) + MEASURE_BEFORE + MEASURE_AFTER
		var s := 0.0
		while s <= span:
			c.ideal_minimum = minf(c.ideal_minimum, v[line.index_at(c.s_entry - MEASURE_BEFORE + s)])
			s += step
	for k: int in corners.size():
		var c := corners[k]
		var prev := corners[(k - 1 + corners.size()) % corners.size()]
		var early := line.wrap_s(c.s_brake - 2.0)
		c.from = early if line.delta(prev.s_apex, early) > 1.0 else line.wrap_s(prev.s_apex + 1.0)
	for k: int in corners.size():
		var c := corners[k]
		c.to = corners[(k + 1) % corners.size()].from
		for i: int in MathUtil.round_js(line.wrap_s(c.to - c.from) / step):
			c.ideal_time += step / v[line.index_at(c.from + i * step)]
	return corners


## Bremspunkt für die tatsächliche Geschwindigkeit: Wer langsamer ankommt, darf
## später bremsen. Rückgabe als Position auf der Linie, NAN = nicht nötig.
static func brake_point_for(line: Path, profile: SpeedProfile, corner: RaceCorner, speed: float) -> float:
	if speed <= corner.ideal_speed + 0.3:
		return NAN
	var i := line.index_at(corner.s_apex)
	var n := line.points.size()
	for k: int in ceili(n / 2.0):
		if profile.brake_limit[i] >= speed:
			return line.points[i].s
		i = (i - 1 + n) % n
	return line.points[i].s


## Wählt den einen Hinweis, der am meisten bringt. Ohne Bremsung fehlt `brakeDelta`.
static func judge_corner(corner: RaceCorner, rec: Recording) -> Dictionary:
	var result := {
		"corner": corner.id,
		"minSpeed": rec.min_speed if is_finite(rec.min_speed) else 0.0,
		"apexMiss": rec.apex_miss if is_finite(rec.apex_miss) else 0.0,
		"loss": rec.time - corner.ideal_time,
	}
	if not is_nan(rec.brake_delta):
		result.brakeDelta = rec.brake_delta
	result.tip = _tip(corner, rec, result)
	return result


static func _tip(corner: RaceCorner, rec: Recording, result: Dictionary) -> String:
	var slow: float = corner.ideal_minimum - result.minSpeed
	# Vergleiche mit NAN sind immer falsch: Ohne Bremsung greift keiner davon.
	var delta := rec.brake_delta
	if rec.off_track:
		return "brakeLate" if delta > 0.6 else "offTrack"
	if rec.hit:
		return "brakeLate" if delta > 0.6 else "barrier"
	if is_nan(delta):
		if corner.needs_brake and slow < -0.6:
			return "noBrake"
	elif delta > 0.9:
		return "brakeLate"
	# Früh angebremst, aber keine Zeit verloren: Das ist kein Fehler.
	elif delta < -1.2 and result.loss > 0.05:
		return "brakeEarly"
	if slow < -0.8 and result.apexMiss > 0.6:
		return "tooFast"
	if result.apexMiss > 0.6:
		return "missedApex"
	if slow > 0.9:
		return "tooSlow"
	# Kurve in Ordnung, Zeit trotzdem weg: Sie ging auf der Geraden davor verloren.
	if result.loss > 0.35:
		return "lowGas"
	return "clean"
