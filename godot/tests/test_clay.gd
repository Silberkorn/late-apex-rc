extends "res://tests/strecken_pruefung.gd"


func test_lehmstrecke() -> void:
	var track := ClayTrack.CLAY_TRACK
	var center := Track.build_track_center(track)
	gleich(MathUtil.round_js(center.length), 104, "Länge im Menü")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	strecke(track)
