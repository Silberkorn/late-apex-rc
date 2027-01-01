## Hangar nach Standbildern. Alle Maße geschätzt mit einem etwa 40 cm langen Buggy.
## Vom Fahrerstand aus liegt die lange Gerade vorne, der Tisch hinten und das Viertelrohr
## rechts hinten an der Längswand, es steigt vom Stand weg an.
## Die Verbindungen im Innenfeld und Start/Ziel sind ergänzt.
class_name Hangar
extends RefCounted

## Rote Teppichbahn oder weiße Platte. Das Profil nennt je Stützstelle Weg und Höhe in m.
class Strip extends RefCounted:
	var kind: String
	var start: Vec2
	var heading: float
	var width: float
	var profile: Array[Vec2] = []

	func _init(name: String, from: Vec2, angle: float, w: float, steps: Array) -> void:
		kind = name
		start = from
		heading = angle
		width = w
		profile = Hangar._points(steps)

	func point(along: float, across: float = 0.0) -> Vec2:
		var c := cos(heading)
		var s := sin(heading)
		return Vec2.new(start.x + along * c - across * s, start.y + along * s + across * c)


const ROOM := {"min_x": -16.5, "max_x": 14.5, "min_y": -3.0, "max_y": 20.0, "height": 7.5}
const MAT := {"min_x": -13.5, "max_x": 13.5, "min_y": 2.0, "max_y": 19.0}
const STAR := [-10.6, 10.6]
const RADIUS := 0.3
const DISC := {"radius": 0.11, "height": 0.018}
const LANE := [
	# Gerade, Wandrampe und die drei weißen Platten um den Reifen
	[1, 3.5], [-4, 3.5], [-8.8, 3.5], [-11, 4], [-12, 5.65], [-12.05, 7.8], [-12, 10.3], [-11.6, 11.5], [-10.6, 12], [-9.6, 11.55], [-9.15, 10.35],
	# Doppelwelle, links herum zum einzelnen Hügel
	[-9, 8.35], [-8.35, 7.05], [-6.6, 6.55], [-3, 6.45], [1, 6.45], [4.5, 6.45], [6.1, 6.55], [7.05, 7.05], [7.35, 7.9], [7, 8.8], [6, 9.2], [4, 9.27], [1, 9.27],
	# Zwei weitere Reifenkehren und der weite Bogen zur hinteren Wand
	[-2.5, 9.32], [-4.9, 9.48], [-6, 9.95], [-6.3, 10.8], [-5.9, 11.65], [-4.65, 12.1], [-2.55, 12.25], [1, 12.03], [4.65, 12], [5.75, 12.35], [6.18, 13.38], [5.73, 14.36], [4.5, 14.78],
	[1, 14.82], [-3, 14.9], [-7, 14.75], [-9.6, 14.85], [-10.65, 15.25], [-11, 16.21], [-10.55, 17.15], [-9.3, 17.54],
	# Tisch, Steilwand und zurück zum Fahrerstand
	[-6, 17.6], [-2, 17.6], [2.6, 17.6], [4.2, 17.5], [5.5, 16.8], [6.6, 15.7], [7.8, 15], [8.9, 15.25], [9.4, 16.3], [9.65, 17.5], [10.7, 18.25], [11.75, 17.5],
	[12.05, 16.1], [12, 13.8], [11.75, 11], [11.5, 8.5], [11.35, 6.4], [10.7, 4.6], [9.2, 3.65], [7.25, 3.5], [4.5, 3.5],
]

static var PIPE := _pipe()
static var BEAM := _points([[-10.6, 5], [8, 5]])
static var TYRES := _points([STAR, [6, 7.9], [-4.9, 10.65], [4.85, 13.4], [-9.7, 16.2], [-10.6, 5], [8, 5]])
static var END := Vec2.new(PIPE.divider.from.x, PIPE.from.y + PIPE.divider.up)
static var HOSES: Array[Array] = [
	_points([[-10.6, 5], [-10.6, 10.6]]),
	_curve([[8, 5], [8.6, 7.3], [8.25, 9.6], [7.6, 11.6], [8.6, 12.9], [10, 13.5], [10.7, 14.6]]),
	_curve([[-9.7, 16.2], [-5, 16.1], [1, 16.2], [4.2, 16], [5.6, 15.1], [7, 13.7], [8.6, 12.9]]),
	[PIPE.divider.from, END] as Array[Vec2],
	_curve([[6, 7.9], [1.5, 7.9], [-3, 7.85], [-6.6, 8.15], [-7.65, 9.65], [-7.9, 11.7], [-8.7, 12.8], [-10.8, 13.35], [-13.5, 13.4]]),
	_curve([[-7.9, 11.7], [-5.8, 13.15], [-2.7, 13.65], [1.1, 13.42], [4.85, 13.4]]),
	_curve([[-4.9, 10.65], [-1, 10.9], [3.8, 10.65], [6.9, 10.8], [7.6, 11.6]]),
	# Vom Fuß der Steilwand zur Längswand
	_curve([[PIPE.to.x, PIPE.to.y], [7.1, 16.9], [6.6, 17.8], [6.4, 19]]),
]
static var FRONT := _points([[MAT.min_x, MAT.min_y], [MAT.max_x, MAT.min_y]])
## Diese Banden halten auch ein springendes Auto auf.
static var HIGH_BARRIERS: Array[Array] = [
	_points([[MAT.max_x, MAT.min_y], [MAT.max_x, MAT.max_y], [MAT.min_x, MAT.max_y], [MAT.min_x, MAT.min_y]]),
	_points([[PIPE.to.x, PIPE.to.y], [PIPE.to.x, MAT.max_y]]),
]
static var RAMPS: Array[Strip] = [
	Strip.new("wall", Vec2.new(-12.05, 6), PI / 2, 2.88, [[0, 0], [1.45, 0.28], [1.9, 0.28], [3.15, 0]]),
	Strip.new("double", Vec2.new(-0.5, 6.45), 0, 2.84, [[0, 0], [1.27, 0.23], [2.28, 0.07], [3.55, 0.32], [5.1, 0]]),
	Strip.new("single", Vec2.new(4.7, 9.27), PI, 2.66, [[0, 0], [1.52, 0.29], [3.04, 0]]),
	Strip.new("table", Vec2.new(-7, 17.6), 0, 2.76, [[0, 0], [1.7, 0.4], [4.4, 0.4], [6.4, 0]]),
]
static var PLATES: Array[Strip] = [_plate(0.28), _plate(PI / 2), _plate(PI - 0.28)]
static var SURFACES: Array[Strip] = RAMPS + PLATES
static var RED: Array[Vec2] = _row(24, -10, 2.23, 0.9, 0) + _row(6, 8.6, 13.5, 0.34, 0.2)
static var LIME: Array[Vec2] = _row(7, 4.86, 8.22, 0, 0.35) + _row(7, -13.15, 5.85, 0.36, 0) + _row(6, -7.34, 9.4, -0.06, 0.39)
static var HANGAR := _build()


