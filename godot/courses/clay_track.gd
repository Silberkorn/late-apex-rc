## Lehmstrecke nach einem Drohnenfoto mit 45 Bildpunkten je Meter.
## Höhen und Sprünge sind nach Videos geschätzt.
class_name ClayTrack
extends RefCounted

const STAND := [434, 313]
# Bildpunkt x, y, Breite und Höhe in m.
const LANE := [
	[935, 412, 2.9, 0.24], [885, 505, 2.9, 0.18], [832, 606, 2.9, 0.12], [780, 704, 2.9, 0.08], [728, 802, 3, 0.05], [668, 905, 3.1, 0.02],
	# Zielkurve unten, dann die Welle zwischen den Kurvensteinen
	[600, 980, 2.6, 0], [505, 1008, 2.3, 0], [420, 985, 2.3, 0], [380, 925, 2.4, 0], [398, 865, 2.3, 0.02], [382, 815, 2.1, 0.03], [335, 782, 2.1, 0.05], [335, 738, 2.1, 0.07],
	# Außenbahn am Hang, Kehre, zurück und über die Brücke
	[376, 686, 2, 0.1], [428, 628, 2.2, 0.15], [500, 565, 2.2, 0.22], [580, 512, 2, 0.3], [660, 482, 2, 0.34], [728, 500, 2, 0.34], [712, 556, 1.9, 0.32], [636, 586, 1.9, 0.3], [562, 612, 1.9, 0.3], [548, 662, 1.9, 0.32], [612, 688, 1.8, 0.38],
	[695, 684, 1.7, 0.45], [775, 692, 1.7, 0.45], [850, 712, 1.7, 0.42], [890, 750, 1.9, 0.33], [874, 806, 2, 0.2], [832, 850, 2, 0.1], [842, 902, 1.7, 0.05], [910, 906, 1.5, 0.04], [985, 880, 1.8, 0.05],
	# Bergauf über den Tisch, Kehre, bergab in den Kessel
	[1030, 820, 2.3, 0.07], [1030, 745, 2.4, 0.1], [1035, 670, 2.4, 0.13], [1062, 592, 2.5, 0.16], [1105, 518, 2.3, 0.2], [1170, 478, 2.1, 0.22], [1238, 500, 2.3, 0.22], [1256, 560, 2.4, 0.2], [1222, 628, 2.3, 0.16], [1172, 690, 2.1, 0.12], [1148, 738, 2.2, 0.08], [1192, 764, 1.8, 0.06], [1265, 744, 2, 0.07],
	# Über die Steilwand und zurück zur Geraden
	[1345, 712, 2, 0.13], [1420, 690, 2, 0.18], [1484, 658, 1.5, 0.18], [1526, 622, 0.9, 0.18], [1538, 585, 0.7, 0.18], [1526, 548, 0.9, 0.18], [1484, 512, 1.5, 0.18], [1430, 470, 2.9, 0.2], [1378, 424, 3.4, 0.24], [1310, 370, 3.2, 0.26], [1235, 325, 2.4, 0.28], [1140, 288, 2.4, 0.3], [1050, 282, 2.4, 0.3], [992, 315, 2.7, 0.28],
]

static var CLAY_TRACK := _build()


## Dreht den Plan so, dass x am Fahrerstand entlang läuft und y von ihm weg.
static func _at(px: float, py: float) -> Vec2:
	var u := (px - STAND[0]) / 45.0
	var v := (STAND[1] - py) / 45.0
	return Vec2.new(-0.88 * u - 0.475 * v, 0.475 * u - 0.88 * v)


static func _line(points: Array) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for p: Array in points:
		out.append(_at(p[0], p[1]))
	return out


