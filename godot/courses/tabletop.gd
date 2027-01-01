## Tischsprung, alle Maße in m.
class_name Tabletop
extends RefCounted

var at: Vec2
var up: float
var flat: float
var down: float
var height: float


func _init(center: Vec2, rise: float, plateau: float, descent: float, h: float) -> void:
	at = center
	up = rise
	flat = plateau
	down = descent
	height = h
