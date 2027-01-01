## Fahrwerk und Umriss eines Autos auf vier einzeln gefederten Rädern. Maße in m.
class_name Sway
extends RefCounted

class Damping extends RefCounted:
	var bounce: float
	var roll: float


class Bar extends RefCounted:
	var behind: float
	var height: float


class Roof extends RefCounted:
	var front: float
	var rear: float
	var half: float
	var height: float


var spring: float
var damping := Damping.new()
var travel: float
var track: float
var tyre_width: float
var bite: float
var pitch_inertia: float
var roll_inertia: float
var wheel_reaction: float
var bar := Bar.new()
var roof := Roof.new()
