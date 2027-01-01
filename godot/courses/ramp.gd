## Aufgestellte Rampe in der Sporthalle, heading ist die Fahrtrichtung.
class_name Ramp
extends Tabletop

var heading: float
var width: float
var kind: String


func _init(center: Vec2, angle: float, w: float, rise: float, plateau: float, descent: float, h: float, material: String) -> void:
	super(center, rise, plateau, descent, h)
	heading = angle
	width = w
	kind = material
