## Pylonenübung, Torpositionen in Metern ab Start.
class_name Lesson
extends RefCounted

var id: String
var waypoints: Array[Waypoint]
var gates: PackedFloat64Array
var cones: Array[Vec2] = []:
	set(value):
		cones = value
		_cones_set = true
var auto_speed: float
var _cones_set := false


func _init(key: String, points: Array[Waypoint], gate_positions: PackedFloat64Array, speed: float = NAN) -> void:
	id = key
	waypoints = points
	gates = gate_positions
	auto_speed = speed


## Auch eine ausdrücklich leere Liste unterdrückt die automatischen Innenpylonen.
func has_cones() -> bool:
	return _cones_set or not cones.is_empty()
