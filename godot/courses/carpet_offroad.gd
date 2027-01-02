## Offroad-Aufbau in der Halle der Teppichstrecke: Tisch zum Darüber- und Darunterfahren,
## Podest an der Theke, Teppichhügel und Holzrampe an der rechten Wand.
##
## Abgenommen aus einem Foto vom Fahrerstand, dessen Kameralage über Wände und Teppichnähte
## bestimmt ist. Den Maßstab liefern die 4 m breiten Teppichbahnen; ein Fass im Bild passt dazu.
## Ursprung = Standort der Kamera, x an der Fahrerstandwand entlang, y von ihr weg, alles in m.
## Die Ecke rechts vorn verdeckt das Foto, sie ist nach Videobildern geschätzt, ebenso alle Höhen.
class_name CarpetOffroad
extends RefCounted

## pits ist die Ecke des Fahrerlagers, das in die Halle hineinragt.
const ROOM := {"min_x": -7.04, "max_x": 9.93, "min_y": 0.8, "max_y": 20.75, "pits": [1.84, 9.14], "pillar": [2.06, 6.53], "pillar_size": 0.66}
## Flache Platte auf zwei Böcken, schräg im Raum: `from` und `to` liegen auf ihrer Mittellinie.
const TABLE := {"from": [-2.0, 5.03], "to": [-0.19, 3.745], "width": 2.2, "height": 0.27, "up": 1.9, "down": 1.7}
## So weit unter der Platte stehen die Böcke; sie halten nur Autos auf, die unter dem Tisch fahren.
const LEG := 0.22
## Erhöhte Kehre an der Theke: im oberen Feld eine Rampe hinauf, im unteren drei Stufen herunter.
## Die Stufen sind versetzt übereinanderliegende Platten, ihre Kanten (x) und Höhen stammen aus Foto und Video.
## Der Teppich darüber macht aus jeder Kante eine kurze Schräge der Länge `edge`.
const PODIUM := {"min_y": 9.2, "middle": 11.1, "max_y": 13.3, "height": 0.3, "up": [-0.95, 0.85], "steps": [-0.14, 0.2, 0.83], "edge": 0.14}
const HILL := {"x": 5.2, "y": 2.9, "half": 1.05, "reach": 0.55, "height": 0.07}
## Holzrampe rechts, befahren vom Stand weg; je Stützstelle y und Höhe
const WOOD := {"x": 7.74, "profile": [[2.9, 0.0], [4.3, 0.22], [5.2, 0.22], [6.9, 0.0]]}
const LANE := [
	# Lange Gerade an den Bannern, hintere Kehre
	[-5.9, 8], [-5.9, 12], [-5.88, 15.8], [-5.65, 18], [-4.6, 19.2], [-2.9, 19.4], [-1, 19.2], [0.3, 18.5], [0.75, 17.2], [0.7, 15.6], [0.2, 14.55], [-0.75, 14.25], [-1.45, 14.85],
	[-1.6, 15.9], [-2.05, 16.75], [-2.75, 16.95], [-3.4, 16.6], [-3.68, 15.7], [-3.68, 13.8], [-3.5, 12.75], [-2.7, 12.15], [-1.5, 12.08],
	# Hinauf auf das Podest, um das Bandenende und hinunter ins mittlere Feld
	[-0.2, 12.1], [0.8, 12], [1.3, 11.35], [1.12, 10.55], [0.4, 10.18], [-1, 10.1], [-2.3, 9.95], [-3.2, 9.5], [-3.65, 8.5], [-3.95, 7.5], [-3.85, 6.65], [-3.3, 5.95],
	# Über den Tisch, rechts an der Säule vorbei
	[-2, 5.03], [-1.1, 4.39], [-0.19, 3.745], [0.7, 3.12], [1.5, 2.72], [2.3, 2.85], [2.72, 3.6], [2.9, 4.6], [3.5, 5.4], [4.6, 5.72], [5.7, 5.7], [6.45, 5.2], [6.5, 4.45], [5.85, 3.8],
	# Hügel, Holzrampe, an der Warnkante zurück
	[5.35, 3.1], [5.35, 2.2], [6, 1.72], [7.2, 1.66], [8.3, 1.85], [8.85, 2.7], [8.87, 4], [8.87, 5.5], [8.75, 6.9], [8, 7.85], [6.7, 8.05], [4.8, 8.02], [3, 7.95], [1.75, 7.8],
	# Hinter der Säule unter dem Tisch hindurch zum Stand
	[0.85, 7.1], [0.06, 6.02], [-0.52, 5.2], [-1.1, 4.39], [-1.75, 3.47], [-2.55, 2.45], [-3.6, 1.9], [-4.8, 2.05], [-5.6, 2.9], [-5.88, 4.3],
]

