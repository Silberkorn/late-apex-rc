## Gelände einer Strecke mit allem, was darauf fest steht.
class_name Landscape
extends RefCounted

static var _cache: Dictionary[Terrain, Landscape] = {}

var relief: Relief
var room: Room
## Bretter am Fahrbahnrand
var boards: Barriers
## Geländer; gelten nur, solange das Auto auf der Brücke ist
var rails: Barriers


## Das Höhenmodell hängt nicht vom Auto ab und wird je Strecke nur einmal berechnet.
static func landscape(terrain: Terrain, center: Path) -> Landscape:
	if _cache.has(terrain):
		return _cache[terrain]
	var widths := PackedFloat64Array()
	var half := PackedFloat64Array()
	var lanes := terrain.lanes
	for p: PathPoint in center.points:
		var w := lanes[MathUtil.round_js(p.s / center.length * lanes.size()) % lanes.size()].width
		widths.append(w)
		half.append(w / 2.0)
	var land := Landscape.new()
	land.relief = Relief.new(center, terrain, widths)
	land.room = Room.new(half, half.duplicate())
	land.boards = Barriers.new(terrain.boards + terrain.walls + land.relief.bank_boards())
	land.rails = Barriers.new(land.relief.rails())
	_cache[terrain] = land
	return land
