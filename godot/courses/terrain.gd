class_name Terrain
extends RefCounted

class Lane extends RefCounted:
	var width: float
	var height: float

	func _init(w: float, h: float) -> void:
		width = w
		height = h


class Bridge extends RefCounted:
	var from: Vec2
	var to: Vec2
	var width: float
	var arch: float


class Bump extends RefCounted:
	var at: Vec2
	var radius: float
	var height: float

	func _init(center: Vec2, r: float, h: float) -> void:
		at = center
		radius = r
		height = h


var lanes: Array[Lane] = []
var jumps: Array[Tabletop] = []
var bridge: Bridge
var banks: Array[Bank] = []
## Höhe abseits der Bahn an einem Vec2, bei exact auch auf der Fahrbahn.
var ground: Callable
var exact := false
var bumps: Array[Bump] = []
var boards: Array[Array] = []
var walls: Array[Array] = []
