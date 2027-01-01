## Rundkurse ohne Ende aus tests/lot.test.ts
extends Pruefung

const FRAME := 1.0 / 60.0


func _go(s: LoopSession, seconds: float, drive: Callable) -> Array[Dictionary]:
	var events := s.update(FRAME, DriverInput.new(0, 1))
	for i: int in int(seconds / FRAME):
		events.append_array(s.update(FRAME, drive.call(s)))
	return events


func _count(events: Array[Dictionary], type: String) -> int:
	return events.filter(func(e: Dictionary) -> bool: return e.type == type).size()


func test_endlos_umrunden_mit_hinweisen() -> void:
	for loop: String in Parking.LOOP_IDS:
		for id: String in CarSpec.CARS:
			var s := LoopSession.new(loop, CarSpec.CARS[id], "full")
			var events := _go(s, 120, func(o: LoopSession) -> DriverInput: return DriverInput.new(Autopilot.ideal_steer(o.car, o.path(), o.s), Autopilot.hold_speed(o.car, 1.9)))
			var corners := s.path().corners().size()
			var text := "%s %s" % [loop, id]
			wahr(s.laps > 3, text + " Runden")
			gleich(_count(events, "cone"), 0, text + " keine Pylone")
			wahr(_count(events, "turnIn") >= corners * s.laps, text + " Einlenken")
			wahr(_count(events, "unwind") >= corners * s.laps * 0.9, text + " Zurücklenken")
			gleich(_count(events, "direction"), 0, text + " Richtung")


func test_wechselt_die_richtung_und_stellt_pylonen_auf() -> void:
	var s := LoopSession.new("oval", CarSpec.CARS.trainer, "full")
	var start := s.paths[-1].at(0)
	s.car.reset(start.x, start.y, start.heading, 1)
	var first := _go(s, 3, func(o: LoopSession) -> DriverInput: return DriverInput.new(Autopilot.ideal_steer(o.car, o.paths[-1], o.paths[-1].project(o.car).s), 0.6))
	wahr(first.any(func(e: Dictionary) -> bool: return e.type == "direction" and e.dir == -1), "Richtung gewechselt")
	s.cones[3].hit = true
	var events := _go(s, 60, func(o: LoopSession) -> DriverInput: return DriverInput.new(Autopilot.ideal_steer(o.car, o.path(), o.s), Autopilot.hold_speed(o.car, 2.5)))
	wahr(s.laps > 2, "Runden andersherum")
	wahr(not s.cones.any(func(c: Cone) -> bool: return c.hit), "Pylone steht wieder")
	wahr(events.any(func(e: Dictionary) -> bool: return e.type == "turnIn" and e.dir == -1), "Hinweise andersherum")


func test_bleibt_auf_dem_platz_und_helfer() -> void:
	var s := LoopSession.new("oval", CarSpec.CARS.club, "none")
	_go(s, 10, func(_o: LoopSession) -> DriverInput: return DriverInput.new(0, 1))
	wahr(s.car.x <= Parking.LOT_SPACE.max_x, "auf dem Platz")
	gleich(s.laps, 0, "keine Runde")
	s.car.x += 1.5
	s.car.rolled_over = true
	s.marshal()
	wahr(absf(s.path().project(s.car).offset) < 0.05, "auf der Linie")
	wahr(not s.car.rolled_over, "auf den Rädern")
