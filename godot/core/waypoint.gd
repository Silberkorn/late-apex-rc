## Eckpunkt eines Kurses, optional mit Radius in Metern.
class_name Waypoint
extends Vec2

var r: float


func _init(px: float, py: float, radius: float = NAN) -> void:
	super(px, py)
	r = radius