## Breite und Höhe werden nach Weg zugeordnet und brauchen gleichmäßige Abstände.
static func _evenly(points: Array[PackedFloat64Array], count: int) -> Array[PackedFloat64Array]:
	var ring: Array[PackedFloat64Array] = points.duplicate()
	ring.append(points[0])
	var way := PackedFloat64Array([0.0])
	for i: int in range(1, ring.size()):
		way.append(way[-1] + MathUtil.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]))
	var k := 0
	var out: Array[PackedFloat64Array] = []
	for n: int in count:
		var s := float(n) / count * way[-1]
		while way[k + 1] <= s:
			k += 1
		var f := (s - way[k]) / (way[k + 1] - way[k])
		var row := PackedFloat64Array()
		for c: int in ring[k].size():
			row.append(lerpf(ring[k][c], ring[k + 1][c], f))
		out.append(row)
	return out


## Hang vor dem Fahrerstand, sonst ebene Wiese.
static func _ground(p: Vec2) -> float:
	return 1.5 * MathUtil.smooth(3.6, 0.9, p.y) * (0.4 + 0.6 * MathUtil.smooth(12.0, 6.0, absf(p.x)))


static func _build() -> Track:
	var track := Track.new()
	track.id = "clay"
	# Seit die Runde über die Steilwand führt, dauert sie länger.
	track.layout = 2
	track.width = 3
	track.corner_ids = ["sweep", "chicaneLeft", "chicaneRight", "slope", "bridge", "bridgeExit", "fence", "island", "bowl", "steepWall", "final"]
	var stand := _at(STAND[0], STAND[1])
	track.stand = Track.Stand.new(stand.x, stand.y, 3.3)
	track.cars = ["buggyClassic", "buggy4wd", "monsterVan"]
	track.surface = Surface.CLAY
	track.outside = Surface.CLAY_GRASS
	var terrain := Terrain.new()
	var points: Array[PackedFloat64Array] = []
	for row: Array in LANE:
		var p := _at(row[0], row[1])
		points.append(PackedFloat64Array([p.x, p.y, row[2], row[3]]))
	for lane: PackedFloat64Array in _evenly(Spline.spline(points, true, 16), 480):
		track.waypoints.append(Waypoint.new(lane[0], lane[1]))
		terrain.lanes.append(Terrain.Lane.new(lane[2], lane[3]))
	terrain.jumps = [
		Tabletop.new(_at(478, 584), 1.1, 0.9, 1.1, 0.22),
		Tabletop.new(_at(1068, 578), 1.3, 1.2, 1.3, 0.3),
		Tabletop.new(_at(1212, 640), 0.9, 0.5, 0.8, 0.12),
		Tabletop.new(_at(1318, 376), 1.3, 1.5, 1.3, 0.3),
	]
	terrain.bridge = Terrain.Bridge.new()
	terrain.bridge.from = _at(692, 684)
	terrain.bridge.to = _at(852, 713)
	terrain.bridge.width = 1.7
	terrain.bridge.arch = 0.2
	terrain.ground = _ground
	terrain.boards = [
		_line([[870, 932], [930, 935], [1010, 908], [1092, 868]]),
		_line([[1122, 628], [1086, 695], [1086, 738], [1122, 782], [1200, 800], [1290, 784], [1382, 738]]),
		_line([[1400, 742], [1484, 708]]),
		_line([[1010, 600], [1046, 492]]),
		_line([[1125, 610], [1160, 540], [1188, 532]]),
		_line([[1212, 728], [1280, 686]]),
		_line([[430, 708], [468, 632], [520, 592], [600, 550], [655, 540]]),
		_line([[1225, 390], [1298, 420], [1340, 480]]),
	]
	# Rechts vom Balken hinauf, oben herum und links herunter.
	var bank := Bank.new()
	bank.from = _at(1490, 695)
	bank.to = _at(1490, 462)
	bank.base = 0.18
	bank.depth = 1.5
	bank.height = 1.25
	bank.divider.from = _at(1408, 585)
	bank.divider.up = 0.62
	terrain.banks = [bank]
	track.terrain = terrain
	return track
