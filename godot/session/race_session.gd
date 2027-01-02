## Ganze Runden oder eine einzeln geübte Kurve auf einer Rennstrecke.
class_name RaceSession
extends RefCounted

const LAPS_PER_STINT := 5
const TRIES_PER_DRILL := 8
const DRILL_RUN_UP := 13.0
## Halbe Autobreite: erst wenn das ganze Auto daneben ist, zählt es als abgekommen.
const HALF_CAR := 0.1
## m/s quer zur Bande: darunter ist es nur ein Anlehnen.
const HARD_HIT := 0.8
## Ab diesem Zeitverlust lohnt es sich, eine Kurve zu üben, s
const WORTH_IT := 0.12

var circuit: Circuit
var car: Car
var coach: BrakeCoach
## ready, driving oder finished
var state := "ready"
## Index der Kurve, die einzeln geübt wird; -1 = ganze Runden
var drill := -1
var s := 0.0
var guide := 0.0
var lap_time := 0.0
var on_track := true
## Stärkster Stoß an eine Bande in diesem Schritt, m/s
var impact := 0.0
## Je Runde `seconds`, `valid` (zählt als Bestzeit) und `results`
var laps: Array[Dictionary] = []
var results: Array[Dictionary] = []
var _valid := true
var _lap_results: Array[Dictionary] = []
var _travelled := 0.0
## Wo das Auto zuletzt auf Rädern und auf der Strecke war, m auf der Ideallinie
var _left_at := 0.0
var _stuck_for := 0.0
var _spot: HelpSpot
var _watch: CrashWatch
var _pending_restart := 0.0
## Nur im Gelände: Boden unter dem Auto, auf oder unter der Brücke
var _level: Level
var _ground := Callable()


func _init(course: Circuit, spec: CarSpec, corner: int = -1) -> void:
	circuit = course
	drill = corner
	car = Car.new(spec)
	_watch = CrashWatch.new(car)
	_spot = HelpSpot.new(circuit.line)
	if circuit.land:
		_level = Level.new(circuit.land.relief, car)
		_ground = _level.ground
	_place_at_start()


## Stellt das Auto auf die Ideallinie.
func _place(at: float, speed: float = 0.0) -> void:
	var p := circuit.line.at(at)
	var bridge := circuit.bridge
	s = at
	if _level:
		_level.place(bridge != null and at > bridge.from - 0.5 and at < bridge.to + 0.5)
	car.reset(p.x, p.y, p.heading, speed, _ground)


func is_drill() -> bool:
	return drill >= 0


## Ganze Runden bzw. Versuche, die schon gewertet sind
func completed() -> int:
	return results.size() if is_drill() else laps.size()


func _place_at_start() -> void:
	var line := circuit.line
	var corners := circuit.corners
	var at := line.wrap_s(-0.6)
	var speed := 0.0
	if is_drill():
		var c := corners[drill]
		var previous := corners[(drill - 1 + corners.size()) % corners.size()]
		var room := line.wrap_s(c.from - previous.s_apex)
		at = line.wrap_s(c.from - minf(DRILL_RUN_UP, room))
		speed = circuit.profile.target[line.index_at(at)] * 0.92
	_place(at, speed)
	_left_at = at
	coach = BrakeCoach.new(line, circuit.profile, corners, at)
	state = "ready"
	lap_time = 0.0
	_travelled = 0.0
	_lap_results = []
	_valid = true
	_stuck_for = 0.0
	_watch.reset()
	_pending_restart = 0.0


## Kann das Auto nicht mehr selbst weiterfahren? Hinter einer Bande kommt es auch nicht allein zurück.
func crashed() -> bool:
	return state == "driving" and (_watch.crashed() or (circuit.barriers != null and not on_track))


