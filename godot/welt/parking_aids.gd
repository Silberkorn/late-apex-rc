## Was auf dem Parkplatz zur Übung gehört: Pylonen, Bodenmarkierung, Ziel und Fahrspur
class_name ParkingAids
extends Node3D

## Weg, auf dem zurückgelenkt wird (bei Übungstempo)
const UNWIND_BEFORE := 0.75
const UNWIND_AFTER := 0.35
const STRAIGHT := Color("8fb8e8")
const HOLD := Color("f6c21c")
const UNWIND := Color("35c46a")

var _cones: Array[Cone]
var _models: Array[ModelScene] = []
var _loops: Dictionary[int, Node3D] = {}


func _init(cones: Array[Cone], course: BuiltLesson = null, help: String = "none") -> void:
	_cones = cones
	for c: Cone in cones:
		var m := ModelScene.new("pylone")
		add_child(m)
		_models.append(m)
	if course:
		add_child(_guide_line(course.path, help))
		_finish(course.path.at(course.path.length - 0.3).heading, course.finish[0], course.finish[1])
	update(Vector3.ZERO, Vector3.ZERO)


func update(_eye: Vector3, _car: Vector3) -> void:
	for i: int in _cones.size():
		var c := _cones[i]
		_models[i].position = Vector3(c.x, c.tilt * 0.08, -c.y)
		_models[i].basis = Basis(Vector3(-sin(c.fall_direction), 0, -cos(c.fall_direction)), c.tilt * 1.35)


static func _flat(height: float) -> Callable:
	return func(_p: Vec2, _s: float) -> float: return height


func _guide_line(path: Path, help: String) -> Node3D:
	var root := Node3D.new()
	var corners := path.corners()
	var color := func(s: float) -> Color:
		for c: PathCorner in corners:
			if s >= c.s_exit - UNWIND_BEFORE and s <= c.s_exit + UNWIND_AFTER:
				return UNWIND
			if s >= c.s_entry - 0.2 and s < c.s_exit - UNWIND_BEFORE:
				return HOLD
		return STRAIGHT
	if help == "full":
		root.add_child(Ribbon.along(path, 0.26, -0.26, Ribbon.paint(Color.WHITE, 0.6), _flat(0.008), color))
	if help == "some":
		root.add_child(Ribbon.along(path, 0.05, -0.05, Ribbon.paint(Color.WHITE, 0.45), _flat(0.008)))
	if help != "none":
		for c: PathCorner in corners:
			var from := c.s_exit - UNWIND_BEFORE
			root.add_child(Ribbon.along(path, 0.6, -0.6, Ribbon.paint(UNWIND, 0.95), _flat(0.01), Callable(), from, from + 0.12))
	return root


func _finish(heading: float, a: Vec2, b: Vec2) -> void:
	var cells := 10
	for i: int in cells:
		for row: int in 2:
			var t := (i + 0.5) / cells
			var shift := (row - 0.5) * 0.17
			var p := Vec2.new(a.x + (b.x - a.x) * t + cos(heading) * shift, a.y + (b.y - a.y) * t + sin(heading) * shift)
			add_child(Ribbon.slab(0.17, Parking.GATE_WIDTH / cells, p, 0.012, Ribbon.road_paint(Color("16181b") if (i + row) % 2 else Color.WHITE), heading))


## Rundkurs: Farbband je Fahrtrichtung, sichtbar ist nur das passende.
func add_loop(paths: Dictionary[int, Path], help: String) -> void:
	for dir: int in paths:
		_loops[dir] = _guide_line(paths[dir], help)
		add_child(_loops[dir])
	show_direction(1)


func show_direction(dir: int) -> void:
	for d: int in _loops:
		_loops[d].visible = d == dir


## Bremsbahn: Box zum Anhalten, mit Hilfe auch die Linie, ab der gebremst wird.
func add_brake_lane(plan: BrakePlan, help: String) -> void:
	var lane := Parking.BRAKE_LANE
	var half: float = lane.box_half
	var wide: float = lane.half_width
	var white := Ribbon.road_paint(Color.WHITE)
	var mark := func(x: float, width: float, depth: float, material: Material, dy: float = 0.0) -> void:
		add_child(Ribbon.slab(width, depth, Vec2.new(x, lane.y + dy), 0.01, material))
	mark.call(plan.box, 2.0 * half, 2.0 * wide, Ribbon.paint(UNWIND, 0.55))
	for side: int in [-1, 1]:
		mark.call(plan.box + side * half, 0.1, 2.0 * wide, white)
		mark.call(plan.box, 2.0 * half, 0.1, white, side * wide)
		mark.call((lane.start + plan.box) / 2.0, plan.box - lane.start, 0.06, white, side * (wide + 0.25))
	if help != "none":
		mark.call(plan.line, 0.22, 2.0 * wide + 0.5, Ribbon.paint(Aids.BRAKE, 0.95))


## Fahrspur, am Ende der Übung sichtbar. Orange = zu lange eingelenkt gehalten.
func show_trace(points: Array[TracePoint]) -> void:
	if points.size() < 2:
		return
	var vertices := PackedVector3Array()
	var colors := PackedColorArray()
	var index := PackedInt32Array()
	for i: int in points.size():
		var p := points[i]
		var a := points[maxi(0, i - 1)]
		var b := points[mini(points.size() - 1, i + 1)]
		var h := atan2(b.y - a.y, b.x - a.x)
		var half := 0.09 if p.overdue else 0.045
		for side: int in [1, -1]:
			vertices.append(Vector3(p.x - sin(h) * half * side, 0.016, -(p.y + cos(h) * half * side)))
			colors.append(Look.IS_LIGHT if p.overdue else Color.WHITE)
		if i < points.size() - 1:
			index.append_array([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3])
	add_child(Ribbon.mesh(vertices, index, Ribbon.paint(Color.WHITE), colors))
