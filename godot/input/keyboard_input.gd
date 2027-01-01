## Pfeiltasten als Ersatz ohne Fernsteuerung, mit Rampe statt hartem An/Aus.
class_name KeyboardInput
extends RefCounted

var _steer := 0.0
var _throttle := 0.0


func _axis(neg: Array[Key], pos: Array[Key]) -> float:
	var down := func(k: Key) -> bool: return Input.is_physical_key_pressed(k)
	return float(pos.any(down)) - float(neg.any(down))


func read(dt: float) -> DriverInput:
	_steer = MathUtil.approach(_steer, _axis([KEY_LEFT, KEY_A], [KEY_RIGHT, KEY_D]), 2.6 * dt)
	_throttle = MathUtil.approach(_throttle, _axis([KEY_DOWN, KEY_S], [KEY_UP, KEY_W]), 6.0 * dt)
	return DriverInput.new(_steer, _throttle)
