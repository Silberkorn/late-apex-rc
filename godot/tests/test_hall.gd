extends "res://tests/strecken_pruefung.gd"


func test_laenge_der_clubstrecke() -> void:
	gleich(MathUtil.round_js(Track.build_track_center(ClubTrack.CLUB_TRACK).length), 126, "Länge im Menü")


func test_teppichstrecke() -> void:
	var track := CarpetHall.CARPET_HALL
	var center := Track.build_track_center(track)
	wahr(center.length > 75 and center.length < 95, "Passt in die Halle")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	strecke(track)
