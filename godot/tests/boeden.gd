## Gedachte Böden als Formel, dieselben wie BOEDEN in tools/godot/daten.ts.
class_name Boeden
extends RefCounted


static func huegel(x: float, y: float) -> float:
	return 0.12 * sin(x * 1.3) * cos(y * 0.7)


static func sprung(x: float, _y: float) -> float:
	if x < 4.0:
		return 0.0
	if x < 5.0:
		return (x - 4.0) * 0.22
	if x < 5.4:
		return 0.22
	return (6.4 - x) * 0.22 if x < 6.4 else 0.0


static func kissen(x: float, _y: float) -> float:
	return 0.03 if x > 4.0 and x < 4.6 else 0.0


static func hang(_x: float, y: float) -> float:
	return maxf(0.0, y) * 0.45


static func nach_name(name: String) -> Callable:
	match name:
		"huegel": return huegel
		"sprung": return sprung
		"kissen": return kissen
		"hang": return hang
	return Callable()
