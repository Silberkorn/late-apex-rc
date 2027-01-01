## Abschnitt auf einer Bahn, in m ab Start.
class_name Span
extends RefCounted

var from: float
var to: float


func _init(start: float, end: float) -> void:
	from = start
	to = end
