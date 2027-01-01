## Ein Durchgang einer Pylonen-Übung, ohne Darstellung und Ton.
class_name ParkingSession
extends RefCounted

## Auto der Pylonen-Übungen
const PARKING_CAR := "trainer"
## Vorlauf der Ansage zum Zurücklenken je Hilfestufe, s
const REACTION := {"full": 0.3, "some": 0.2, "none": 0.0}
const LOST_DISTANCE := 3.6

var course: BuiltLesson
var car := Car.new(CarSpec.CARS[PARKING_CAR])
var cones: Array[Cone]
var trace: Array[TracePoint] = []
var coach: UnwindCoach
## ready, driving oder finished
var state := "ready"
## Sollstellung des Lenkrads für die Marke in der Anzeige
var guide := 0.0
var s := 0.0
var _cones_hit := 0
var _lost_for := 0.0


func _init(built: BuiltLesson, help: String) -> void:
	course = built
	var start := course.path.at(0.0)
	car.reset(start.x, start.y, start.heading)
	cones = Cone.make_cones(course.cones)
	coach = UnwindCoach.new(course.path, REACTION[help])


## Ereignisse: die des Trainers, dazu `start`, `cone` und `finish` mit dem Ergebnis
func update(dt: float, input: DriverInput) -> Array[Dictionary]:
	var path := course.path
	if state == "ready":
		if input.lever() < 0.4:
			return []
		state = "driving"
		return [{"type": "start"}]
	if state == "finished":
		car.update(dt, DriverInput.new(input.steer, -0.4 if car.vx > 0.1 else 0.0))
		Cone.update_cones(cones, car, dt)
		return []

	guide = lerpf(guide, Autopilot.ideal_steer(car, path, s), 1.0 - exp(-14.0 * dt))
	var auto_speed := course.lesson.auto_speed
	var throttle := input.throttle if is_nan(auto_speed) else Autopilot.hold_speed(car, auto_speed)
	car.update(dt, DriverInput.new(input.steer, throttle))

	var events: Array[Dictionary] = []
	var hits := Cone.update_cones(cones, car, dt)
	if hits:
		_cones_hit += hits
		events.append({"type": "cone"})
	var p := path.project(car, s, 1.5)
	s = p.s
	events.append_array(coach.update(dt, p.s, car.heading, car.yaw_rate, car.speed(), input.steer))
	if trace.is_empty() or MathUtil.dist(trace[-1].x, trace[-1].y, car.x, car.y) > 0.05:
		trace.append(TracePoint.new(car.x, car.y, coach.overdue))

	var nearest := path.at(p.s)
	var distance := MathUtil.dist(car.x, car.y, nearest.x, nearest.y)
	var spun: bool = not coach.scores.is_empty() and coach.scores[-1].verdict == "missed"
	_lost_for = _lost_for + dt if distance > LOST_DISTANCE or spun else 0.0
	if _lost_for > 0.8:
		events.append(_finish(true, false))
	elif p.s >= path.length - 0.35:
		events.append(_finish(false, absf(p.offset) < Parking.GATE_WIDTH / 2.0))
	return events


func _finish(lost: bool, through_gate: bool) -> Dictionary:
	state = "finished"
	var stars := coach.stars()
	if coach.scores.size() < coach.corners.size():
		stars = mini(2, stars)
	if _cones_hit > 1 or not through_gate:
		stars -= 1
	if lost:
		stars = 1
	return {"type": "finish", "result": {"stars": maxi(1, stars), "scores": coach.scores, "conesHit": _cones_hit, "lost": lost, "throughGate": through_gate}}
