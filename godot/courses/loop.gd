## Rundkurs ohne Ende. Der erste Punkt liegt auf der Geraden vor dem Fahrer.
class_name Loop
extends RefCounted

var waypoints: Array[Waypoint]
## Abstand der Pylonenreihen vom Weg, positiv nach innen.
var rows: PackedFloat64Array
var spacing: float


func _init(points: Array[Waypoint], offsets: PackedFloat64Array, gap: float) -> void:
	waypoints = points
	rows = offsets
	spacing = gap
