class_name PathPoint
extends Vec2

## Weg ab Start in Metern.
var s: float
## Fortlaufend gezählt, ohne Sprung bei ±PI.
var heading: float
## Krümmung in 1/m, positiv in Linkskurven.
var curvature: float


func _init(px: float, py: float, distance: float) -> void:
	super(px, py)
	s = distance
