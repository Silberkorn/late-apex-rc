## Gelände einer Strecke mit allem, was darauf fest steht.
class_name Landscape
extends RefCounted

static var _cache: Dictionary[Terrain, Landscape] = {}
## Läuft gerade im Hintergrund: Nummer der Aufgabe und das noch leere Ergebnis
static var _tasks: Dictionary[Terrain, int] = {}

var relief: Relief
var room: Room
## Bretter am Fahrbahnrand
var boards: Barriers
## Geländer; gelten nur, solange das Auto auf der Brücke ist
var rails: Barriers


## Das Höhenmodell hängt nicht vom Auto ab und wird je Strecke nur einmal berechnet.
static func landscape(terrain: Terrain, center: Path) -> Landscape:
	if _tasks.has(terrain):
		WorkerThreadPool.wait_for_task_completion(_tasks[terrain])
		_tasks.erase(terrain)
	if not _cache.has(terrain):
		var land := Landscape.new()
		land._build(terrain, center)
		_cache[terrain] = land
	return _cache[terrain]


## Rechnet das Gelände im Hintergrund vor, es dauert bis zu anderthalb Sekunden.
## Nur die Aufgabe schreibt in das neue Objekt, die Verzeichnisse fasst nur der Hauptfaden an.
static func prepare(course: Track) -> void:
	if not course.terrain or _cache.has(course.terrain):
		return
	var land := Landscape.new()
	_cache[course.terrain] = land
	_tasks[course.terrain] = WorkerThreadPool.add_task(func() -> void: land._build(course.terrain, Track.build_track_center(course)))


func _build(terrain: Terrain, center: Path) -> void:
	var widths := PackedFloat64Array()
	var half := PackedFloat64Array()
	var lanes := terrain.lanes
	for p: PathPoint in center.points:
		var w := lanes[MathUtil.round_js(p.s / center.length * lanes.size()) % lanes.size()].width
		widths.append(w)
		half.append(w / 2.0)
	relief = Relief.new(center, terrain, widths)
	room = Room.new(half, half.duplicate())
	boards = Barriers.new(terrain.boards + terrain.walls + relief.bank_boards())
	rails = Barriers.new(relief.rails())
