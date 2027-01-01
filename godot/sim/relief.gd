## Höhenmodell einer Geländestrecke als Raster. Die Brücke liegt als zweite Ebene
## darüber; wer von beiden gilt, weiß nur, wer die Stelle auf der Runde kennt.
class_name Relief
extends RefCounted

const CELL := 0.1
const MARGIN := 6.0
## So weit neben der Fahrbahn ist das Gelände noch so hoch wie sie selbst.
const SHOULDER := 0.15
## Weiter weg von jeder Fahrbahn gilt die vorgegebene Höhe, dazwischen ein Hang.
const SLOPE_REACH := 3.0
## So weit vor dem Fuß beginnt die Ausrundung zur Steilwand, m
const FOOT := 0.25
## Ausrundung an Rampenkanten
const ROUNDING := 0.12


## Höhen entlang einer Linie und wo sie über die Brücke führt, sonst null
class Along extends RefCounted:
	var heights := PackedFloat64Array()
	var bridge: Span


var center: Path
var terrain: Terrain
var min_x: float
var min_y: float
var nx: int
var ny: int
var heights := PackedFloat32Array()
## Wie `heights`, aber ohne Steilwände: der Boden, auf dem sie stehen
var under: PackedFloat32Array
## 1 = Fahrbahn, 0 = Gelände, je Rasterpunkt
var lane := PackedByteArray()
## Abstand zum Fahrbahnrand in m je Rasterpunkt; negativ = auf der Bahn, unendlich = weit weg
var edge := PackedFloat32Array()
## 1 = Rasterpunkt auf einer Steilwand; sie gehören zur Strecke.
var banked := PackedByteArray()
## Brücke auf der Mittellinie, sonst null
var bridge: Span

var _widths: PackedFloat64Array
var _base: PackedFloat64Array
var _has_banks := false
var _deck_dir: Vec2
var _deck_length: float
## 1 = In der Rasterzelle kann ein Kissen liegen. Erspart sonst überall die Suche.
var _bumpy := PackedByteArray()
var _spot := Vec2.new()


func _init(middle: Path, land: Terrain, widths: PackedFloat64Array) -> void:
	center = middle
	terrain = land
	_widths = widths
	_base = _profile()
	if terrain.bridge:
		var from := terrain.bridge.from
		var to := terrain.bridge.to
		bridge = Span.new(center.project(from).s, center.project(to).s)
		_deck_length = MathUtil.dist(from.x, from.y, to.x, to.y)
		_deck_dir = Vec2.new((to.x - from.x) / _deck_length, (to.y - from.y) / _deck_length)

	min_x = INF
	min_y = INF
	var max_x := -INF
	var max_y := -INF
	for p: PathPoint in center.points:
		min_x = minf(min_x, p.x)
		min_y = minf(min_y, p.y)
		max_x = maxf(max_x, p.x)
		max_y = maxf(max_y, p.y)
	min_x -= MARGIN
	min_y -= MARGIN
	nx = ceili((max_x + MARGIN - min_x) / CELL) + 1
	ny = ceili((max_y + MARGIN - min_y) / CELL) + 1
	heights.resize(nx * ny)
	lane.resize(nx * ny)
	banked.resize(nx * ny)
	_bumpy.resize(nx * ny)
	edge.resize(nx * ny)
	edge.fill(INF)
	_mark_bumps()
	_fill()
	under = heights.duplicate()
	for bank: Bank in terrain.banks:
		_raise(bank)


