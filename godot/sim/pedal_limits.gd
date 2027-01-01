## Wie viel von Gas und Bremse der Fahrer höchstens abruft, 0..1.
class_name PedalLimits
extends RefCounted

var gas: float
var brake: float


func _init(g: float = 1.0, b: float = 1.0) -> void:
	gas = g
	brake = b
