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


## Auch schnell und weit oben klebt ein Buggy an der Steilwand.
func test_buggy_klebt_an_der_steilwand() -> void:
	var track := Hangar.HANGAR
	var relief := Landscape.landscape(track.terrain, Track.build_track_center(track)).relief
	var ground := func(x: float, y: float) -> float: return relief.height(x, y)
	var end := Hangar.END
	var radius := 1.5
	for id: String in ["buggyClassic", "buggy4wd"]:
		for up: float in [1.0, 1.4, 1.8]:
			# Links hinauf, im Bogen um das Schlauchende und rechts herunter
			var middle: float = Hangar.PIPE.from.y + up - radius
			var points: Array[Vec2] = [Vec2.new(end.x - radius, middle - 2.0)]
			for i: int in 41:
				points.append(Vec2.new(end.x - radius * cos(i * PI / 40.0), middle + radius * sin(i * PI / 40.0)))
			points.append(Vec2.new(end.x + radius, middle - 2.0))
			var path := Path.from_points(points, false, 0.05)
			var car := Car.new(CarSpec.CARS[id])
			car.reset(end.x - radius, middle - 2.0, PI / 2.0, 6.0, ground)
			var s := 0.0
			var beside := 0.0
			var flew := false
			for i: int in 960:
				if s >= path.length - 1.0:
					break
				var hit := path.project(Vec2.new(car.x, car.y), s)
				s = hit.s
				beside = maxf(beside, absf(hit.offset))
				var input := DriverInput.new(Autopilot.ideal_steer(car, path, s, 0.35 + car.speed() * 0.09), Autopilot.hold_speed(car, 6.0))
				car.update(1.0 / 240.0, input, track.surface, ground)
				flew = flew or car.airborne
			wahr(s >= path.length - 1.0, "%s kommt aus %.1f m wieder herunter" % [id, up])
			wahr(not flew, "%s hebt bei %.1f m nicht ab" % [id, up])
			wahr(beside < 0.3, "%s bleibt bei %.1f m auf der Linie, Abstand %.2f" % [id, up, beside])