## Höhe der Fahrbahnmitte: Grundverlauf plus Sprünge
func _profile() -> PackedFloat64Array:
	var lanes := terrain.lanes
	var h := PackedFloat64Array()
	for p: PathPoint in center.points:
		var k := p.s / center.length * lanes.size()
		var i := floori(k) % lanes.size()
		h.append(lerpf(lanes[i].height, lanes[(i + 1) % lanes.size()].height, k - floorf(k)))
	for j: Tabletop in terrain.jumps:
		var middle := center.project(j.at).s
		for i: int in h.size():
			var d := center.delta(middle, center.points[i].s)
			var ramp := 1.0 - (-d - j.flat / 2.0) / j.up if d < 0.0 else 1.0 - (d - j.flat / 2.0) / j.down
			h[i] += j.height * clampf(ramp, 0.0, 1.0)
	var n := h.size()
	var reach := MathUtil.round_js(ROUNDING / center.step())
	var out := PackedFloat64Array()
	for i: int in n:
		var sum := 0.0
		for k: int in range(-reach, reach + 1):
			sum += h[(i + k + n) % n]
		out.append(sum / (2 * reach + 1))
	return out


## Höhe der Fahrbahnmitte bei `s`
func lane_height(s: float) -> float:
	if terrain.exact:
		return terrain.ground.call(center.at(s))
	var k := center.wrap_s(s) / center.step()
	var i := floori(k) % _base.size()
	return lerpf(_base[i], _base[(i + 1) % _base.size()], k - floorf(k))


func on_bridge(s: float, slack: float = 0.0) -> bool:
	return bridge != null and s > bridge.from - slack and s < bridge.to + slack


func _mark_bumps() -> void:
	for b: Terrain.Bump in terrain.bumps:
		for j: int in range(maxi(0, floori((b.at.y - b.radius - min_y) / CELL)), mini(ny - 1, floori((b.at.y + b.radius - min_y) / CELL)) + 1):
			for i: int in range(maxi(0, floori((b.at.x - b.radius - min_x) / CELL)), mini(nx - 1, floori((b.at.x + b.radius - min_x) / CELL)) + 1):
				_bumpy[j * nx + i] = 1


func _fill() -> void:
	var exact := terrain.exact
	var ground := terrain.ground
	var step := center.step()
	var free := PackedByteArray()
	free.resize(nx * ny)
	free.fill(1)
	for index: int in center.points.size():
		var p := center.points[index]
		if on_bridge(p.s):
			continue
		var half := _widths[index] / 2.0
		var r := ceili((half + SLOPE_REACH) / CELL)
		var cx := MathUtil.round_js((p.x - min_x) / CELL)
		var cy := MathUtil.round_js((p.y - min_y) / CELL)
		var c := cos(p.heading)
		var s := sin(p.heading)
		var px := min_x - p.x
		var py := min_y - p.y
		for gy: int in range(maxi(0, cy - r), mini(ny - 1, cy + r) + 1):
			var dy := py + gy * CELL
			var row := gy * nx
			for gx: int in range(maxi(0, cx - r), mini(nx - 1, cx + r) + 1):
				var dx := px + gx * CELL
				var d := sqrt(dx * dx + dy * dy) - half
				var k := row + gx
				if d >= edge[k]:
					continue
				var along := dx * c + dy * s
				if d < SHOULDER and absf(along) <= step:
					edge[k] = d
					free[k] = 0
					lane[k] = 1 if d < 0.0 else 0
					# Bei vorgegebenem Boden wird die Höhe unten ohnehin ersetzt.
					if not exact:
						heights[k] = lane_height(p.s + along)
				elif free[k]:
					edge[k] = d
	if exact:
		for gy: int in ny:
			for gx: int in nx:
				_spot.x = min_x + gx * CELL
				_spot.y = min_y + gy * CELL
				heights[gy * nx + gx] = ground.call(_spot)
		return
	var slopes := PackedInt32Array()
	for gy: int in ny:
		for gx: int in nx:
			var k := gy * nx + gx
			if not free[k]:
				continue
			_spot.x = min_x + gx * CELL
			_spot.y = min_y + gy * CELL
			heights[k] = ground.call(_spot)
			if edge[k] <= SLOPE_REACH and gx > 0 and gy > 0 and gx < nx - 1 and gy < ny - 1:
				slopes.append(k)
	# Böschungen spannen sich wie ein Tuch zwischen Fahrbahnen und Umgebung.
	var width := nx
	for sweep: int in 240:
		var pull := 1.8 if sweep < 200 else 1.0
		for k: int in slopes:
			var h := heights[k]
			heights[k] = h + pull * ((heights[k - 1] + heights[k + 1] + heights[k - width] + heights[k + width]) / 4.0 - h)


