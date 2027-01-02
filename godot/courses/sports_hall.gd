## Buggystrecke nach Videoaufnahmen von der Empore.
## Der Fahrer steht bei (0, 0), y zeigt zur Glasfront.
class_name SportsHall
extends RefCounted

class Box extends Vec2:
	var heading: float

	func _init(px: float, py: float, angle: float) -> void:
		super(px, py)
		heading = angle


const ROOM := {"min_x": -8.36, "max_x": 29.0, "min_y": -1.0, "max_y": 18.75, "height": 7.0}
const CARPET_AREA := {"min_x": -8.36, "max_x": 20.4, "min_y": 2.55, "max_y": 18.75}
const FRONT_BEAM := [[-6.3, 2.55], [20.4, 2.55]]
const PIPE := {"wall_x": -8.36, "from": 2.95, "to": 6.97, "radius": 2.0, "height": 1.9, "divider": 4.95}
const DISC := {"radius": 0.178, "height": 0.05}
const LANE := [
	# an der Glasfront nach links, um die Schnecke, über den Lattentisch
	[7, 16.95], [3, 17], [-1, 17.05], [-4.2, 16.9], [-6.2, 16], [-6.92, 14.6], [-7, 13.5], [-7, 12.3], [-6.92, 11.1], [-6.5, 9.7], [-5.5, 8.7], [-4.1, 8.4], [-2.85, 9.1], [-2.45, 10.5], [-2.55, 12],
	[-2.2, 13.3], [-1.1, 13.8], [0.1, 13.1], [0.75, 11.6], [0.8, 9.9], [0.55, 8.2], [-0.4, 6.8], [-2, 6.05], [-4, 5.95],
	# Steilwand, unten zurück und zwischen den Kissen hindurch auf die Holzrampe
	[-6.1, 5.97], [-7.3, 5.72], [-7.72, 4.95], [-7.3, 4.18], [-6.1, 3.92], [-4, 3.85], [-1.5, 3.75], [0.8, 3.8], [2.3, 4.5], [3, 5.9], [4, 6.9], [5.2, 6.4], [6.1, 5.1], [7.2, 4.15], [8.8, 3.95], [11.5, 3.95],
	# Kehre, schwarze Rampe, um den rechten Balken und über die flache Platte
	[13.1, 4], [14, 4.9], [13.6, 6], [12.2, 6.3], [10.6, 6.3], [9.3, 6.7], [8.8, 7.6], [9.3, 8.4], [10.4, 8.62], [11.9, 8.72], [13.5, 8.85],
	[15, 8.95], [15.9, 8.7], [16.35, 7.9], [16.4, 6.8], [16.35, 5.6], [16.5, 4.3], [17.3, 3.7], [18.15, 4.2], [18.42, 5.5], [18.58, 7.4], [18.74, 9.3], [18.9, 11.2], [19.06, 13.2], [19.1, 15.3], [18.6, 16.9], [17.6, 17.1], [16.8, 16.2], [16.6, 14.5], [16, 12.8], [14.6, 11.7],
	# zurück nach links, Kehre um die Pylone, Rampe an der Glasfront
	[12, 11.5], [9, 11.3], [6.5, 10.9], [4.8, 10.9], [3.85, 11.8], [3.9, 13], [5, 13.8], [6.8, 13.97], [11, 13.97], [13.3, 13.9], [14.4, 14.6], [14.4, 15.9], [13.2, 16.8], [10.5, 16.95],
]

