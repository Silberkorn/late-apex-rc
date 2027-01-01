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


## Das gezeichnete Auto liegt auf schrägem Boden flach auf, egal wohin es fährt.
func test_auto_liegt_auf_schraegem_boden() -> void:
	# Boden steigt nach x um 0,6 und nach y um -0,4; im Bild zeigt z gegen y.
	var normal := Vector3(-0.6, 1.0, -0.4).normalized()
	for i: int in 12:
		var heading := i * TAU / 12.0
		var pitch := atan(0.6 * cos(heading) - 0.4 * sin(heading))
		var roll := atan((-0.6 * sin(heading) - 0.4 * cos(heading)) * cos(pitch))
		var up := CarModel.tilted(roll, heading, pitch) * Vector3.UP
		wahr(up.angle_to(normal) < 0.001, "Neigung bei Richtung %d, Abweichung %.3f" % [i, up.angle_to(normal)])


## An der gezeichneten Kante sind die Rampen noch so hoch wie in der Mitte, bis auf ein Kissen am Rand (1,8 cm).
func test_rampen_sind_bis_zum_rand_voll_hoch() -> void:
	var track := Hangar.HANGAR
	var relief := Landscape.landscape(track.terrain, Track.build_track_center(track)).relief
	for r: Hangar.Strip in Hangar.RAMPS:
		for step: Vec2 in r.profile.slice(1, -1):
			var middle := r.point(step.x)
			for side: float in [-1.0, 1.0]:
				var edge := r.point(step.x, side * (r.width / 2.0 - 0.005))
				nahe(relief.height(edge.x, edge.y), relief.height(middle.x, middle.y), 0.025, "%s am Rand" % r.kind)