## Steilwand ins Raster eintragen. Sie steht auf dem Gelände, dessen Höhe in `under` erhalten bleibt.
func _raise(bank: Bank) -> void:
	var length := MathUtil.dist(bank.from.x, bank.from.y, bank.to.x, bank.to.y)
	var x := (bank.to.x - bank.from.x) / length
	var y := (bank.to.y - bank.from.y) / length
	for gy: int in ny:
		for gx: int in nx:
			var dx := min_x + gx * CELL - bank.from.x
			var dy := min_y + gy * CELL - bank.from.y
			var along := dx * x + dy * y
			var out := dx * y - dy * x
			# Eine Rasterweite mehr, damit die Fläche bis zu den Kanten stimmt
			if along < -CELL or along > length + CELL or out < -FOOT or out > bank.depth + 2.0 * CELL:
				continue
			heights[gy * nx + gx] = bank.base + _wall_height(bank, minf(out, bank.depth))
			banked[gy * nx + gx] = 1
			_has_banks = true


## Viertelrohr oder ebene Platte mit ausgerundetem Fuß
static func _wall_height(bank: Bank, out: float) -> float:
	if bank.quarter_pipe:
		return bank.height * (1.0 - sqrt(1.0 - clampf(out / bank.depth, 0.0, 1.0) ** 2))
	return bank.height * _wall_rise(out) / _wall_rise(bank.depth)


static func _wall_rise(v: float) -> float:
	return maxf(0.0, v + FOOT) ** 2 / (4.0 * FOOT) if v < FOOT else v


## Punkt auf einer Steilwand: `along` von `from` nach `to`, `out` ab ihrem Fuß, m
func bank_point(bank: Bank, along: float, out: float) -> Vec2:
	var length := MathUtil.dist(bank.from.x, bank.from.y, bank.to.x, bank.to.y)
	var x := (bank.to.x - bank.from.x) / length
	var y := (bank.to.y - bank.from.y) / length
	return Vec2.new(bank.from.x + x * along + y * out, bank.from.y + y * along - x * out)


## Bretter an den Seiten und oben, dazu der Balken in der Mitte
func bank_boards() -> Array[Array]:
	var out: Array[Array] = []
	for bank: Bank in terrain.banks:
		out.append(bank_rim(bank))
		out.append(bank_divider(bank))
	return out


func bank_rim(bank: Bank) -> Array[Vec2]:
	var length := MathUtil.dist(bank.from.x, bank.from.y, bank.to.x, bank.to.y)
	return [bank_point(bank, 0.0, 0.6), bank_point(bank, 0.0, bank.depth), bank_point(bank, length, bank.depth), bank_point(bank, length, 0.6)]


func bank_divider(bank: Bank) -> Array[Vec2]:
	var length := MathUtil.dist(bank.from.x, bank.from.y, bank.to.x, bank.to.y)
	var start := bank.divider.from
	var along := (start.x - bank.from.x) * ((bank.to.x - bank.from.x) / length) + (start.y - bank.from.y) * ((bank.to.y - bank.from.y) / length)
	return [start, bank_point(bank, along, 0.0), bank_point(bank, along, bank.divider.up)]


## Höhe des Geländes; `deck`: Das Auto ist auf der Brücke und nicht darunter.
func height(x: float, y: float, deck: bool = false) -> float:
	if deck:
		var h := deck_height(x, y)
		if not is_nan(h):
			return h
	var gx := clampf((x - min_x) / CELL, 0.0, nx - 1.001)
	var gy := clampf((y - min_y) / CELL, 0.0, ny - 1.001)
	var i := int(gx)
	var j := int(gy)
	var u := gx - i
	var v := gy - j
	var k := j * nx + i
	var bump := 0.0
	if _bumpy[k]:
		for b: Terrain.Bump in terrain.bumps:
			var dx := x - b.at.x
			var dy := y - b.at.y
			var r2 := (dx * dx + dy * dy) / (b.radius * b.radius)
			if r2 < 1.0:
				bump = maxf(bump, b.height * (1.0 - r2))
	return bump + (heights[k] * (1.0 - u) + heights[k + 1] * u) * (1.0 - v) + (heights[k + nx] * (1.0 - u) + heights[k + nx + 1] * u) * v


