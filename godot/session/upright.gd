## Stellt ein umgekipptes Auto dort wieder auf die Räder, wo es liegt.
class_name Upright
extends RefCounted

## So lange bleibt ein umgekipptes Auto liegen, damit man sieht, was passiert ist.
const LYING := 1.5

var _car: Car
var _ground: Callable
var _lying := 0.0


func _init(car: Car, ground: Callable = Callable()) -> void:
	_car = car
	_ground = ground


func update(dt: float) -> void:
	_lying = _lying + dt if _car.rolled_over else 0.0
	if _lying < LYING:
		return
	_car.reset(_car.x, _car.y, _car.heading, 0.0, _ground)
	_lying = 0.0
