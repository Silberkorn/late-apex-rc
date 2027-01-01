## Werte für ein Auto, wie ein Modellspeicher im Sender
class_name Setup
extends RefCounted

var expo := 0.0
var epa := Epa.new()


func _init(e: float = 0.0, limits: Epa = Epa.new()) -> void:
	expo = e
	epa = limits
