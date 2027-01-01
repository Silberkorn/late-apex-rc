## Dichte Punktfolge für Parkplatzübungen, Streckenmitte und Ideallinie.
class_name Path
extends RefCounted

var points: Array[PathPoint] = []
var closed: bool
var length: float


static func _add(raw: Array[Vec2], p: Vec2) -> void:
	if raw.is_empty() or MathUtil.dist(raw[-1].x, raw[-1].y, p.x, p.y) > 1e-6:
		raw.append(p)


## Baut Geraden und Kreisbögen aus Eckpunkten mit Radius.
static func from_waypoints(waypoints: Array[Waypoint], is_closed: bool, ds: float = 0.1) -> Path:
	var n := waypoints.size()
	var raw: Array[Vec2] = []
	for i: int in n:
		var p := waypoints[i]
		var is_end := not is_closed and (i == 0 or i == n - 1)
		if is_end or is_nan(p.r) or p.r == 0.0:
			_add(raw, Vec2.new(p.x, p.y))
			continue
		var prev := waypoints[(i - 1 + n) % n]
		var next := waypoints[(i + 1) % n]
		var h_in := atan2(p.y - prev.y, p.x - prev.x)
		var h_out := atan2(next.y - p.y, next.x - p.x)
		var turn := MathUtil.wrap_angle(h_out - h_in)
		var tangent := p.r * tan(absf(turn) / 2.0)
		var side := signf(turn)
		var start := Vec2.new(p.x - cos(h_in) * tangent, p.y - sin(h_in) * tangent)
		var center := Vec2.new(start.x - sin(h_in) * side * p.r, start.y + cos(h_in) * side * p.r)
		var steps := maxi(4, ceili(p.r * absf(turn) / ds))
		for k: int in steps + 1:
			var h := h_in + turn * k / steps
			_add(raw, Vec2.new(center.x + sin(h) * side * p.r, center.y - cos(h) * side * p.r))
	return from_points(raw, is_closed, ds)


## Tastet eine Folge von Vec2 oder PathPoint gleichmäßig ab.
static func from_points(raw: Array, is_closed: bool, ds: float = 0.1) -> Path:
	var src := raw.duplicate() if is_closed else raw
	if is_closed:
		src.append(raw[0])
	var cum := PackedFloat64Array([0.0])
	for i: int in range(1, src.size()):
		var a: Vec2 = src[i - 1]
		var b: Vec2 = src[i]
		# Math.hypot in V8 normiert vor dem Quadrieren. Die letzten Stellen
		# entscheiden bei einer Kurvenmitte zwischen zwei Abtastpunkten.
		var dx := a.x - b.x
		var dy := a.y - b.y
		var scale := maxf(absf(dx), absf(dy))
		var distance := scale * MathUtil.hypot(dx / scale, dy / scale) if scale > 0 else 0.0
		cum.append(cum[-1] + distance)
	var total := cum[-1]
	var segments := maxi(8, MathUtil.round_js(total / ds))
	var ds_actual := total / segments
	var count := segments if is_closed else segments + 1
	var pts: Array[PathPoint] = []
	var j := 0
	for i: int in count:
		var s := i * ds_actual
		while j < src.size() - 2 and cum[j + 1] < s:
			j += 1
		var t := clampf((s - cum[j]) / (cum[j + 1] - cum[j]), 0.0, 1.0)
		var a: Vec2 = src[j]
		var b: Vec2 = src[j + 1]
		pts.append(PathPoint.new(lerpf(a.x, b.x, t), lerpf(a.y, b.y, t), s))
	for i: int in count:
		var a := pts[(i - 1 + count) % count if is_closed else maxi(0, i - 1)]
		var b := pts[(i + 1) % count if is_closed else mini(count - 1, i + 1)]
		var h := atan2(b.y - a.y, b.x - a.x)
		pts[i].heading = h if i == 0 else pts[i - 1].heading + MathUtil.wrap_angle(h - pts[i - 1].heading)
	for i: int in count:
		var before := pts[(i - 1 + count) % count if is_closed else maxi(0, i - 1)].heading
		var after := pts[(i + 1) % count if is_closed else mini(count - 1, i + 1)].heading
		pts[i].curvature = MathUtil.wrap_angle(after - before) / (2.0 * ds_actual)
	var path := Path.new()
	path.points = pts
	path.closed = is_closed
	path.length = total
	return path


func step() -> float:
	return length / (points.size() if closed else points.size() - 1)


func wrap_s(s: float) -> float:
	if not closed:
		return clampf(s, 0.0, length)
	return fmod(fmod(s, length) + length, length)


## Vorwärtsabstand, auf Rundkursen im Bereich -L/2..L/2.
func delta(a: float, b: float) -> float:
	if not closed:
		return b - a
	var d := wrap_s(b - a)
	return d - length if d > length / 2.0 else d


func index_at(s: float) -> int:
	var i := MathUtil.round_js(wrap_s(s) / step())
	return i % points.size() if closed else mini(i, points.size() - 1)


func at(s: float) -> PathPoint:
	return points[index_at(s)]


func offset_point(s: float, offset: float) -> Vec2:
	var p := at(s)
	return Vec2.new(p.x - sin(p.heading) * offset, p.y + cos(p.heading) * offset)


## Bei sich kreuzenden Wegen (Acht) nur in der Umgebung von near suchen.
func project(p: Vec2, near: float = NAN, window: float = 3.0) -> PathHit:
	var n := points.size()
	var ds := step()
	var first := 0
	var last := n - 1
	if not is_nan(near):
		var c := index_at(near)
		var w := ceili(window / ds)
		first = c - w if closed else maxi(0, c - w)
		last = c + w if closed else mini(n - 1, c + w)
	var best := 0
	var best_d := INF
	var px := p.x
	var py := p.y
	for k: int in range(first, last + 1):
		var i := (k + n) % n if k < 0 or k >= n else k
		var point := points[i]
		var x := point.x - px
		var y := point.y - py
		var d := x * x + y * y
		if d < best_d:
			best_d = d
			best = i
	var q := points[best]
	var dx := px - q.x
	var dy := py - q.y
	var along := dx * cos(q.heading) + dy * sin(q.heading)
	var hit := PathHit.new()
	hit.s = wrap_s(q.s + clampf(along, -ds, ds))
	hit.offset = -dx * sin(q.heading) + dy * cos(q.heading)
	return hit


## Gleichsinnige Bögen mit kleiner Lücke zählen als eine Kurve.
func corners(max_gap: float = 1.3, min_curvature: float = 0.08) -> Array[PathCorner]:
	var found: Array[PathCorner] = []
	var start := 0
	var open_dir := 0
	var n := points.size()
	for i: int in n + 1:
		var k := points[i].curvature if i < n else 0.0
		var dir := int(signf(k)) if absf(k) > min_curvature else 0
		if open_dir != 0 and dir != open_dir:
			var a := points[start]
			var b := points[i - 1]
			var last: PathCorner = null if found.is_empty() else found[-1]
			if not last or last.dir != open_dir or a.s - last.s_exit > max_gap:
				last = PathCorner.new()
				last.s_entry = a.s
				last.entry_heading = a.heading
				last.dir = open_dir
				found.append(last)
			last.s_exit = b.s
			last.exit_heading = b.heading
			open_dir = 0
		if open_dir == 0 and dir != 0:
			start = i
			open_dir = dir
	return found.filter(func(c: PathCorner) -> bool: return absf(c.exit_heading - c.entry_heading) > 0.2)