## Der Streckenposten stellt das Auto dort auf die Ideallinie, wo es gerade fährt oder abgeflogen ist.
func marshal() -> Array[Dictionary]:
	if state != "driving":
		return []
	# Nur wer wirklich hängt, kommt beim dritten Mal weiter vorn auf die Strecke. Sonst könnte man sich um die Runde drücken.
	var crash := crashed()
	var at := _spot.next(_left_at) if crash else _left_at
	var moving := crash and _spot.moving()
	# Beim Üben einer Kurve beginnt der Versuch von vorn, außer das Auto schafft es dort gar nicht.
	if is_drill() and not moving:
		_place_at_start()
		return [{"type": "reset"}]
	var line := circuit.line
	var to := at if moving else Marshal.before_wall(line, circuit.land.relief if circuit.land else null, at)
	_travelled += line.delta(s, to)
	_place(to)
	_left_at = to
	# Wer weit abgekürzt hat, ist für den Bremscoach schon Kurven weiter. Eine unterbrochene Kurve zählt nicht.
	var fresh := BrakeCoach.new(line, circuit.profile, circuit.corners, s)
	if not is_drill() and (not crash or fresh.corner() != coach.corner()):
		coach = fresh
	_valid = false
	_stuck_for = 0.0
	_watch.reset()
	return [{"type": "reset"}]


## Ereignisse: die des Bremscoachs, dazu `start`, `lap` mit der Runde, `reset` und `finish`
func update(dt: float, input: DriverInput) -> Array[Dictionary]:
	var line := circuit.line
	if state == "finished":
		return []
	if state == "ready":
		if input.lever() < 0.3:
			return []
		state = "driving"
		return [{"type": "start"}]
	if _pending_restart > 0.0:
		_pending_restart -= dt
		if _pending_restart <= 0.0:
			_place_at_start()
		else:
			_move(dt, input)
		return []

	_move(dt, input)
	_watch.update(dt, input)
	var p := line.project(car, s)
	# Weit weg von der bisherigen Stelle: Auto ist quer über das Gelände gefahren.
	if absf(p.offset) > 4.0:
		p = line.project(car)
	_travelled += line.delta(s, p.s)
	s = p.s
	# Zwischen Banden zählt, ob eine zwischen Auto und Ideallinie steht: Dann ist es in der falschen Gasse.
	# Auf der Brücke zählt nur ihr Geländer, darunter stehen die Böcke.
	on_track = (_level != null and _level.on_deck) or circuit.barriers.open(car, line.at(p.s)) if circuit.barriers else _beside() < HALF_CAR
	if not on_track:
		_valid = false
	elif not _watch.crashed():
		_left_at = s
	if not is_drill():
		_spot.update(s)
	lap_time += dt
	guide = lerpf(guide, Autopilot.ideal_steer(car, line, s, 0.35 + car.speed() * 0.09), 1.0 - exp(-14.0 * dt))

	# In der Luft senkt die Bremse nur die Nase, das ist kein Bremspunkt.
	var events := coach.update(dt, p.s, p.offset, car.speed(), 0.0 if car.airborne else input.lever(), on_track, impact > HARD_HIT)
	# Beim Üben einer Kurve führt der Anlauf durch die Kurve davor; die zählt nicht.
	if is_drill():
		var target := circuit.corners[drill].id
		events = events.filter(func(e: Dictionary) -> bool: return e.type != "corner" or e.result.corner == target)
	var judged: Array[Dictionary] = []
	for e: Dictionary in events:
		if e.type == "corner":
			judged.append(e.result)
	_lap_results.append_array(judged)

	if is_drill():
		if judged:
			results.append(judged[0])
			_spot.reset()
			if results.size() >= TRIES_PER_DRILL:
				events.append(_finish())
			else:
				_pending_restart = 1.6
	elif _travelled > line.length * 0.8 and p.s < line.length * 0.2:
		var lap := {"seconds": lap_time, "valid": _valid, "results": _lap_results}
		laps.append(lap)
		results.append_array(_lap_results)
		events.append({"type": "lap", "lap": lap})
		lap_time = 0.0
		_travelled = 0.0
		_lap_results = []
		_valid = on_track
		if laps.size() >= LAPS_PER_STINT:
			events.append(_finish())

	_stuck_for = _stuck_for + dt if crashed() else 0.0
	if _stuck_for > 2.0:
		events.append_array(marshal())
	return events


