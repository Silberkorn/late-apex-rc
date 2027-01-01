## Platz neben der Streckenmitte in m, je Punkt der Mittellinie.
class_name Room
extends RefCounted

var left: PackedFloat64Array
var right: PackedFloat64Array


func _init(l: PackedFloat64Array = [], r: PackedFloat64Array = []) -> void:
	left = l
	right = r