## Lage auf der Brücke in m ab ihrem Anfang; NAN, wenn es keine gibt oder der Punkt seitlich daneben liegt
func along_deck(x: float, y: float) -> float:
	if not _deck_dir:
		return NAN
	var dx := x - terrain.bridge.from.x
	var dy := y - terrain.bridge.from.y
	if absf(dy * _deck_dir.x - dx * _deck_dir.y) > terrain.bridge.width / 2.0:
		return NAN
	return dx * _deck_dir.x + dy * _deck_dir.y


func deck_length() -> float:
	return _deck_length


## Höhe der Brückenplatte oder NAN, wenn der Punkt daneben liegt
func deck_height(x: float, y: float) -> float:
	var along := along_deck(x, y)
	return _deck_z(along / _deck_length) if along >= 0.0 and along <= _deck_length else NAN


## Abstand zum nächsten Fahrbahnrand, grob gerastert; auf Steilwänden 0
func edge_at(p: Vec2) -> float:
	var k := _cell_at(p.x, p.y)
	if k < 0:
		return INF
	return 0.0 if banked[k] else edge[k]


func has_banks() -> bool:
	return _has_banks


func on_bank(p: Vec2) -> bool:
	return on_bank_at(p.x, p.y)


func on_bank_at(x: float, y: float) -> bool:
	var k := _cell_at(x, y)
	return k >= 0 and banked[k] == 1


## Nächster Rasterpunkt, -1 = außerhalb
func _cell_at(x: float, y: float) -> int:
	var i := MathUtil.round_js((x - min_x) / CELL)
	var j := MathUtil.round_js((y - min_y) / CELL)
	return -1 if i < 0 or j < 0 or i >= nx or j >= ny else j * nx + i


func _deck_z(t: float) -> float:
	return lerpf(lane_height(bridge.from), lane_height(bridge.to), t) + 4.0 * terrain.bridge.arch * t * (1.0 - t)


## Punkt auf der Brücke: `t` 0 bis 1 in Fahrtrichtung, `side` in m nach links. Die Höhe liefert `deck_height`.
func deck_point(t: float, side: float) -> Vec2:
	var from := terrain.bridge.from
	return Vec2.new(from.x + _deck_dir.x * t * _deck_length - _deck_dir.y * side, from.y + _deck_dir.y * t * _deck_length + _deck_dir.x * side)


## Geländer links und rechts der Brücke
func rails() -> Array[Array]:
	var out: Array[Array] = []
	if not terrain.bridge:
		return out
	for side: float in [1.0, -1.0]:
		var gap := side * (terrain.bridge.width / 2.0 + 0.02)
		var rail: Array[Vec2] = []
		for p: Vec2 in [terrain.bridge.from, terrain.bridge.to]:
			rail.append(Vec2.new(p.x - _deck_dir.y * gap, p.y + _deck_dir.x * gap))
		out.append(rail)
	return out


## Höhenverlauf entlang einer Linie auf der Strecke, je Punkt
func heights_along(path: Path) -> Along:
	var out := Along.new()
	var s := center.project(path.points[0]).s
	var from := INF
	var to := 0.0
	for p: PathPoint in path.points:
		s = center.project(p, s).s
		var deck := on_bridge(s)
		if deck:
			from = minf(from, p.s)
			to = maxf(to, p.s)
		out.heights.append(height(p.x, p.y, deck))
	if bridge:
		out.bridge = Span.new(from, to)
	return out