## In Fahrtrichtung ab Start. Tisch und Platte sind geschätzt.
static var RAMPS: Array[Ramp] = [
	Ramp.new(Vec2.new(-2.62, 11.57), 2.33, 2.05, 0.45, 0.2, 0.45, 0.18, "table"),
	Ramp.new(Vec2.new(9.78, 3.95), 0, 2, 1.05, 1.76, 1.85, 0.44, "wood"),
	Ramp.new(Vec2.new(12.1, 8.6), 0, 1.96, 0.95, 1, 1, 0.41, "black"),
	Ramp.new(Vec2.new(18.4, 9.27), 1.12, 1.85, 0.6, 0.3, 0.6, 0.04, "wood"),
	Ramp.new(Vec2.new(10.35, 13.97), 0, 2.05, 1.28, 1.72, 2.15, 0.38, "black"),
]
static var BEAMS: Array[Array] = [
	_at(FRONT_BEAM),
	# Schnecke: von der Steilwand bis zum Lattentisch und dahinter weiter bis zur Glasfrontrampe
	_at([[-6.6, 6.94], [-5.5, 6.94], [-1.65, 7.25], [-1.02, 8], [-0.5, 9.85], [-0.53, 10.95], [-1.11, 11.86], [-1.78, 12.4]]),
	_at([[-3.6, 11.2], [-3.9, 10.1], [-4.79, 10.41], [-5.41, 11.14], [-5.45, 12.14], [-5.52, 14.2], [-4.86, 14.82], [-4.18, 15.14], [-2.36, 15.36], [1.36, 15.25], [5, 15.08], [13.1, 15.1]]),
	# Trennbalken der Steilwand, dann quer durch die Halle bis zum Turnkasten
	_at([[-7.25, 4.95], [-4.3, 4.97], [-3, 4.87], [-1, 4.8], [0, 4.82], [1.45, 5.72], [1.92, 7.25], [2.08, 9.2], [2.1, 11.1], [2.03, 13.1], [2.05, 14.6]]),
	_at([[4.33, 5.85], [4.25, 2.55]]),
	# Mittelbalken bis zur flachen Platte
	_at([[2.25, 9.9], [4, 9.8], [6.05, 9.47], [8.05, 10.16], [10, 10.2], [12.2, 10.37], [13.6, 10.36], [15.6, 10.16], [17.4, 9.7]]),
	_at([[9.1, 10.12], [11.1, 9.66]]),
	_at([[7.33, 9.77], [7.55, 7.95], [7.4, 6.1], [7.65, 5.25], [9.2, 5.08], [12.75, 5.05]]),
	_at([[10.3, 7.62], [14, 7.42], [14.9, 6.97], [15.26, 6.2], [15.45, 4.33], [15.72, 2.45]]),
	_at([[17.4, 9.7], [17.07, 8.95], [17.3, 7], [17.33, 5]]),
	_at([[17.34, 7.4], [17.97, 5.75], [17.45, 4.92]]),
	_at([[17.3, 6.2], [17.75, 6.05]]),
	_at([[19.33, 8.88], [20.3, 7.5]]),
	_at([[19.65, 9.5], [20.5, 10.7]]),
	_at([[17.4, 9.7], [17.7, 10.7], [17.8, 12.8], [18, 15.7]]),
	# Glasfrontrampe
	_at([[15.7, 18.6], [15.5, 14.5], [15.28, 13.45], [14.4, 12.93], [13.35, 12.73], [11.45, 12.77], [9.45, 12.85], [5.75, 12.1]]),
	_at([[5.5, 12.64], [7.8, 12.87], [9, 12.88]]),
	_at([[6.25, 12.25], [7.1, 12.77]]),
]
static var DISCS := _at([
	[-5.62, 10.95], [-5.35, 10.53], [-5, 10.16], [-4.62, 9.88], [-4.22, 9.77], [-3.78, 9.75], [-3.32, 9.79],
	[-5.62, 14.42], [-5.45, 14.75],
	[1.7, 5.68], [1.42, 5.35], [1.06, 5.14], [4.3, 5.9],
	[7.2, 5.67], [7.3, 5.28], [7.6, 5], [12.8, 5.03],
	[10.1, 7.57], [14.26, 7.55], [14.6, 7.36], [14.93, 7.14],
	[17.17, 4.83], [18.05, 15.8],
	[14.55, 12.53], [14.86, 12.75], [15.18, 13.05], [15.36, 13.4], [15.5, 13.8], [15.55, 14.2],
	[5.36, 12.6], [5.3, 12.2], [5.5, 11.86], [13.3, 15],
])
static var CONES := _at([[-3.35, 10.65], [-1.52, 12.52], [7.8, 5.48], [10.35, 10.02], [17.2, 10.05], [19.45, 9.1], [5.35, 12.2], [-7.05, 2.4]])
static var BOXES: Array[Box] = [Box.new(1.77, 14.85, 0), Box.new(-8.1, 7.95, PI / 2)]
static var EDGES: Array[Array] = [
	_at([[CARPET_AREA.min_x, 2.9], [-6.4, 2.9], [-6.3, CARPET_AREA.min_y]]),
	_at([[CARPET_AREA.max_x, CARPET_AREA.min_y], [CARPET_AREA.max_x, CARPET_AREA.max_y - 0.15],
		[CARPET_AREA.min_x + 0.12, CARPET_AREA.max_y - 0.15], [CARPET_AREA.min_x + 0.12, 7.02], [-6.6, 6.94]]),
	_at([[7.85, 2.9], [12.5, 2.9]]),
	_at([[11.1, 9.66], [13.6, 9.62]]),
]
## Rand der Steilwand, hält auch springende Autos. Oben stoßen sie erst an, kurz unter der Kante.
static var WALL_EDGE := _at([[-6.4, 2.9], [CARPET_AREA.min_x - 0.02, 2.9], [CARPET_AREA.min_x - 0.02, 7.02], [-6.6, 6.94]])
static var SPORTS_HALL := _build()


