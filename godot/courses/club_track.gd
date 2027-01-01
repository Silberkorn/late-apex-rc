class_name ClubTrack
extends RefCounted

static var CLUB_TRACK := _build()


static func _build() -> Track:
	var track := Track.new()
	track.id = "club"
	track.width = 3.4
	track.waypoints = [
		Waypoint.new(21, 2),
		Waypoint.new(37, 2, 2.6),
		Waypoint.new(37, 7.4, 2.6),
		Waypoint.new(22, 7.4, 4),
		Waypoint.new(16.5, 14, 2.3),
		Waypoint.new(37, 14, 2.9),
		Waypoint.new(37, 20, 2.9),
		Waypoint.new(3, 20, 4.2),
		Waypoint.new(3, 12.5, 3),
		Waypoint.new(7.5, 8, 3),
		Waypoint.new(7.5, 2, 2.8),
	]
	track.corner_ids = ["hairpin", "kink", "infield", "top", "fastLeft", "chicaneLeft", "chicaneRight", "final"]
	track.stand = Track.Stand.new(20, -4.5, 3.4)
	track.cars = ["stock", "club", "monsterVan"]
	track.surface = Surface.ASPHALT
	track.outside = Surface.GRASS
	return track
