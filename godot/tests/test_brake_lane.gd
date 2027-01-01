## Bremsübung aus tests/lot.test.ts
extends Pruefung

const FRAME := 1.0 / 60.0


func _run(s: BrakeSession, drive: Callable) -> BrakeSession:
	var t := 0.0
	while t < 120.0 and s.state != "finished":
		s.update(FRAME, drive.call(s))
		t += FRAME
	return s


func test_passt_auf_den_platz_und_ist_zu_schaffen() -> void:
	for id: String in CarSpec.CARS:
		for p: Array in [[1.0, 1.0], [0.3, 0.3], [1.0, 0.3]]:
			var s := BrakeSession.new(CarSpec.CARS[id], PedalLimits.new(p[0], p[1]))
			wahr(s.plan.box <= Parking.BRAKE_LANE.last_box, id + " Box auf dem Platz")
			wahr(s.plan.line - Parking.BRAKE_LANE.start > 3.0, id + " Anlauf")
			_run(s, func(b: BrakeSession) -> DriverInput:
				var v := BrakeSession.brake_driver(b).throttle
				return DriverInput.new(0, v * (p[0] if v > 0 else p[1]), NAN, v))
			gleich(s.in_box(), BrakeSession.BRAKE_TRIES, "%s %s alle in der Box" % [id, p])


func _advice(drive: Callable) -> String:
	var s := _run(BrakeSession.new(CarSpec.CARS.stock, PedalLimits.new()), func(b: BrakeSession) -> DriverInput:
		return DriverInput.new(1, 1.0 if b.state == "ready" else drive.call(b) if b.state == "driving" else 0.0))
	gleich(s.car.y, Parking.BRAKE_LANE.y, "Lenkrad ohne Wirkung")
	return s.advice()


func test_nennt_was_schiefging() -> void:
	gleich(_advice(func(b: BrakeSession) -> float: return 1.0 if b.car.x < b.plan.line - 2 else -1.0), "tooShort", "zu früh")
	gleich(_advice(func(b: BrakeSession) -> float: return 1.0 if b.car.x < b.plan.box - 0.5 else -1.0), "tooLong", "zu spät")
	gleich(_advice(func(_b: BrakeSession) -> float: return 1.0), "tooLong", "gar nicht")
	gleich(_advice(func(b: BrakeSession) -> float: return Autopilot.hold_speed(b.car, 1.5) if b.car.x < b.plan.box - 0.3 else -1.0), "tooSlow", "zu langsam")


func test_ausrollen_rueckwaerts_und_hebel_los() -> void:
	var roll := BrakeSession.new(CarSpec.CARS.trainer, PedalLimits.new())
	var t := 0.0
	while t < 60.0 and roll.tries.is_empty():
		roll.update(FRAME, DriverInput.new(0, 1.0 if roll.state == "ready" or roll.car.x < Parking.BRAKE_LANE.start + 4.8 else 0.0))
		t += FRAME
	gleich(roll.tries[0].verdict, "noBrake", "Ausrollen zählt nicht")
	var back := BrakeSession.new(CarSpec.CARS.stock, PedalLimits.new())
	back.update(FRAME, DriverInput.new(0, 1))
	for i: int in 600:
		back.update(FRAME, DriverInput.new(0, 0.0 if fmod(i * FRAME, 1.0) < 0.3 else -1.0))
	wahr(back.car.x >= Parking.BRAKE_LANE.start - 0.1, "nicht rückwärts vom Platz")
	var s := BrakeSession.new(CarSpec.CARS.trainer, PedalLimits.new())
	for i: int in 1800:
		if s.state == "stopped":
			break
		s.update(FRAME, BrakeSession.brake_driver(s))
	for i: int in 240:
		s.update(FRAME, DriverInput.new(0, 1))
	gleich(s.state, "stopped", "wartet, solange der Hebel gezogen ist")
	s.update(FRAME, DriverInput.new())
	gleich(s.state, "ready", "weiter nach dem Loslassen")
