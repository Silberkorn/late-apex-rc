## Rundkurs. Der erste Wegpunkt liegt auf der Startgeraden.
class_name Track
extends RefCounted

class Stand extends Vec2:
	var height: float

	func _init(px: float, py: float, h: float) -> void:
		super(px, py)
		height = h


var id: String
## Neue Streckenführung bekommt eigene Bestzeiten.
var layout := NAN
var width: float
var waypoints: Array[Waypoint] = []
var corner_ids: Array[String] = []
var stand: Stand
var surface: Surface
var outside: Surface
var cars: Array[String] = []
## Je Bande ein Linienzug aus Vec2.
var barriers: Array[Array] = []
## Teilmenge der Banden, die auch ein springendes Auto aufhalten (Hallenwände).
var high_barriers: Array[Array] = []
var terrain: Terrain


static func build_track_center(track: Track) -> Path:
	return Path.from_waypoints(track.waypoints, true)
