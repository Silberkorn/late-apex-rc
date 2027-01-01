## Gas geben, geradeaus fahren, in der Box anhalten. Das Lenkrad hat keine Wirkung.
class_name BrakeSession
extends RefCounted

const BRAKE_TRIES := 5
## Pause nach dem Anhalten, damit man sieht, wo das Auto steht, s
const LOOK := 1.6
## Mit weniger Anteil am möglichen Tempo ist das Anhalten zu leicht.
const ENOUGH_SPEED := 0.7
const FAULTS: Array[String] = ["noBrake", "tooSlow", "tooLong", "tooShort"]

var car: Car
var plan: BrakePlan
## Je Versuch `verdict` und `miss` (m zur Mitte der Box, positiv = zu weit gefahren)
var tries: Array[Dictionary] = []
## ready, driving, stopped oder finished
var state := "ready"
var _top_speed := 0.0
var _next_count := 3
var _waited := 0.0
var _braked := false


func _init(spec: CarSpec, pedals: PedalLimits) -> void:
	plan = BrakePlan.brake_plan(spec, pedals)
	car = Car.new(spec)
	_to_start()


## Der Helfer stellt das Auto an den Start zurück; ein laufender Versuch beginnt von vorn.
func marshal() -> void:
	if state == "driving" or (state == "stopped" and tries.size() < BRAKE_TRIES):
		_to_start()


func _to_start() -> void:
	car.reset(Parking.BRAKE_LANE.start, Parking.BRAKE_LANE.y, 0.0)
	state = "ready"
	_top_speed = 0.0
	_next_count = 3
	_waited = 0.0
	_braked = false


func _count(verdict: String) -> int:
	return tries.filter(func(t: Dictionary) -> bool: return t.verdict == verdict).size()


func in_box() -> int:
	return _count("inBox")


func stars() -> int:
	return 3 if in_box() >= BRAKE_TRIES - 1 else 2 if in_box() >= 2 else 1


## Was am häufigsten schiefging; bei drei Sternen gibt es nichts zu verbessern.
func advice() -> String:
	if stars() == 3:
		return "inBox"
	var worst := FAULTS[0]
	for v: String in FAULTS:
		if _count(v) > _count(worst):
			worst = v
	return worst


## Es geht erst weiter, wenn der Hebel einmal los war.
func waits_for_release() -> bool:
	return state == "stopped" and _waited >= LOOK


## Ereignisse: `start`, `count`, `try` mit dem Ergebnis, `again` und `finish`
func update(dt: float, input: DriverInput) -> Array[Dictionary]:
	match state:
		"ready":
			if input.lever() < 0.4:
				return []
			state = "driving"
			return [{"type": "start"}]
		"finished":
			return []
		"stopped":
			_waited += dt
			# Erst loslassen, sonst fährt das Auto mit noch gezogenem Hebel sofort wieder los.
			if _waited < LOOK or absf(input.lever()) > 0.15:
				return []
			if tries.size() >= BRAKE_TRIES:
				state = "finished"
				return [{"type": "finish"}]
			_to_start()
			return [{"type": "again"}]
	car.update(dt, DriverInput.new(0.0, input.throttle))
	# Rückwärts geht es nicht vom Platz.
	if car.x < Parking.BRAKE_LANE.start:
		car.reset(Parking.BRAKE_LANE.start, Parking.BRAKE_LANE.y, 0.0)
	_braked = _braked or (car.vx > 0.3 and input.lever() < -0.1)
	_top_speed = maxf(_top_speed, car.vx)
	var events: Array[Dictionary] = []
	var eta := (plan.line - car.x) / maxf(0.5, car.vx)
	while _next_count >= 0 and eta <= _next_count * Braking.COUNT_INTERVAL:
		# Nach einem Ruckler nur die letzte fällige Zahl melden.
		if _next_count == 0 or eta > (_next_count - 1) * Braking.COUNT_INTERVAL:
			events.append({"type": "count", "n": _next_count})
		_next_count -= 1
	var gone: bool = car.x > Parking.BRAKE_LANE.end
	var standing := _top_speed > 0.5 and car.vx < 0.08
	if gone or standing:
		events.append({"type": "try", "result": _judge()})
	return events


func _judge() -> Dictionary:
	var miss := car.x - plan.box
	var half: float = Parking.BRAKE_LANE.box_half
	var verdict := "inBox"
	if miss > half:
		verdict = "tooLong"
	elif _top_speed < plan.speed * ENOUGH_SPEED:
		verdict = "tooSlow"
	elif not _braked:
		verdict = "noBrake"
	elif miss < -half:
		verdict = "tooShort"
	var result := {"verdict": verdict, "miss": miss}
	tries.append(result)
	state = "stopped"
	car.reset(clampf(car.x, Parking.BRAKE_LANE.start, Parking.BRAKE_LANE.end), Parking.BRAKE_LANE.y, 0.0)
	return result


## Bremst so, dass das Auto in der Mitte der Box steht. Für die Vorführfahrt und Tests.
static func brake_driver(session: BrakeSession) -> DriverInput:
	var p := session.plan
	var auto := session.car
	if session.state == "ready":
		return DriverInput.new(0.0, 1.0)
	if session.state != "driving":
		return DriverInput.new()
	if auto.x < p.line:
		return DriverInput.new(0.0, 1.0)
	var left := maxf(0.02, p.box - auto.x)
	var full := p.speed ** 2 / (2.0 * p.distance)
	return DriverInput.new(0.0, -clampf(auto.vx ** 2 / (2.0 * left * full), 0.05, 1.0))
