extends "res://tests/strecken_pruefung.gd"


func test_hangar() -> void:
	var track := Hangar.HANGAR
	var center := Track.build_track_center(track)
	gleich(MathUtil.round_js(center.length), 141, "Länge im Menü")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	var line := strecke(track)
	for r: Hangar.Strip in Hangar.RAMPS:
		for step: Vec2 in r.profile.slice(1, -1):
			var p := line.at(line.project(r.point(step.x)).s)
			wahr(cos(p.heading - r.heading) > 0.9, "Fahrtrichtung " + r.kind)
			nahe(Hangar.hangar_ground(p), step.y, 0.02, "Höhe " + r.kind)
	gleich(Hangar.PLATES.size(), 3, "Drei Platten")
	for r: Hangar.Strip in Hangar.PLATES:
		wahr(Hangar.hangar_ground(line.at(line.project(r.point(0.8)).s)) > 0.008, "Ringkehre führt über die Platte")
	var kurve: PathCorner = center.corners()[track.corner_ids.find("steepWall")]
	gleich(kurve.dir, -1, "Im Uhrzeigersinn auf der Steilwand")
	# Der Scheitel kommt erst mit den Rennkurven in C3.
	var soll: Dictionary = daten("strecke-hangar")
	var apex: float = soll.autos.buggy4wd.corners[track.corner_ids.find("steepWall")].sApex
	wahr(line.at(apex).y > Hangar.END.y + 0.25, "Um das Schlauchende herum")
	wahr(line.at(apex - 2).x < Hangar.END.x, "Links hinauf")
	wahr(line.at(apex + 2).x > Hangar.END.x, "Rechts hinunter")
