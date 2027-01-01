extends "res://tests/strecken_pruefung.gd"


func test_clubstrecke_und_ideallinie() -> void:
	var track := ClubTrack.CLUB_TRACK
	var start := Time.get_ticks_usec()
	var center := Track.build_track_center(track)
	var zeit_mitte := Time.get_ticks_usec() - start
	wahr(center.closed, "Rundkurs")
	wahr(center.length > 100 and center.length < 170, "Länge der Clubstrecke")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	var line := pruefe_strecke(track, center, zeit_mitte)
	for p: PathPoint in line.points:
		wahr(absf(center.project(p).offset) < track.width / 2 - 0.2, "Ideallinie bleibt auf der Fahrbahn")
