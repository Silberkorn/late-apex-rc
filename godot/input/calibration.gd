## Zuordnung der Achsen einer Fernsteuerung, je Gerät gespeichert.
class_name Calibration
extends RefCounted

const STEER_DEADZONE := 0.015
const THROTTLE_DEADZONE := 0.04

## `axis`, `left`, `center`, `right`
var steer: Dictionary
## `axis`, `brake`, `center`, `full`
var throttle: Dictionary


func _init(d: Dictionary) -> void:
	steer = d.steer
	throttle = d.throttle


func to_data() -> Dictionary:
	return {"steer": steer, "throttle": throttle}


## Rechnet -1..1 mit eigener Skala je Seite; Richtung ergibt sich aus den Endpunkten.
static func _scale(value: float, low: float, center: float, high: float, deadzone: float) -> float:
	var up := (value - center) / (high - center)
	var down := (value - center) / (low - center)
	var v := up if up > 0.0 else -down
	var size := absf(v)
	return 0.0 if size < deadzone else clampf(signf(v) * (size - deadzone) / (1.0 - deadzone), -1.0, 1.0)


static func _axis(axes: PackedFloat64Array, index: int, center: float) -> float:
	return axes[index] if index >= 0 and index < axes.size() else center


func apply(axes: PackedFloat64Array) -> DriverInput:
	return DriverInput.new(
		_scale(_axis(axes, int(steer.axis), steer.center), steer.left, steer.center, steer.right, STEER_DEADZONE),
		_scale(_axis(axes, int(throttle.axis), throttle.center), throttle.brake, throttle.center, throttle.full, THROTTLE_DEADZONE))
