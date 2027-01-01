## Punkt in der Ebene mit voller Genauigkeit. Godots `Vector2` rechnet nur mit 32 Bit.
class_name Vec2
extends RefCounted

var x: float
var y: float


func _init(px: float = 0.0, py: float = 0.0) -> void:
	x = px
	y = py
