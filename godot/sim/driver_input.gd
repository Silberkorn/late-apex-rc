## Was der Fahrer an der Fernsteuerung macht.
class_name DriverInput
extends RefCounted

## -1 = voll links, +1 = voll rechts
var steer: float
## -1 = volle Bremse, +1 = Vollgas
var throttle: float
## Stellung des Lenkrads in der Hand, falls sie wegen Expo oder EPA von `steer` abweicht, sonst NAN
var wheel: float
## Stellung des Gashebels in der Hand, falls sie wegen EPA von `throttle` abweicht, sonst NAN
var trigger: float


func _init(s: float = 0.0, t: float = 0.0, hand_wheel: float = NAN, hand_trigger: float = NAN) -> void:
	steer = s
	throttle = t
	wheel = hand_wheel
	trigger = hand_trigger


## Was die Hand am Hebel macht; EPA ändert daran nichts.
func lever() -> float:
	return throttle if is_nan(trigger) else trigger
