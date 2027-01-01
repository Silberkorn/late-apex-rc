## Entspricht src/core/math.ts, dazu Rechenarten, die in JavaScript anders ausgehen als in Godot.
class_name MathUtil
extends RefCounted


static func dist(ax: float, ay: float, bx: float, by: float) -> float:
	return hypot(ax - bx, ay - by)


static func hypot(a: float, b: float) -> float:
	return sqrt(a * a + b * b)


## Winkel auf -PI..PI bringen.
static func wrap_angle(a: float) -> float:
	return atan2(sin(a), cos(a))


## Nicht das eingebaute smoothstep: Das vergleicht lo und hi zuerst und rechnet dann anders.
static func smooth(lo: float, hi: float, v: float) -> float:
	var t := clampf((v - lo) / (hi - lo), 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)


## Bewegt `from` höchstens um `max_step` auf `to` zu.
static func approach(from: float, to: float, max_step: float) -> float:
	return from + clampf(to - from, -max_step, max_step)


## Wie Math.round: Halbe gehen nach oben, auch unter null. Das eingebaute roundi macht aus -0.5 eine -1.
static func round_js(v: float) -> int:
	return floori(v + 0.5)


## Sortiert wie Array.sort in JavaScript: Gleiche behalten ihre Reihenfolge. `sort_custom` garantiert das nicht.
## `compare` liefert eine Zahl: kleiner als 0 heißt, das erste kommt zuerst.
static func sort_stable(list: Array, compare: Callable) -> void:
	for i: int in range(1, list.size()):
		var item: Variant = list[i]
		var k := i - 1
		while k >= 0 and float(compare.call(list[k], item)) > 0.0:
			list[k + 1] = list[k]
			k -= 1
		list[k + 1] = item