func _finish() -> Dictionary:
	state = "finished"
	return {"type": "finish"}


## Wie weit das Auto neben der Fahrbahn ist, m; negativ = darauf
func _beside() -> float:
	var hit := circuit.center.project(car)
	var i := circuit.center.index_at(hit.s)
	if circuit.land and circuit.land.relief.on_bank(car):
		return 0.0
	return hit.offset - circuit.room.left[i] if hit.offset > 0.0 else -hit.offset - circuit.room.right[i]


func _move(dt: float, input: DriverInput) -> void:
	var barriers := circuit.barriers
	var surface := circuit.track.surface if on_track else circuit.track.outside
	impact = 0.0
	if _level:
		_level.update()
		var boards := barriers if barriers else circuit.land.boards
		if _level.on_deck:
			boards = circuit.land.rails
		impact = boards.drive(car, dt, input, surface, _ground)
		if not barriers:
			circuit.keep_inside(car)
	elif barriers:
		impact = barriers.drive(car, dt, input, surface)
	else:
		car.update(dt, input, surface)
		circuit.keep_inside(car)


## Die Kurve, die am meisten Zeit kostet und zu der es einen Tipp gibt. Leer, wenn nirgends nennenswert Zeit liegen bleibt.
static func recommend(summary: Array[Dictionary]) -> Dictionary:
	for entry: Dictionary in summary:
		if entry.meanLoss >= WORTH_IT and entry.tip != "clean":
			return entry
	return {}


static func _mean(list: Array, key: String) -> float:
	var sum := 0.0
	for r: Dictionary in list:
		sum += r[key]
	return sum / list.size()


## Fasst viele Durchfahrten je Kurve zusammen, größter Zeitverlust zuerst.
## `corners` liefert das Solltempo, denn in den Ergebnissen steht nur der Name der Kurve.
static func summarize(all: Array[Dictionary], corners: Array[RaceCorner]) -> Array[Dictionary]:
	var groups: Dictionary[String, Array] = {}
	for r: Dictionary in all:
		groups.get_or_add(r.corner, []).append(r)
	var out: Array[Dictionary] = []
	for id: String in groups:
		var list := groups[id]
		var counts: Dictionary[String, int] = {}
		for r: Dictionary in list:
			counts[r.tip] = counts.get(r.tip, 0) + 1
		var clean: int = counts.get("clean", 0)
		counts.erase("clean")
		var tip := "clean"
		var most := 0
		# Bei Gleichstand gewinnt der zuerst aufgetretene Hinweis.
		for t: String in counts:
			if counts[t] > most:
				most = counts[t]
				tip = t
		if clean > list.size() / 2.0:
			tip = "clean"
		var misses := list.filter(func(r: Dictionary) -> bool: return r.tip == "missedApex")
		var braked := list.filter(func(r: Dictionary) -> bool: return r.has("brakeDelta"))
		var min_speed := _mean(list, "minSpeed")
		var mean_loss := _mean(list, "loss")
		var ideal := 0.0
		for c: RaceCorner in corners:
			if c.id == id:
				ideal = c.ideal_minimum
		# Jede Durchfahrt für sich war in Ordnung, zusammen fehlt trotzdem Tempo.
		if tip == "clean" and mean_loss >= WORTH_IT and min_speed < ideal * 0.95:
			tip = "tooSlow"
		out.append({
			"corner": id,
			"tries": list.size(),
			"meanLoss": mean_loss,
			"meanBrakeDelta": _mean(braked, "brakeDelta") if braked else NAN,
			"meanApexMiss": _mean(misses, "apexMiss") if misses else 0.0,
			"minSpeed": min_speed,
			"tip": tip,
		})
	MathUtil.sort_stable(out, func(a: Dictionary, b: Dictionary) -> float: return b.meanLoss - a.meanLoss)
	return out


## Boden unter dem Auto, auf oder unter der Brücke; leer auf ebenen Strecken
func ground() -> Callable:
	return _ground
