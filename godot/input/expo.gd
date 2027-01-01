## Expo wie im Sender: um die Mitte feiner, der volle Einschlag bleibt.
class_name Expo
extends RefCounted

## Darüber reagiert die Lenkung um die Mitte kaum noch und am Ende sprunghaft.
const MAX_EXPO := 0.8
const EXPO_STEP := 0.05


## `expo` 0 = gerade Kennlinie
static func apply_expo(wheel: float, expo: float) -> float:
	return (1.0 - expo) * wheel + expo * wheel * wheel * wheel


## Lenkradstellung, die zu einem gewünschten Einschlag gehört.
static func undo_expo(steer: float, expo: float) -> float:
	if expo == 0.0:
		return steer
	var target := clampf(absf(steer), 0.0, 1.0)
	var lo := 0.0
	var hi := 1.0
	for i: int in 24:
		var mid := (lo + hi) / 2.0
		if apply_expo(mid, expo) < target:
			lo = mid
		else:
			hi = mid
	return signf(steer) * hi


## Nächster Wert auf dem Raster; hält krumme Kommazahlen aus dem Speicher heraus.
static func step_expo(expo: float, direction: int) -> float:
	return clampf(MathUtil.round_js((expo + direction * EXPO_STEP) * 100.0) / 100.0, 0.0, MAX_EXPO)
