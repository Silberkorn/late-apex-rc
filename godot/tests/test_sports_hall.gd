extends "res://tests/strecken_pruefung.gd"


func test_sporthalle() -> void:
	var track := SportsHall.SPORTS_HALL
	var center := Track.build_track_center(track)
	gleich(MathUtil.round_js(center.length), 146, "Länge im Menü")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	var line := strecke(track)
	for r: Ramp in SportsHall.RAMPS:
		var p := line.at(line.project(r.at).s)
		wahr(MathUtil.dist(p.x, p.y, r.at.x, r.at.y) < r.width / 2, "Linie führt über die Rampe")
		wahr(cos(p.heading - r.heading) > (0.5 if r.kind == "table" else 0.9), "Fahrtrichtung")
		wahr(SportsHall.hall_ground(r.at) > r.height * 0.85, "Höhe der Rampe")
	# Der Scheitel kommt erst mit den Rennkurven in C3.
	var kurve: PathCorner = center.corners()[track.corner_ids.find("steepWall")]
	gleich(kurve.dir, 1, "Links herum auf der Steilwand")
	var soll: Dictionary = daten("strecke-arena")
	var apex: float = soll.autos.buggy4wd.corners[track.corner_ids.find("steepWall")].sApex
	wahr(line.at(apex - 4).y > SportsHall.PIPE.divider, "Oben hin")
	wahr(line.at(apex + 4).y < SportsHall.PIPE.divider, "Unten zurück")
