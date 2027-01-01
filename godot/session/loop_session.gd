## Endlos auf einem Rundkurs aus Pylonen, links oder rechts herum. Zählt Runden, bewertet aber nicht.
class_name LoopSession
extends RefCounted

## So lange muss man andersherum fahren, bis die Hilfen mitwechseln, s
const TURN_ROUND := 0.8
## Weiter weg vom Weg gibt es keine Hinweise zum Lenken, m
const NEAR := 2.0

var car: Car
var cones: Array[Cone]
## Wege links (1) und rechts herum (-1), beide beginnen vor dem Fahrer.
var paths: Dictionary[int, Path]
var dir := 1
## ready oder driving
var state := "ready"
var guide := 0.0
var laps := 0
var lap_time := 0.0
var s := 0.0
var _help: String
## Weg seit Beginn der Runde, m
var _progress := 0.0
var _wrong_for := 0.0
## null = gerade keine Hinweise
var _coach: UnwindCoach
var _places: Array[Vec2]


func _init(id: String, spec: CarSpec, help: String) -> void:
	_help = help
	var loop := Parking.LOOPS[id]
	paths = {1: Parking.loop_path(loop), -1: Parking.loop_path(loop, -1)}
	_places = Parking.loop_cones(loop)
	cones = Cone.make_cones(_places)
	var start := path().at(0.0)
	car = Car.new(spec)
	car.reset(start.x, start.y, start.heading)
	_coach = _new_coach()


func path() -> Path:
	return paths[dir]


func _new_coach() -> UnwindCoach:
	return UnwindCoach.new(path(), ParkingSession.REACTION[_help])


## Ereignisse: die des Trainers, dazu `start`, `cone`, `lap` mit Zeit und `direction`
func update(dt: float, input: DriverInput) -> Array[Dictionary]:
	if state == "ready":
		if input.lever() < 0.4:
			return []
		state = "driving"
		return [{"type": "start"}]
	var events: Array[Dictionary] = []
	car.update(dt, input)
	var x := clampf(car.x, Parking.LOT_SPACE.min_x, Parking.LOT_SPACE.max_x)
	var y := clampf(car.y, Parking.LOT_SPACE.min_y, Parking.LOT_SPACE.max_y)
	if x != car.x or y != car.y:
		car.x = x
		car.y = y
		car.vx *= 0.5
		car.vy = 0.0
	if Cone.update_cones(cones, car, dt):
		events.append({"type": "cone"})
	lap_time += dt

	var way := path()
	var p := way.project(car)
	var here := way.at(p.s)
	var turned := MathUtil.wrap_angle(car.heading - here.heading)
	_progress += way.delta(s, p.s)
	s = p.s
	guide = lerpf(guide, Autopilot.ideal_steer(car, way, s), 1.0 - exp(-14.0 * dt))

	_wrong_for = _wrong_for + dt if cos(turned) < -0.5 and car.vx > 0.5 else 0.0
	if _wrong_for > TURN_ROUND:
		dir = -dir
		s = path().project(car).s
		_restart_lap()
		# Hinweise erst wieder ab Beginn der Runde, sonst beziehen sie sich auf die falsche Kurve.
		_coach = null
		events.append({"type": "direction", "dir": dir})
		return events
	if _progress >= way.length:
		laps += 1
		events.append({"type": "lap", "seconds": lap_time})
		_restart_lap()
	if absf(p.offset) > NEAR or cos(turned) < 0.0:
		_coach = null
	elif _coach:
		events.append_array(_coach.update(dt, p.s, here.heading + turned, car.yaw_rate, car.speed(), input.steer))
		if _coach.done():
			_coach = null
	elif p.s < 1.0:
		_coach = _new_coach()
	return events


## Der Helfer stellt das Auto auf die Linie, neben der es gerade ist.
func marshal() -> void:
	var p := path().at(path().project(car).s)
	car.reset(p.x, p.y, p.heading)
	_coach = null


## Umgefallene Pylonen stehen in der nächsten Runde wieder.
func _restart_lap() -> void:
	_progress = 0.0
	lap_time = 0.0
	_wrong_for = 0.0
	for i: int in cones.size():
		cones[i].stand_up(_places[i])
