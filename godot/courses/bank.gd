## Gerade Steilwand. Ihr Fuß verläuft von from nach to, sie steigt rechts davon an.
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
## Viertelrohr statt der unten ausgerundeten Platte
var quarter_pipe := false
var divider := Divider.new()
