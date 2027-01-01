## Zeichnungen für Menüs und Anzeige, alle aus den Streckendaten
class_name Graphics
extends RefCounted

const STAR_SHAPE: Array[Vector2] = [Vector2(12, 1.8), Vector2(15.1, 8.4), Vector2(22.3, 9.3), Vector2(17, 14.3), Vector2(18.4, 21.4), Vector2(12, 17.9), Vector2(5.6, 21.4), Vector2(7, 14.3), Vector2(1.7, 9.3), Vector2(8.9, 8.4)]


static func _points(path: Path) -> PackedVector2Array:
	var out := PackedVector2Array()
	for i: int in path.points.size():
		if i % 2 == 0 or i == path.points.size() - 1:
			out.append(Vector2(path.points[i].x, -path.points[i].y))
	if path.closed:
		out.append_array([out[0], out[1]])
	return out


static func _box(path: Path, margin: float, square: bool = false) -> Rect2:
	var r := Rect2(Vector2(path.points[0].x, -path.points[0].y), Vector2.ZERO)
	for p: PathPoint in path.points:
		r = r.expand(Vector2(p.x, -p.y))
	if square:
		var side := maxf(r.size.x, r.size.y)
		r = Rect2(r.get_center() - Vector2(side, side) / 2.0, Vector2(side, side))
	return r.grow(margin)


## Weg einer Übung als aufgemalter Fahrbahnpfeil
static func lesson_arrow(path: Path) -> Drawing:
	var points := _points(path)
	# Rundkurse enden mit dem Pfeil dort, wo sie anfangen.
	var end := path.points[0] if path.closed else path.points[-1]
	return Drawing.new(_box(path, 1.6, true), func(d: Drawing) -> void:
		d.stroke(points, d.ink(), 0.75)
		d.place(Vector2(end.x, -end.y), -end.heading)
		d.draw_colored_polygon([Vector2(1.5, 0), Vector2(-0.3, 1.1), Vector2(-0.3, -1.1)], d.ink()))


## Bremsübung: Pfeil geradeaus bis in die Box
static func brake_arrow() -> Drawing:
	return Drawing.new(Rect2(0, 0, 20, 20), func(d: Drawing) -> void:
		d.draw_line(Vector2(10, 19.5), Vector2(10, 6.5), d.ink(), 0.9)
		d.draw_colored_polygon([Vector2(10, 4.2), Vector2(11.4, 6.8), Vector2(8.6, 6.8)], d.ink())
		d.draw_rect(Rect2(6, 1.5, 8, 7), d.ink(), false, 0.6)
		d.draw_line(Vector2(5.5, 13.5), Vector2(14.5, 13.5), Look.IS_LIGHT, 1.1))


static func _road(d: Drawing, center: PackedVector2Array, track: Track, color: Color) -> void:
	d.stroke(center, color, 1.9 if track.barriers else track.width)
	for barrier: Array in track.barriers:
		var line := PackedVector2Array()
		for p: Vec2 in barrier:
			line.append(Vector2(p.x, -p.y))
		d.stroke(line, Look.BRAKE, 0.2)


## Kleiner Plan ohne Kurvennummern für die Auswahl
static func track_sketch(track: Track) -> Drawing:
	var center := Track.build_track_center(track)
	var points := _points(center)
	var start := center.points[0]
	return Drawing.new(_box(center, 2.5), func(d: Drawing) -> void:
		_road(d, points, track, Color.WHITE if d.lit else Look.ROAD)
		d.place(Vector2(start.x, -start.y), -start.heading)
		d.draw_line(Vector2(0, -1), Vector2(0, 1), Look.INK if d.lit else Color.WHITE, 0.6))


## `marked`: Kurve, um die es gerade geht, änderbar über das Feld `marked` als Meta
static func track_map(circuit: Circuit, marked: int = -1) -> Drawing:
	var center := _points(circuit.center)
	var line := _points(circuit.line)
	var spots := PackedVector2Array()
	for c: RaceCorner in circuit.corners:
		var p := circuit.line.at(c.s_entry + circuit.line.wrap_s(c.s_exit - c.s_entry) / 2.0)
		spots.append(Vector2(p.x, -p.y))
	var map := Drawing.new(_box(circuit.center, 3.0), func(d: Drawing) -> void:
		_road(d, center, circuit.track, Look.ROAD)
		d.stroke(line, Look.GOAL_LIGHT, 0.24)
		for i: int in spots.size():
			var on: bool = i == d.get_meta("marked")
			d.disc(spots[i], 1.8 if on else 1.35, Look.INK)
			d.disc(spots[i], 1.68 if on else 1.24, Look.IS_LIGHT if on else Color.WHITE)
			# Schrift gibt es nur in ganzen Größen, deshalb groß gezeichnet und verkleinert
			var k := minf(d.size.x / d.bounds.size.x, d.size.y / d.bounds.size.y)
			var at := (d.size - d.bounds.size * k) / 2.0 + (spots[i] - d.bounds.position) * k
			d.draw_set_transform(at, 0.0, Vector2.ONE * k * 0.1)
			d.draw_string(Look.SIGN, Vector2(-20, 6.6), str(i + 1), HORIZONTAL_ALIGNMENT_CENTER, 40, 19, Look.INK)
			d.place(Vector2.ZERO))
	map.set_meta("marked", marked)
	return map


