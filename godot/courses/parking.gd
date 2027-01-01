## Parkplatz, Ursprung an den Füßen des Fahrers, y zeigt von ihm weg.
class_name Parking
extends RefCounted

const GATE_WIDTH := 1.7
const LOT_SPACE := {"min_x": -11.8, "max_x": 11.8, "min_y": -1.6, "max_y": 16.6}
const EXTRA_LESSONS := ["oval", "rundkurs", "bremsen"]
const BRAKE_LANE := {"y": 6.0, "start": -11.2, "longest_run_up": 13.0, "last_box": 9.6,
	"end": 11.8, "box_half": 0.6, "half_width": 0.55}

static var LESSONS: Array[Lesson] = [
	Lesson.new("rechts", [
		Waypoint.new(-4, 2), Waypoint.new(-4, 8, 2.2), Waypoint.new(5, 8),
	], [2.4], 1.7),
	Lesson.new("links", [
		Waypoint.new(4, 2), Waypoint.new(4, 8, 2.2), Waypoint.new(-5, 8),
	], [2.4], 1.7),
	Lesson.new("zickzack", [
		Waypoint.new(-5, 1.5), Waypoint.new(-5, 6, 1.9), Waypoint.new(2.5, 6, 1.9), Waypoint.new(2.5, 12.5),
	], [2, 8], 1.7),
	Lesson.new("kehre", [
		Waypoint.new(-2.4, 1.5), Waypoint.new(-2.4, 9.5, 2.3), Waypoint.new(2.4, 9.5, 2.3), Waypoint.new(2.4, 1.5),
	], [3.5], 1.7),
	_slalom(),
	Lesson.new("acht", [
		Waypoint.new(-4, 4.3), Waypoint.new(5, 10.5, 1.8), Waypoint.new(8, 7, 1.8),
		Waypoint.new(5, 3.5, 1.8), Waypoint.new(-5, 10.5, 1.8), Waypoint.new(-8, 7, 1.8),
		Waypoint.new(-5, 3.5, 1.8), Waypoint.new(3, 9),
	], [2]),
]
static var LOOPS: Dictionary[String, Loop] = {
	"oval": Loop.new([
		Waypoint.new(0, 4.2), Waypoint.new(6.8, 4.2, 2.8), Waypoint.new(6.8, 9.8, 2.8),
		Waypoint.new(-6.8, 9.8, 2.8), Waypoint.new(-6.8, 4.2, 2.8),
	], [0.95], 1.4),
	"rundkurs": Loop.new([
		Waypoint.new(0, 2.2), Waypoint.new(9.6, 2.2, 2.4), Waypoint.new(9.6, 7.6, 1.7),
		Waypoint.new(4, 7.6, 1.6), Waypoint.new(4, 13.8, 2.2), Waypoint.new(-9.4, 13.8, 2.6),
		Waypoint.new(-5.2, 7.6, 1.7), Waypoint.new(-9.6, 2.2, 1.6),
	], [1.05, -1.05], 1.5),
}
static var LOOP_IDS: Array[String] = LOOPS.keys()


static func _slalom() -> Lesson:
	var lesson := Lesson.new("slalom", [
		Waypoint.new(-9, 6), Waypoint.new(-7, 6, 2), Waypoint.new(-4.8, 7.5, 2.4),
		Waypoint.new(-1.6, 4.9, 2.4), Waypoint.new(1.6, 7.5, 2.4), Waypoint.new(4.8, 4.9, 2.4),
		Waypoint.new(7, 6.2, 2), Waypoint.new(9.5, 6.2),
	], [])
	lesson.cones = [Vec2.new(-4.8, 6.2), Vec2.new(-1.6, 6.2), Vec2.new(1.6, 6.2), Vec2.new(4.8, 6.2)]
	return lesson


static func loop_path(loop: Loop, dir: int = 1) -> Path:
	if dir == 1:
		return Path.from_waypoints(loop.waypoints, true)
	var reverse: Array[Waypoint] = loop.waypoints.slice(1)
	reverse.reverse()
	reverse.push_front(loop.waypoints[0])
	return Path.from_waypoints(reverse, true)


static func loop_cones(loop: Loop) -> Array[Vec2]:
	var path := loop_path(loop)
	var cones: Array[Vec2] = []
	for row: float in loop.rows:
		var in_row: Array[Vec2] = []
		var count := MathUtil.round_js(path.length / 0.1)
		for i: int in count:
			var p := path.offset_point(i * path.length / count, row)
			# In engen Kurven drängen sich die inneren Punkte. Keine Pylone darf in die Fahrbahn ragen.
			if absf(path.project(p).offset) < absf(row) - 0.08:
				continue
			var fits := true
			for q: Vec2 in in_row:
				if MathUtil.dist(p.x, p.y, q.x, q.y) < loop.spacing:
					fits = false
					break
			if fits:
				in_row.append(p)
		cones.append_array(in_row)
	return cones


static func build_lesson(lesson: Lesson) -> BuiltLesson:
	var path := Path.from_waypoints(lesson.waypoints, false)
	var cones: Array[Vec2] = lesson.cones.duplicate()
	for s: float in lesson.gates:
		cones.append(path.offset_point(s, GATE_WIDTH / 2))
		cones.append(path.offset_point(s, -GATE_WIDTH / 2))
	var end := path.length - 0.3
	var finish: Array[Vec2] = [path.offset_point(end, GATE_WIDTH / 2), path.offset_point(end, -GATE_WIDTH / 2)]
	cones.append_array(finish)
	# Die Pylone am Innenrand zeigt, worum es herumgeht.
	if not lesson.has_cones():
		for c: PathCorner in path.corners():
			var turn := absf(c.exit_heading - c.entry_heading)
			var mid := path.at((c.s_entry + c.s_exit) / 2)
			var radius := (c.s_exit - c.s_entry) / turn
			var inset := minf(1.1, radius * 0.6)
			cones.append(path.offset_point(mid.s, c.dir * inset))
	var built := BuiltLesson.new()
	built.lesson = lesson
	built.path = path
	built.cones = cones
	built.finish = finish
	return built
