## Endpunkte je Richtung als Anteil dessen, was das Auto kann (1 = alles).
class_name Epa
extends PedalLimits

## Darunter lässt sich kein Auto mehr sinnvoll fahren.
const MIN_EPA := 0.3
const EPA_STEP := 0.05

var left := 1.0
var right := 1.0


static func from_data(d: Dictionary) -> Epa:
	var epa := Epa.new()
	epa.left = d.get("left", 1.0)
	epa.right = d.get("right", 1.0)
	epa.gas = d.get("gas", 1.0)
	epa.brake = d.get("brake", 1.0)
	return epa


func to_data() -> Dictionary:
	return {"left": left, "right": right, "gas": gas, "brake": brake}


## Lenkung +1 = rechts
func _limit(steer: float) -> float:
	return left if steer < 0.0 else right


## Vom Lenkrad zum Einschlag, wie im Sender: erst Expo, dann der Endpunkt der jeweiligen Seite.
func apply_steering(wheel: float, expo: float) -> float:
	return Expo.apply_expo(wheel, expo) * _limit(wheel)


## Lenkradstellung zu einem gewünschten Einschlag. Lässt EPA ihn nicht zu, ist es der Anschlag.
func undo_steering(steer: float, expo: float) -> float:
	return Expo.undo_expo(clampf(steer / _limit(steer), -1.0, 1.0), expo)


## Vom Hebel zu Gas (+) und Bremse (-).
func apply_trigger(trigger: float) -> float:
	return trigger * (brake if trigger < 0.0 else gas)


static func step_epa(value: float, direction: int) -> float:
	return clampf(MathUtil.round_js((value + direction * EPA_STEP) * 100.0) / 100.0, MIN_EPA, 1.0)