static var _length := sqrt(pow(TABLE.to[0] - TABLE.from[0], 2) + pow(TABLE.to[1] - TABLE.from[1], 2))
static var _ax: float = (TABLE.to[0] - TABLE.from[0]) / _length
static var _ay: float = (TABLE.to[1] - TABLE.from[1]) / _length
static var LEGS: Array[Array] = _legs()
## Kantenbretter an den Rampen des Tisches
static var SIDES: Array[Array] = _sides()
## Weiße Banden
static var RAILS: Array[Array] = [
	_points([[-4.53, 11.05], [0.25, 11.1]]),
	_curve([[-2.58, 16.16], [-2.72, 14.9], [-2.66, 14.02], [-2.4, 13.45], [-1.87, 13.1], [-0.99, 13.1], [-0.05, 13.2]]),
	_points([[-0.05, 13.2], [1.84, 13.45]]),
	_curve([[-2.13, 6.48], [-2.3, 6.66], [-2.35, 6.94], [-2.28, 7.26], [-1.77, 7.95], [-0.98, 8.59], [-0.15, 9.2]]),
	_points([[-0.15, 9.2], [1.84, 9.14]]),
	_points([[-1.11, 6.32], [-0.52, 7.16], [0.35, 8.33], [0.55, 8.5], [1.25, 8.82], [2.28, 9.12]]),
	_points([[0.8, 4.89], [1.76, 6.3]]),
	_points([[1.72, 6.2], [1.7, 4.65], [1.64, 4.45], [1.24, 4.13], [0.8, 4.89]]),
	_points([[2.98, 6.84], [7.21, 6.94], [7.54, 6.64], [7.74, 6.3]]),
	_points([[WOOD.x, 6.3], [WOOD.x, 3.6]]),
	_curve([[WOOD.x, 3.6], [7.82, 3.3], [7.6, 3.02], [7.05, 2.98], [6.8, 2.72], [6.42, 2.65]]),
	_points([[-0.56, 2], [-0.35, 1.9], [2.97, 1.78], [3.67, 1.81]]),
	_points([[-0.76, 2.83], [-1.29, 1.96]]),
]
## Weiße Schläuche
static var HOSES: Array[Array] = [
	# Großer Bogen vor dem Stand, lange Gerade, hintere Kehre
	_curve([[-2.66, 4.11], [-3, 3.69], [-3.27, 3.3], [-3.55, 3.0], [-3.85, 2.94], [-4.25, 3.13], [-4.62, 3.42], [-4.76, 3.9], [-4.75, 5.16], [-4.72, 8.03], [-4.65, 12.6], [-4.65, 16], [-4.45, 17.24], [-3.8, 17.75], [-2.74, 18], [-1.35, 17.8], [-0.7, 17.26], [-0.47, 16.5], [-0.42, 15.45]]),
	_curve([[5.65, 4.73], [5.1, 4.55], [4.5, 4.3], [4, 4.1], [3.78, 3.8], [3.72, 3.1], [3.66, 2.45], [3.67, 1.81]]),
]
static var CARPET_OFFROAD := _build()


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
	for p: PackedFloat64Array in _spline(rows, false, 4):
		out.append(Vec2.new(p[0], p[1]))
	return out


## Punkt auf dem Tisch und seinen Rampen: `along` ab Tischanfang in Fahrtrichtung, `side` nach links, m
static func table_point(along: float, side: float) -> Vec2:
	return Vec2.new(TABLE.from[0] + _ax * along - _ay * side, TABLE.from[1] + _ay * along + _ax * side)


static func _legs() -> Array[Array]:
	var half: float = TABLE.width / 2
	var out: Array[Array] = []
	for along: float in [LEG, _length - LEG]:
		out.append([table_point(along, -half), table_point(along, half)] as Array[Vec2])
	return out


static func _sides() -> Array[Array]:
	var half: float = TABLE.width / 2
	var out: Array[Array] = []
	for span: Array in [[-TABLE.up, 0.0], [_length, _length + TABLE.down]]:
		for side: float in [-half, half]:
			out.append([table_point(span[0], side), table_point(span[1], side)] as Array[Vec2])
	return out


