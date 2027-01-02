## Feste Banden, Schläuche und Wände, an denen das Auto hängen bleibt oder abprallt.
class_name Barriers
extends RefCounted

## Halbe Dicke der Banden
const THICKNESS := 0.03
## Das Auto besteht für Stöße aus drei Kreisen: Bug, Mitte, Heck.
const HALF_WIDTH := 0.095
const CIRCLES: Array[float] = [0.115, 0.0, -0.115]
const REACH := HALF_WIDTH + THICKNESS
## Schaumstoff und Schlauch schlucken fast alles, das Auto prallt kaum ab.
const BOUNCE := 0.15
const RUB := 0.25
## Ab dieser Höhe über dem Boden stößt das Auto nicht mehr an, m
const HOP := 0.1
const CELL := 1.0
## So oft wird beim Fahren auf Banden geprüft (s), damit kein Auto hindurchspringt.
const CHECK_EVERY := 0.004

# Je Abschnitt Anfang und Richtung
var _ax := PackedFloat64Array()
var _ay := PackedFloat64Array()
var _ex := PackedFloat64Array()
var _ey := PackedFloat64Array()
var _cells: Dictionary[Vector2i, PackedInt32Array] = {}
var _high: Barriers


## Linienzüge aus `Vec2`; `high` hält auch springende Autos auf.
func _init(lines: Array[Array], high: Array[Array] = []) -> void:
	if high:
		_high = Barriers.new(high)
	for line: Array in lines:
		for i: int in range(1, line.size()):
			var a: Vec2 = line[i - 1]
			var b: Vec2 = line[i]
			var index := _ax.size()
			_ax.append(a.x)
			_ay.append(a.y)
			_ex.append(b.x - a.x)
			_ey.append(b.y - a.y)
			for cx: int in range(floori((minf(a.x, b.x) - REACH) / CELL), floori((maxf(a.x, b.x) + REACH) / CELL) + 1):
				for cy: int in range(floori((minf(a.y, b.y) - REACH) / CELL), floori((maxf(a.y, b.y) + REACH) / CELL) + 1):
					var key := Vector2i(cx, cy)
					if not _cells.has(key):
						_cells[key] = PackedInt32Array()
					_cells[key].append(index)


## Freier Weg von `p` in Richtung `angle`, höchstens `most`
func clearance(p: Vec2, angle: float, most: float) -> float:
	return most * _first_hit(p.x, p.y, cos(angle) * most, sin(angle) * most)


## Steht nichts zwischen zwei Punkten?
func open(p: Vec2, q: Vec2) -> bool:
	return _first_hit(p.x, p.y, q.x - p.x, q.y - p.y) == 1.0


## Anteil der Strecke ab p in Richtung d bis zum ersten Hindernis, 1 = frei
func _first_hit(px: float, py: float, dx: float, dy: float) -> float:
	var best := 1.0
	for i: int in _ax.size():
		var ex := _ex[i]
		var ey := _ey[i]
		var den := dx * ey - dy * ex
		if absf(den) < 1e-9:
			continue
		var wx := _ax[i] - px
		var wy := _ay[i] - py
		var t := (wx * ey - wy * ex) / den
		if t < 0.0 or t >= best:
			continue
		var u := (wx * dy - wy * dx) / den
		if u >= 0.0 and u <= 1.0:
			best = t
	return best


## Fährt ein Stück zwischen den Banden. Rückgabe: stärkster Aufprall in m/s
func drive(car: Car, dt: float, input: DriverInput, surface: Surface, ground: Callable = Callable()) -> float:
	var impact := 0.0
	var steps := ceili(dt / CHECK_EVERY)
	for i: int in steps:
		car.update(dt / steps, input, surface, ground)
		# Wer hoch genug springt, fliegt über Bretter hinweg.
		var solid := self if car.z - car.ground_z < HOP else _high
		if not solid:
			continue
		var vx := car.vx
		var vy := car.vy
		var hit := solid.collide(car)
		if hit > 0.0 and ground.is_valid():
			car.keep_to_ground(vx, vy, ground)
		impact = maxf(impact, hit)
	return impact


## Schiebt das Auto aus den Banden. Rückgabe: Aufprall quer zur Bande in m/s, 0 = keine Berührung.
func collide(car: Car) -> float:
	var impact := 0.0
	# An einer Steilwand ragt das Auto von oben gesehen kaum noch nach vorn oder zur Seite.
	var ahead := cos(car.pitch)
	var wide := cos(car.roll)
	for middle: float in CIRCLES:
		var along := middle * ahead
		var c := cos(car.heading)
		var s := sin(car.heading)
		var px := car.x + c * along
		var py := car.y + s * along
		var key := Vector2i(floori(px / CELL), floori(py / CELL))
		if not _cells.has(key):
			continue
		for i: int in _cells[key]:
			var ex := _ex[i]
			var ey := _ey[i]
			var long := ex * ex + ey * ey
			var wx := px - _ax[i]
			var wy := py - _ay[i]
			var t := clampf((wx * ex + wy * ey) / (long if long else 1.0), 0.0, 1.0)
			var away_x := wx - ex * t
			var away_y := wy - ey * t
			var distance := sqrt(away_x * away_x + away_y * away_y)
			if distance >= REACH or distance < 1e-6:
				continue
			var nx := away_x / distance
			var ny := away_y / distance
			var front := (nx * c + ny * s) * ahead
			var side := (ny * c - nx * s) * wide
			var push := THICKNESS + HALF_WIDTH * sqrt(front * front + side * side) - distance
			if push <= 0:
				continue
			car.x += nx * push
			car.y += ny * push
			px += nx * push
			py += ny * push
			impact = maxf(impact, _bounce(car, nx, ny, along))
	return impact


## Stoß an einem Punkt der Mittelachse: bremst quer zur Bande und dreht das Auto.
func _bounce(car: Car, normal_x: float, normal_y: float, along: float) -> float:
	var mass := car.spec.mass
	var yaw_inertia := car.spec.yaw_inertia
	var c := cos(car.heading)
	var s := sin(car.heading)
	# Normale und Bewegung des Berührpunkts im System des Autos (längs, quer)
	var nx := normal_x * c + normal_y * s
	var ny := -normal_x * s + normal_y * c
	var ux := car.vx
	var uy := car.vy + car.yaw_rate * along
	var into := -(ux * nx + uy * ny)
	if into <= 0.0:
		return 0.0
	var arm := along * ny
	var impulse := (1.0 + BOUNCE) * into / (1.0 / mass + arm * arm / yaw_inertia)
	var tx := -ny
	var ty := nx
	var slip := ux * tx + uy * ty
	var rub := -signf(slip) * minf(RUB * impulse, absf(slip) * mass)
	car.vx += (nx * impulse + tx * rub) / mass
	car.vy += (ny * impulse + ty * rub) / mass
	car.yaw_rate += arm * impulse / yaw_inertia
	return into
