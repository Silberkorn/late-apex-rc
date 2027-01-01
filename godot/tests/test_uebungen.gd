## Aufgezeichnete Übungen auf dem Parkplatz nachspielen
extends "res://tests/fahrt_pruefung.gd"


func test_pylonen_uebungen() -> void:
	for soll: Dictionary in daten("uebungen").lessons:
		var lesson: Lesson = Parking.LESSONS.filter(func(l: Lesson) -> bool: return l.id == soll.id)[0]
		var s := ParkingSession.new(Parking.build_lesson(lesson), soll.help)
		var events := []
		var text := "%s %d Bilder verzögert" % [soll.id, soll.verzoegerung]
		spiele(s.car, soll, func(e: DriverInput, n: int) -> void:
			for x: Dictionary in s.update(FRAME, e):
				events.append([n, x]), text, func() -> Array: return [s.s, s.guide])
		ereignisse(events, soll.ereignisse, 3, 0.001, text)
		var hit := []
		for i: int in s.cones.size():
			if s.cones[i].hit:
				hit.append(i)
		aehnlich(hit, soll.umgefallen, 0.0, text + " Pylonen")


func test_rundkurse() -> void:
	for soll: Dictionary in daten("uebungen").loops:
		var s := LoopSession.new(soll.id, CarSpec.CARS[soll.auto], soll.help)
		var events := []
		var rufe: Array = soll.rufe.map(func(n: float) -> int: return int(n))
		var text := "%s %d Bilder verzögert" % [soll.id, soll.verzoegerung]
		spiele(s.car, soll, func(e: DriverInput, n: int) -> void:
			if n in rufe:
				s.marshal()
			for x: Dictionary in s.update(FRAME, e):
				events.append([n, x]), text, func() -> Array: return [s.s, s.dir, s.laps], 1 << 30, s.path().length)
		ereignisse(events, soll.ereignisse, 3, 0.001, text)


func test_bremsen() -> void:
	for soll: Dictionary in daten("uebungen").bremsen:
		var beginn := Time.get_ticks_msec()
		var s := BrakeSession.new(CarSpec.CARS[soll.auto], PedalLimits.new(soll.pedals.gas, soll.pedals.brake))
		var text := "%s %s" % [soll.auto, soll.pedals]
		if soll.pedals.gas == 1.0:
			print("       %s Plan in %d ms" % [soll.auto, Time.get_ticks_msec() - beginn])
		aehnlich({"line": s.plan.line, "box": s.plan.box, "speed": s.plan.speed, "distance": s.plan.distance}, soll.plan, 1e-6, text + " Plan")
		var events := []
		var n := 0
		for e: Array in soll.eingaben:
			n += 1
			for x: Dictionary in s.update(FRAME, DriverInput.new(e[0], e[1])):
				events.append([n, x])
		ereignisse(events, soll.ereignisse, 3, 0.001, text)
		gleich(s.stars(), int(soll.stars), text + " Sterne")
		gleich(s.advice(), soll.advice, text + " Rat")