static func _walls() -> Array[Array]:
	var s: float = ROOM.pillar_size / 2
	var x: float = ROOM.pillar[0]
	var y: float = ROOM.pillar[1]
	return [
		_points([
			[ROOM.min_x, ROOM.min_y], [ROOM.max_x, ROOM.min_y], [ROOM.max_x, ROOM.pits[1]], ROOM.pits,
			[ROOM.pits[0], ROOM.max_y], [ROOM.min_x, ROOM.max_y], [ROOM.min_x, ROOM.min_y],
		]),
		_points([[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s], [x - s, y - s]]),
	]


static func _smooth(t: float) -> float:
	var v := clampf(t, 0.0, 1.0)
	return v * v * (3 - 2 * v)


static func offroad_ground(p: Vec2) -> float:
	var dx: float = p.x - TABLE.from[0]
	var dy: float = p.y - TABLE.from[1]
	var along := dx * _ax + dy * _ay
	if absf(dy * _ax - dx * _ay) < TABLE.width / 2 + Relief.CELL:
		# Die Rampen reichen ein Stück unter die Platte, sonst fiele das Raster schon vor ihrer Kante ab.
		if along > -TABLE.up and along < 1.5 * Relief.CELL:
			return TABLE.height * clampf(1 + along / TABLE.up, 0.0, 1.0)
		if along > _length - 1.5 * Relief.CELL and along < _length + TABLE.down:
			return TABLE.height * clampf(1 - (along - _length) / TABLE.down, 0.0, 1.0)
	if p.x < ROOM.pits[0] + 0.2 and p.y > PODIUM.min_y - 0.05 and p.y < PODIUM.max_y + 0.1:
		var ramp := _smooth((p.x - PODIUM.up[0]) / (PODIUM.up[1] - PODIUM.up[0]))
		var stairs := 0.0
		for edge: float in PODIUM.steps:
			stairs += _smooth((p.x - edge) / PODIUM.edge + 0.5)
		stairs /= PODIUM.steps.size()
		# Neben der Bande gehen Rampe und Stufen ineinander über.
		var side := _smooth((p.y - PODIUM.middle) / 0.4 + 0.5)
		return PODIUM.height * (stairs + (ramp - stairs) * side)
	if p.x > WOOD.x - Relief.CELL / 2:
		for i: int in range(1, WOOD.profile.size()):
			var a: Array = WOOD.profile[i - 1]
			var b: Array = WOOD.profile[i]
			if b[0] < p.y:
				continue
			# Vor der Rampe gilt die erste Stützstelle, dort ist die Höhe 0.
			if p.y > WOOD.profile[0][0]:
				return a[1] + (b[1] - a[1]) * _smooth((p.y - a[0]) / (b[0] - a[0]))
			break
	var u := absf(p.x - HILL.x)
	var v := absf(p.y - HILL.y)
	return HILL.height * _smooth((HILL.half - u) / 0.2) * (0.5 + 0.5 * cos(PI * v / HILL.reach)) if v < HILL.reach else 0.0


static func _build() -> Track:
	var track := Track.new()
	track.id = "carpetOffroad"
	track.width = 2.5
	for p: PackedFloat64Array in _spline(LANE, true, 6):
		track.waypoints.append(Waypoint.new(p[0], p[1]))
	track.corner_ids = ["top", "island", "infield", "kink", "bridge", "bridgeExit", "hairpin", "snail", "windows", "fastLeft", "final"]
	track.stand = Track.Stand.new(0, 0, 2.47)
	track.cars = ["buggyClassic", "buggy4wd", "monsterVan"]
	track.surface = Surface.CARPET
	track.outside = Surface.CARPET
	track.high_barriers = _walls()
	track.barriers = RAILS + HOSES + SIDES + LEGS + track.high_barriers
	var terrain := Terrain.new()
	terrain.lanes = [Terrain.Lane.new(2.1, 0)]
	terrain.ground = offroad_ground
	terrain.exact = true
	terrain.bridge = Terrain.Bridge.new()
	terrain.bridge.from = Vec2.new(TABLE.from[0], TABLE.from[1])
	terrain.bridge.to = Vec2.new(TABLE.to[0], TABLE.to[1])
	terrain.bridge.width = TABLE.width
	terrain.bridge.arch = 0
	track.terrain = terrain
	return track
