## Punkt der gefahrenen Spur
class_name TracePoint
extends Vec2

## Hier hätte schon zurückgelenkt werden müssen.
var overdue: bool


func _init(px: float, py: float, late: bool) -> void:
	super(px, py)
	overdue = late
