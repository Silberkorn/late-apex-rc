## Belag, auf dem ein Reifen steht.
class_name Surface
extends RefCounted

static var ASPHALT := Surface.new(1.0, 0.0)
static var GRASS := Surface.new(0.5, 1.6)
## Rennteppich in der Halle: klebt deutlich mehr als Asphalt
static var CARPET := Surface.new(1.25, 0.02)
## Eingefahrener Rennteppich: Die Autos kleben, auch das Heck bricht nicht aus.
static var GLUE_CARPET := Surface.new(1.6, 0.02, 1.0, 1.3)
## Festgefahrener Lehm: Die Autos rutschen etwas, lassen sich dabei aber gut halten.
static var CLAY := Surface.new(1.0, 0.03, 0.62)
static var CLAY_GRASS := Surface.new(0.7, 1.0, 0.6)

## Faktor auf den Grip, 1 = Fahrbahn
var grip: float
## Zusätzlicher Rollwiderstand in N je m/s
var drag: float
## Wie direkt die Reifen ansprechen; auf losem Boden braucht es mehr Schräglauf
var bite: float
## Zusätzlicher Halt der Hinterachse, damit das Heck beim Gaswegnehmen nicht ausbricht
var rear: float


func _init(g: float, d: float, b: float = 1.0, r: float = 1.0) -> void:
	grip = g
	drag = d
	bite = b
	rear = r
