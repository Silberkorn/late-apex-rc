## Erkennt ein Auto, das nicht mehr selbst fahren kann. Dann kommt der Streckenposten auch von allein:
## Es ist umgekippt oder kommt trotz Gas oder Rückwärtsgang nicht vom Fleck.
class_name CrashWatch
extends RefCounted

## So lange muss das Auto trotz Gas stehen, bis es als festgefahren gilt, s.
const JAMMED := 0.5
## Wer so lange Gas gibt und dabei nicht so weit kommt, pendelt nur noch, etwa vor einem zu steilen Hang, s und m.
const SWINGING_TIME := 7.0
const SWINGING_REACH := 2.5

var _car: Car
var _pushing := 0.0
var _swinging := 0.0
var _from_x := 0.0
var _from_y := 0.0


func _init(car: Car) -> void:
	_car = car


func reset() -> void:
	_pushing = 0.0
	_swinging = 0.0


func update(dt: float, input: DriverInput) -> void:
	var speed := _car.speed()
	var lever := input.lever()
	if not _swinging or MathUtil.hypot(_car.x - _from_x, _car.y - _from_y) > SWINGING_REACH:
		_from_x = _car.x
		_from_y = _car.y
		_swinging = 0.0
	if lever > 0.25:
		_swinging += dt
	if speed > 0.6:
		_pushing = 0.0
	# Wer mit der Bremse steht, parkt nur. Erst wenn der Rückwärtsgang zieht, will er weg.
	elif speed < 0.3 and (lever > 0.25 or (lever < -0.25 and _car.motor_load > 0.0)):
		_pushing += dt


func crashed() -> bool:
	return _car.rolled_over or _pushing > JAMMED or _swinging > SWINGING_TIME