static func stars(count: int, width: float = 22.4, dark: bool = false) -> HBoxContainer:
	var r := Look.row(2.4, [])
	for i: int in 3:
		var on := i < count
		r.add_child(Drawing.new(Rect2(0, 0, 24, 24), func(d: Drawing) -> void:
			if on:
				d.draw_colored_polygon(STAR_SHAPE, Look.STAR)
			d.stroke(STAR_SHAPE + [STAR_SHAPE[0]] as Array[Vector2], Color("a86f00") if on else Look.PALE if d.lit or dark else Look.EDGE, 1.6), Vector2(width, width)))
	return r


## Blaues Gebotsschild wie im Straßenverkehr; auch ohne Lesen verständlich.
static func direction_sign(direction: String) -> Drawing:
	var turn: float = {"left": -PI / 2.0, "right": PI / 2.0, "straight": 0.0}[direction]
	var side := 112.0
	return Drawing.new(Rect2(-50, -50, 100, 100), func(d: Drawing) -> void:
		d.disc(Vector2.ZERO, 48, Color.WHITE)
		d.disc(Vector2.ZERO, 44, Look.GOAL if direction == "straight" else Color("0d56b3"))
		d.place(Vector2.ZERO, turn)
		d.draw_colored_polygon([Vector2(0, -31), Vector2(22, -7), Vector2(8.5, -7), Vector2(8.5, 30), Vector2(-8.5, 30), Vector2(-8.5, -7), Vector2(-22, -7)], Color.WHITE), Vector2(side, side))


static func chevron() -> Drawing:
	return Drawing.new(Rect2(0, 0, 12, 20), func(d: Drawing) -> void:
		d.stroke([Vector2(2, 3), Vector2(9, 10), Vector2(2, 17)], Color.TRANSPARENT if d.lit else Look.INK, 3), Vector2(12, 20))


static func globe() -> Drawing:
	return Drawing.new(Rect2(-12, -12, 24, 24), func(d: Drawing) -> void:
		var rim := PackedVector2Array()
		for i: int in 41:
			rim.append(Vector2.RIGHT.rotated(i * TAU / 40.0) * 10.0)
		d.stroke(rim, d.ink(), 2)
		d.draw_line(Vector2(-10, 0), Vector2(10, 0), d.ink(), 2)
		var side := PackedVector2Array()
		for i: int in 33:
			side.append(Vector2(sin(i * TAU / 32.0) * 5.0, cos(i * TAU / 32.0) * 10.0))
		d.stroke(side, d.ink(), 2), Vector2(21, 21))


## Kennlinie der Lenkung: Lenkrad nach rechts, Einschlag nach oben; der Punkt folgt dem Lenkrad.
static func expo_graph(setup: Setup) -> Drawing:
	var g := Drawing.new(Rect2(-118, -118, 236, 250), func(d: Drawing) -> void:
		d.draw_rect(Rect2(-100, -100, 200, 200), Color.WHITE)
		d.draw_rect(Rect2(-100, -100, 200, 200), Look.HAIR, false, 1)
		d.draw_line(Vector2(-100, 0), Vector2(100, 0), Look.HAIR, 1)
		d.draw_line(Vector2(0, -100), Vector2(0, 100), Look.HAIR, 1)
		d.draw_dashed_line(Vector2(-100, 100), Vector2(100, -100), Look.EDGE, 1, 5)
		var curve := PackedVector2Array()
		for i: int in 41:
			var x := i / 20.0 - 1.0
			curve.append(Vector2(x * 100.0, -setup.epa.apply_steering(x, setup.expo) * 100.0))
		d.stroke(curve, Look.GOAL, 4)
		var wheel: float = d.get_meta("wheel")
		d.disc(Vector2(wheel * 100.0, -setup.epa.apply_steering(wheel, setup.expo) * 100.0), 5, Look.IS)
		var t: Dictionary = I18n.t.expo
		d.draw_string(Look.SIGN_600, Vector2(-100, 116), t.wheelLeft, HORIZONTAL_ALIGNMENT_LEFT, 100, 11, Look.INK_2)
		d.draw_string(Look.SIGN_600, Vector2(0, 116), t.wheelRight, HORIZONTAL_ALIGNMENT_RIGHT, 100, 11, Look.INK_2)
		d.draw_string(Look.SIGN_600, Vector2(-94, -86), t.tyresRight, HORIZONTAL_ALIGNMENT_LEFT, 100, 11, Look.INK_2)
		d.draw_string(Look.SIGN_600, Vector2(-6, 92), t.tyresLeft, HORIZONTAL_ALIGNMENT_RIGHT, 100, 11, Look.INK_2))
	g.set_meta("wheel", 0.0)
	return g
