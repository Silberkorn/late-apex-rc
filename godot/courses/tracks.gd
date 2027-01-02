class_name Tracks
extends RefCounted

static var TRACKS: Dictionary[String, Track] = {
	"club": ClubTrack.CLUB_TRACK,
	"hall": CarpetHall.CARPET_HALL,
	"carpetOffroad": CarpetOffroad.CARPET_OFFROAD,
	"clay": ClayTrack.CLAY_TRACK,
	"arena": SportsHall.SPORTS_HALL,
	"hangar": Hangar.HANGAR,
}
static var TRACK_IDS: Array[String] = TRACKS.keys()


static func lap_key(track: String, car: String) -> String:
	var layout := TRACKS[track].layout
	var suffix := "" if is_nan(layout) or layout == 0.0 else "@%d" % int(layout)
	return track + suffix + "/" + car
