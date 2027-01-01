## Streckenposten aus tests/marshal.test.ts und tests/bridge.test.ts
extends "res://tests/renn_pruefung.gd"


func _race_to(id: String, share: float) -> RaceSession:
	var auto := Tracks.TRACKS[id].cars[0]
	var c := strecke(id, auto)
	var s := RaceSession.new(c, CarSpec.CARS[auto])
	s.update(FRAME, DriverInput.new(0, 1))
	for i: int in 3600:
		if s.s > share * c.line.length and s.s < (share + 0.1) * c.line.length:
			break
		_drive(s)
	return s


func _drive(s: RaceSession) -> Array[Dictionary]:
	return s.update(FRAME, Autopilot.race_driver(s.car, s.circuit.line, s.circuit.profile, s.s))


func _resets(events: Array[Dictionary]) -> int:
	return events.filter(func(e: Dictionary) -> bool: return e.type == "reset").size()


func test_kommt_auf_ruf_immer_und_bringt_niemanden_voran() -> void:
	var s := _race_to("club", 0.3)
	var here := s.s
	wahr(s.car.speed() > 1, "fährt")
	gleich(s.marshal(), [{"type": "reset"}], "kommt")
	wahr(absf(s.circuit.line.delta(here, s.s)) < 0.5 and s.car.speed() == 0.0 and s.state == "driving", "steht dort, wo es fuhr")
	var first := s.s
	for i: int in 10:
		s.marshal()
		s.update(FRAME, DriverInput.new())
	wahr(absf(s.circuit.line.delta(first, s.s)) < 0.1, "mehrfaches Rufen bringt nichts")
	while s.laps.size() < 2:
		_drive(s)
	gleich([s.laps[0].valid, s.laps[1].valid, s.laps[1].results.size()], [false, true, s.circuit.corners.size()], "nur diese Runde zählt nicht")
	gleich(RaceSession.new(s.circuit, s.car.spec).marshal(), [], "nicht vor dem Start")


func test_stellt_an_die_abflugstelle() -> void:
	for id: String in ["club", "clay"]:
		var s := _race_to(id, 0.3)
		var left := s.s
		var center := s.circuit.center
		var at := s.circuit.line.at(left)
		for share: float in [0.5, 0.6, 0.7, 0.8]:
			for d: float in [3.5, -3.5, 2.5, -2.5]:
				var p := center.offset_point(share * center.length, d)
				if absf(center.project(p).offset) > 2.2 and MathUtil.dist(p.x, p.y, at.x, at.y) > 8:
					s.car.x = p.x
					s.car.y = p.y
		s.car.vx = 0
		s.car.vy = 0
		s.car.rolled_over = true
		s.update(FRAME, DriverInput.new())
		wahr(not s.on_track, id + " daneben")
		s.marshal()
		wahr(absf(s.circuit.line.delta(left, s.s)) < 0.3, id + " zurück an der Abflugstelle")


func test_kurve_ueben_beginnt_von_vorn() -> void:
	var s := RaceSession.new(strecke("club", "stock"), CarSpec.CARS.stock, 2)
	var start := s.s
	for i: int in 6:
		for k: int in 60:
			s.update(FRAME, DriverInput.new(0, 1))
		s.marshal()
		gleich(s.state, "ready", "wartet")
		nahe(s.s, start, 0.001, "am Anfang")


func test_steilwand_mit_anlauf() -> void:
	for auto: String in Tracks.TRACKS.clay.cars:
		var c := strecke("clay", auto)
		var climb := c.line.points.filter(func(p: PathPoint) -> bool: return c.land.relief.on_bank(p))
		var s := RaceSession.new(c, CarSpec.CARS[auto])
		s.update(FRAME, DriverInput.new(0, 1))
		var spot: float = climb[int(climb.size() * 0.25)].s
		for i: int in 2400:
			if absf(c.line.delta(s.s, spot)) <= 0.3:
				break
			_drive(s)
		wahr(c.land.relief.on_bank(s.car), auto + " auf der Wand")
		s.marshal()
		wahr(not c.land.relief.on_bank(s.car), auto + " davor")
		var resets := 0
		for i: int in 720:
			if s.laps:
				break
			resets += _resets(_drive(s))
		gleich([resets, s.laps.size()], [0, 1], auto + " schafft den Rest")


func test_geparkt_ist_kein_unfall() -> void:
	for id: String in Tracks.TRACKS:
		var auto := Tracks.TRACKS[id].cars[0]
		var s := RaceSession.new(strecke(id, auto), CarSpec.CARS[auto])
		s.update(FRAME, DriverInput.new(0, 1))
		for i: int in 36:
			s.update(FRAME, DriverInput.new(0, 0.5))
		var resets := 0
		for i: int in 360:
			resets += _resets(s.update(FRAME, DriverInput.new(0, -0.8)))
		gleich([resets, s.crashed()], [0, false], id + " mit gezogener Bremse")


func test_sehr_wenig_gas_kommt_um_die_runde() -> void:
	var pedals := Epa.from_data({"gas": 0.3})
	for id: String in ["clay", "arena"]:
		var c := Circuit.build_circuit(Tracks.TRACKS[id], CarSpec.CARS.buggyClassic, pedals)
		var s := RaceSession.new(c, CarSpec.CARS.buggyClassic)
		s.update(FRAME, DriverInput.new(0, 1))
		var helps := 0
		for i: int in 240 * 60:
			if s.laps:
				break
			var d := Autopilot.race_driver(s.car, c.line, c.profile, s.s)
			helps += _resets(s.update(FRAME, DriverInput.new(d.steer, pedals.apply_trigger(d.throttle))))
		gleich(s.laps.size(), 1, id + " eine Runde")
		wahr(helps < 25, id + " mit wenig Hilfe")


func test_unfallstelle_und_sporthalle() -> void:
	var spot := HelpSpot.new(strecke("club", "stock").line)
	for lap: int in 4:
		nahe(spot.next(30), 30, 0.01, "nicht über die Runde hinaus gemerkt")
		spot.update(50)
	reihe([spot.next(30), spot.next(30), spot.next(30)], [30, 30, 31.5], 0.05, "beim dritten Mal weiter vorn")
	var drive := FreeDrive.new(strecke("arena", "monsterVan"), CarSpec.CARS.monsterVan)
	for i: int in 30:
		drive.update(FRAME, DriverInput.new())
	wahr(not drive.crashed(), "steht normal")
	drive.car.reset(8, 1.5, 0, 0, func(_x: float, _y: float) -> float: return 0.0)
	drive.update(FRAME, DriverInput.new())
	wahr(drive.crashed(), "über den Rand geflogen")
	drive.marshal()
	drive.update(FRAME, DriverInput.new())
	wahr(not drive.crashed(), "zurückgeholt")
