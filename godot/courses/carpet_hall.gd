## Teppichstrecke nach einem Foto vom Fahrerstand. Maße in Vielfachen der Kamerahöhe.
class_name CarpetHall
extends RefCounted

class Hall extends RefCounted:
	var min_x := -0.47 * M
	var max_x := 8.9 * M
	var min_y := -0.18 * M
	var max_y := 11.2 * M
	var pits := Vec2.new(4.32 * M, 4.88 * M)
	var pillar := Vec2.new(4.32 * M, 3.05 * M)


class Fillet extends RefCounted:
	var corner: Vec2
	var arc: Array[Vec2]


const M := 1.9
static var HALL := Hall.new()
static var RAILS: Array[Array] = [
	_at([[0.97, 2.25], [0.97, 7.6]]),
	_at([[0.97, 5.6], [2.4, 5.6]]),
	_at([[0.97, 3.28], [6.0, 3.3]]),
	_at([[2.4, 4.61], [5.0, 4.61]]),
	_at([[2.85, 7.35], [4.32, 7.35]]),
]
static var HOSES: Array[Array] = [
	# Bogen am Ende der Geraden
	_smooth(_at([[0.95, 7.55], [0.93, 8.3], [1.0, 8.7], [1.25, 9.03], [1.65, 9.22], [2.1, 9.25], [2.6, 9.1], [3.05, 8.75]])),
	_smooth(_at(_loop(2.38, 7.3, 0.48, 0.52))),
	_smooth(_at([[2.4, 5.6], [2.6, 5.76], [2.95, 5.8], [3.1, 5.66], [3.05, 5.5], [2.8, 5.45], [2.45, 5.55]])),
	_smooth(_at([[2.6, 4.45], [2.25, 4.36], [2.05, 4.45], [2.05, 4.6], [2.18, 4.68], [2.42, 4.63]])),
	_smooth(_at([[6.0, 3.3], [6.45, 3.36], [6.68, 3.25], [6.85, 3.0], [7.0, 2.4], [7.2, 1.75], [7.28, 1.5], [7.18, 1.37], [6.9, 1.33], [5.35, 1.33], [5.15, 1.42], [3.65, 3.02]])),
	_smooth(_at([[3.1, 2.0], [3.0, 2.13], [2.55, 2.15], [2.42, 2.0], [2.55, 1.84], [3.0, 1.84], [3.1, 2.0], [4.27, 0.6]])),
	_smooth(_at([[3.1, 0.9], [3.75, 0.05]])),
	# Schnecke vor dem Fahrerstand
	_smooth(_at([[0.95, 2.32], [0.82, 2.25], [0.79, 1.95], [0.82, 1.6], [0.92, 1.3], [1.12, 1.07], [1.4, 0.93], [1.68, 0.9], [1.86, 0.98], [1.87, 1.12], [1.75, 1.2], [1.53, 1.15]])),
	_smooth(_at([[6.75, 4.45], [8.1, 3.38]])),
]
static var DISCS := _at([[2.38, 7.3], [1.6, 1.06], [2.9, 5.62], [2.2, 4.53], [2.75, 2.0], [0.86, 2.12]])
static var FILLETS: Array[Fillet] = [
	_fillet(0.97, 5.6, 0.85, 0.85),
	_fillet(0.97, 5.6, 0.85, -0.88),
	_fillet(0.97, 3.28, 0.9, 0.82),
	_fillet(0.97, 3.28, 0.92, -0.95),
]
static var CARPET_HALL := _build()


static func _at(points: Array) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for p: Array in points:
		out.append(Vec2.new(p[0] * M, p[1] * M))
	return out


## Ein Schlauch knickt nicht, daher runder Verlauf durch die abgenommenen Punkte.
static func _smooth(points: Array[Vec2]) -> Array[Vec2]:
	if points.size() < 4:
		return points
	var rows: Array[PackedFloat64Array] = []
	for p: Vec2 in points:
		rows.append(PackedFloat64Array([p.x, p.y]))
	var out: Array[Vec2] = []
	for p: PackedFloat64Array in Spline.spline(rows, false, 5):
		out.append(Vec2.new(p[0], p[1]))
	return out


static func _loop(x: float, y: float, rx: float, ry: float, from: float = 0.0, to: float = 360.0) -> Array[Array]:
	var n := maxi(8, MathUtil.round_js((to - from) / 20.0))
	var out: Array[Array] = []
	for i: int in n + 1:
		var a := (from + (to - from) * i / n) * PI / 180.0
		out.append([x + cos(a) * rx, y + sin(a) * ry])
	return out


## Viertelbogen vor einer Bandenecke.
static func _fillet(x: float, y: float, dx: float, dy: float) -> Fillet:
	var f := Fillet.new()
	f.corner = Vec2.new(x * M, y * M)
	var arc: Array[Array] = []
	for p: Array in _loop(x + dx, y + dy, absf(dx), absf(dy), 0, 90):
		arc.append([x + dx - signf(dx) * (p[0] - x - dx), y + dy - signf(dy) * (p[1] - y - dy)])
	f.arc = _at(arc)
	return f


static func _way(x: float, y: float, r: float = NAN) -> Waypoint:
	return Waypoint.new(x * M, y * M, r * M)


static func _build() -> Track:
	var track := Track.new()
	track.id = "hall"
	track.width = 3.2
	track.waypoints = [
		_way(0.24, 3),
		_way(0.2, 10.2, 1.3),
		_way(3.68, 10.2, 1),
		_way(3.68, 8.1, 0.62),
		_way(1.4, 8.1, 0.75),
		_way(1.4, 6.4, 0.75),
		_way(3.7, 6.4, 0.6),
		_way(3.7, 5.03, 0.6),
		_way(1.48, 5.03, 0.55),
		_way(1.48, 3.84, 0.55),
		_way(8.02, 3.84, 1.5),
		_way(8.02, 0.6, 1),
		_way(5.1, 0.6, 1),
		_way(3.1, 2.75, 0.9),
		_way(1.75, 2.75, 0.6),
		_way(1.75, 1.75, 0.6),
		_way(2.4, 1.1, 0.4),
		_way(2.4, 0.33, 0.42),
		_way(0.2, 0.33, 0.7),
	]
	track.corner_ids = ["sweep", "pits", "ring", "drop", "blue", "windows", "wall", "bend", "island", "snail", "final"]
	track.stand = Track.Stand.new(2.3 * M, HALL.min_y - 0.5, 2.25)
	track.cars = ["stock", "club", "monsterVan"]
	track.surface = Surface.CARPET
	track.outside = Surface.CARPET
	track.barriers = RAILS + HOSES
	for f: Fillet in FILLETS:
		track.barriers.append(f.arc)
	var walls: Array[Vec2] = [
		Vec2.new(HALL.min_x, HALL.min_y), Vec2.new(HALL.max_x, HALL.min_y),
		Vec2.new(HALL.max_x, HALL.pits.y), HALL.pits, Vec2.new(HALL.pits.x, HALL.max_y),
		Vec2.new(HALL.min_x, HALL.max_y), Vec2.new(HALL.min_x, HALL.min_y),
	]
	var pillar: Array[Vec2] = []
	for p: Array in [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]:
		pillar.append(Vec2.new(HALL.pillar.x + p[0] * 0.22, HALL.pillar.y + p[1] * 0.22))
	track.barriers.append(walls)
	track.barriers.append(pillar)
	return track