static func _points(rows: Array) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for p: Array in rows:
		out.append(Vec2.new(p[0], p[1]))
	return out


static func _spline(rows: Array, closed: bool, parts: int) -> Array[PackedFloat64Array]:
	var points: Array[PackedFloat64Array] = []
	for p: Array in rows:
		points.append(PackedFloat64Array(p))
	return Spline.spline(points, closed, parts)


static func _curve(rows: Array) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for p: PackedFloat64Array in _spline(rows, false, 5):
		out.append(Vec2.new(p[0], p[1]))
	return out


static func _row(n: int, x: float, y: float, dx: float, dy: float) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for i: int in n:
		out.append(Vec2.new(x + dx * i, y + dy * i))
	return out


static func _tyre(at: Vec2) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for i: int in 17:
		out.append(Vec2.new(at.x + (RADIUS - 0.03) * cos(i * PI / 8), at.y + (RADIUS - 0.03) * sin(i * PI / 8)))
	return out


static func _plate(heading: float) -> Strip:
	var start := Vec2.new(STAR[0] + RADIUS * cos(heading), STAR[1] + RADIUS * sin(heading))
	return Strip.new("plate", start, heading, 0.48, [[0, 0], [0.2, 0.012], [1.35, 0.012], [1.55, 0]])


## Blick vom Stand: links hinauf, im Uhrzeigersinn um das Schlauchende und rechts hinab.
## Die Fußlinie ist deshalb entgegen der Fahrt angegeben.
static func _pipe() -> Bank:
	var bank := Bank.new()
	bank.from = Vec2.new(13.5, 16.4)
	bank.to = Vec2.new(7.9, 16.4)
	bank.base = 0
	bank.depth = 2.6
	bank.height = 2.2
	bank.quarter_pipe = true
	bank.divider.from = Vec2.new(10.7, 14.6)
	bank.divider.up = 1.15
	return bank


## Beide Kuppen und die Mulde dazwischen haben waagerechte Tangenten.
static func _profile_height(profile: Array[Vec2], d: float) -> float:
	for i: int in range(1, profile.size()):
		var a := profile[i - 1]
		var b := profile[i]
		if d > b.x:
			continue
		var t := clampf((d - a.x) / (b.x - a.x), 0.0, 1.0)
		return a.y + (b.y - a.y) * t * t * (3 - 2 * t)
	return 0.0


static func hangar_ground(p: Vec2) -> float:
	for r: Strip in SURFACES:
		var dx := p.x - r.start.x
		var dy := p.y - r.start.y
		var c := cos(r.heading)
		var s := sin(r.heading)
		# Eine Rasterweite mehr wie bei den Steilwänden: Sonst fällt das Raster schon vor der gezeichneten Kante ab.
		if absf(dy * c - dx * s) > r.width / 2 + Relief.CELL:
			continue
		var h := _profile_height(r.profile, dx * c + dy * s)
		if h > 0:
			return h
	return 0.0


static func _build() -> Track:
	var track := Track.new()
	track.id = "hangar"
	# Seit die Steilwand an der Längswand steht, ist die Runde eine andere.
	track.layout = 2
	track.width = 3.2
	for p: PackedFloat64Array in _spline(LANE, true, 6):
		track.waypoints.append(Waypoint.new(p[0], p[1]))
	track.corner_ids = ["sweep", "ring", "kink", "hairpin", "infield", "island", "top", "chicaneRight", "chicaneLeft", "steepWall", "final"]
	track.stand = Track.Stand.new(0, 0, 5.4)
	track.cars = ["buggyClassic", "buggy4wd", "monsterVan"]
	track.surface = Surface.GLUE_CARPET
	track.outside = Surface.GLUE_CARPET
	track.high_barriers = HIGH_BARRIERS
	track.barriers = ([FRONT] as Array[Array]) + HIGH_BARRIERS + ([BEAM] as Array[Array]) + HOSES
	for at: Vec2 in TYRES:
		track.barriers.append(_tyre(at))
	track.terrain = Terrain.new()
	track.terrain.lanes = [Terrain.Lane.new(2.8, 0)]
	track.terrain.ground = hangar_ground
	track.terrain.exact = true
	track.terrain.banks = [PIPE]
	for p: Vec2 in RED + LIME:
		track.terrain.bumps.append(Terrain.Bump.new(p, DISC.radius, DISC.height))
	return track
