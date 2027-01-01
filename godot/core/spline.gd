## Zentripetales Catmull-Rom. Nach x und y laufen weitere Werte wie Breite oder Höhe mit.
class_name Spline
extends RefCounted


static func _beyond(a: PackedFloat64Array, b: PackedFloat64Array) -> PackedFloat64Array:
	var out := PackedFloat64Array()
	for k: int in a.size():
		out.append(2.0 * a[k] - b[k])
	return out


static func _knot(t: float, a: PackedFloat64Array, b: PackedFloat64Array) -> float:
	return t + maxf(1e-4, sqrt(MathUtil.hypot(b[0] - a[0], b[1] - a[1])))


static func _mix(a: PackedFloat64Array, b: PackedFloat64Array, ta: float, tb: float, t: float) -> PackedFloat64Array:
	var out := PackedFloat64Array()
	for k: int in a.size():
		out.append(a[k] + (b[k] - a[k]) * (t - ta) / (tb - ta))
	return out


static func spline(points: Array[PackedFloat64Array], closed: bool, parts: int) -> Array[PackedFloat64Array]:
	var all: Array[PackedFloat64Array] = points.duplicate()
	if closed:
		all.push_front(points[-1])
		all.append(points[0])
		all.append(points[1])
	else:
		all.push_front(_beyond(points[0], points[1]))
		all.append(_beyond(points[-1], points[-2]))
	var out: Array[PackedFloat64Array] = []
	for i: int in all.size() - 3:
		var a := all[i]
		var b := all[i + 1]
		var c := all[i + 2]
		var d := all[i + 3]
		var t1 := _knot(0.0, a, b)
		var t2 := _knot(t1, b, c)
		var t3 := _knot(t2, c, d)
		for k: int in parts:
			var t := t1 + (t2 - t1) * k / parts
			var p := _mix(a, b, 0.0, t1, t)
			var q := _mix(b, c, t1, t2, t)
			var r := _mix(c, d, t2, t3, t)
			out.append(_mix(_mix(p, q, 0.0, t2, t), _mix(q, r, t1, t3, t), t1, t2, t))
	if not closed:
		out.append(points[-1])
	return out
