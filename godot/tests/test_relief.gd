extends Pruefung


func _gelaende(id: String) -> void:
	var track := Tracks.TRACKS[id]
	var soll: Dictionary = daten("gelaende-" + id)
	var strecke: Dictionary = daten("strecke-" + id)
	var center := Track.build_track_center(track)
	var beginn := Time.get_ticks_usec()
	var land := Landscape.landscape(track.terrain, center)
	print("       %s %.0f ms" % [id, (Time.get_ticks_usec() - beginn) / 1000.0])
	var relief := land.relief
	gleich([relief.nx, relief.ny], [int(soll.nx), int(soll.ny)], "Raster")
	nahe(relief.min_x, soll.minX, 1e-6, "minX")
	nahe(relief.min_y, soll.minY, 1e-6, "minY")
	aehnlich({"from": relief.bridge.from, "to": relief.bridge.to} if relief.bridge else null, soll.bridge, 1e-6, "Brücke")
	var ist: Array[Array] = [[], [], [], []]
	var erwartet: Array[Array] = [[], [], [], []]
	for p: Array in soll.proben:
		var at := Vec2.new(p[0], p[1])
		ist[0].append(relief.height(at.x, at.y))
		ist[1].append(relief.height(at.x, at.y, true))
		ist[2].append(relief.edge_at(at))
		ist[3].append(float(relief.on_bank(at)))
		for i: int in 4:
			erwartet[i].append(p[2 + i])
	for i: int in 4:
		reihe(ist[i], erwartet[i], 1e-5, ["Höhe", "Höhe auf der Brücke", "Abstand zum Rand", "Steilwand"][i])
	reihe(Array(center.points).map(func(p: PathPoint) -> float: return relief.lane_height(p.s)), soll.laneHeight, 1e-5, "Fahrbahnmitte")
	for paar: Array in [[relief.rails(), soll.rails, "Geländer"], [relief.bank_boards(), soll.bankBoards, "Bretter der Steilwand"]]:
		aehnlich(paar[0].map(func(l: Array) -> Array: return l.map(func(p: Vec2) -> Array: return [p.x, p.y])), paar[1], 1e-6, paar[2])

	# Ideallinie aus den Daten: Ihre Berechnung prüfen schon die Streckentests.
	var line := Path.new()
	line.closed = true
	line.length = strecke.line.length
	for q: Array in strecke.line.points:
		var p := PathPoint.new(q[0], q[1], q[2])
		p.heading = q[3]
		p.curvature = q[4]
		line.points.append(p)
	var abstand := []
	for i: int in range(0, line.points.size(), 25):
		abstand.append(land.boards.clearance(line.points[i], line.points[i].heading + PI / 2, 5))
	reihe(abstand, soll.boardsClearance, 1e-5, "Abstand zu Brettern")
	var hills := relief.heights_along(line)
	aehnlich({"from": hills.bridge.from, "to": hills.bridge.to} if hills.bridge else null, strecke.bridge, 1e-5, "Brücke auf der Ideallinie")
	var wall: Array[bool] = []
	for p: PathPoint in line.points:
		wall.append(relief.on_bank(p))
	for car: String in track.cars:
		var spec := CarSpec.new(CarSpec.CARS[car])
		spec.grip *= track.surface.grip
		var profile := RacingLine.compute_speed_profile(line, spec, PedalLimits.new(), hills.heights, wall)
		nahe(profile.lap_time, strecke.autos[car].lapTime, 1e-4, car + " Rundenzeit")
		reihe(profile.target, strecke.autos[car].target, 1e-4, car + " Solltempo")


func test_lehmstrecke() -> void:
	_gelaende("clay")


func test_sporthalle() -> void:
	_gelaende("arena")


func test_hangar() -> void:
	_gelaende("hangar")


func test_teppich_offroad() -> void:
	_gelaende("carpetOffroad")
