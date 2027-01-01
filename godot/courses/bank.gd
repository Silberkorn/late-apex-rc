## Steilwand, die in Fahrtrichtung von from nach to rechts ansteigt.
class_name Bank
extends RefCounted

class Divider extends RefCounted:
	var from: Vec2
	var up: float


var from: Vec2
var to: Vec2
var base: float
var depth: float
var height: float
var divider := Divider.new()