static func _at(points: Array) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for p: Array in points:
		out.append(Vec2.new(p[0], p[1]))
	return out


static func _over(v: float, e: float) -> float:
	return (v + e) ** 2 / (4 * e) if absf(v) < e else maxf(0.0, v)


## Die Platten biegen sich an beiden Knicken.
static func _rounded(t: float, e: float = 0.2) -> float:
	return _over(t, e) - _over(t - 1.0, e)


static func hall_ground(p: Vec2) -> float:
	var h := 0.0
	for r: Ramp in RAMPS:
		var dx := p.x - r.at.x
		var dy := p.y - r.at.y
		var along := dx * cos(r.heading) + dy * sin(r.heading)
		var across := dy * cos(r.heading) - dx * sin(r.heading)
		# Eine Rasterweite mehr: Sonst fällt das Raster schon vor der gezeichneten Kante ab.
		if absf(across) > r.width / 2 + Relief.CELL:
			continue
		var ramp := 1 - (-along - r.flat / 2) / r.up if along < 0 else 1 - (along - r.flat / 2) / r.down
		h = maxf(h, r.height * _rounded(ramp))
	var d: float = p.x - PIPE.wall_x
	# Seitlich bis hinter den Rand: Sonst kippt ein Auto dort mit zwei Rädern ins Leere.
	if p.y > PIPE.from - 0.3 and p.y < PIPE.to + Relief.CELL and d < PIPE.radius:
		var rise := sqrt(maxf(0.0, PIPE.radius ** 2 - (PIPE.radius - maxf(0.0, d)) ** 2))
		h = maxf(h, minf(PIPE.height, PIPE.radius - rise))
	return h


static func _build() -> Track:
	var track := Track.new()
	track.id = "arena"
	track.width = 3.2
	var points: Array[PackedFloat64Array] = []
	for row: Array in LANE:
		points.append(PackedFloat64Array(row))
	for p: PackedFloat64Array in Spline.spline(points, true, 6):
		track.waypoints.append(Waypoint.new(p[0], p[1]))
	track.corner_ids = ["windows", "snail", "ring", "steepWall", "kink", "chicaneRight", "chicaneLeft", "hairpin",
		"infield", "bend", "island", "top", "sweep", "drop", "final"]
	track.stand = Track.Stand.new(0, 0, 4.8)
	track.cars = ["buggyClassic", "buggy4wd", "monsterVan"]
	track.surface = Surface.CARPET
	track.outside = Surface.CARPET
	var rim: Array[Array] = [WALL_EDGE]
	track.barriers = BEAMS + EDGES + rim
	track.high_barriers = rim
	track.terrain = Terrain.new()
	track.terrain.lanes = [Terrain.Lane.new(3, 0)]
	track.terrain.ground = hall_ground
	track.terrain.exact = true
	for p: Vec2 in DISCS:
		track.terrain.bumps.append(Terrain.Bump.new(p, DISC.radius, DISC.height))
	return track
