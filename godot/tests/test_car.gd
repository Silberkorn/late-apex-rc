extends "res://tests/fahrt_pruefung.gd"

const FLAECHEN := ["ASPHALT", "GRASS", "CARPET", "CLAY", "CLAY_GRASS"]


func _belag(name: String) -> Surface:
	return [Surface.ASPHALT, Surface.GRASS, Surface.CARPET, Surface.CLAY, Surface.CLAY_GRASS][FLAECHEN.find(name)]


func _auto(id: String, speed: float = 0.0) -> Car:
	var car := Car.new(CarSpec.CARS[id])
	car.reset(0, 0, PI / 2, speed)
	return car


func _fahre(car: Car, seconds: float, steer: float, throttle: float) -> void:
	var t := 0.0
	while t < seconds:
		car.update(FRAME, DriverInput.new(steer, throttle))
		t += FRAME


func test_alle_fahrten_wie_im_original() -> void:
	var soll: Dictionary = daten("auto")
	var beginn := Time.get_ticks_usec()
	var bilder := 0
	for fahrt: Dictionary in soll.fahrten:
		var text := "%s %s %s" % [fahrt.auto, fahrt.belag, fahrt.boden]
		var car := Car.new(CarSpec.CARS[fahrt.auto])
		var ground := Callable() if fahrt.boden == null else Boeden.nach_name(fahrt.boden)
		car.reset(0, 0, 0, fahrt.tempo, ground)
		var landungen := []
		fahrt.spalten = soll.spalten
		spiele(car, fahrt, func(e: DriverInput, n: int) -> void:
			car.update(FRAME, e, _belag(fahrt.belag), ground)
			var hart := car.take_landing()
			if hart:
				landungen.append([n, hart]), text)
		stoesse(landungen, fahrt.landungen, text + " Landungen")
		bilder += fahrt.eingaben.size()
	print("       %.3f ms je Bild" % ((Time.get_ticks_usec() - beginn) / 1000.0 / bilder))


func test_banden_wie_im_original() -> void:
	var soll: Dictionary = daten("banden")
	var linien: Array[Array] = []
	for l: Array in soll.linien:
		linien.append(l.map(func(p: Array) -> Vec2: return Vec2.new(p[0], p[1])))
	var banden := Barriers.new(linien)
	for w: Array in soll.clearance.werte:
		nahe(banden.clearance(Vec2.new(1, 0), w[0] * PI / 12, 12), w[1], 1e-6, "Abstand %d" % w[0])
	var car := Car.new(CarSpec.CARS[soll.auto])
	var hits := []
	soll.spalten = daten("auto").spalten
	spiele(car, soll, func(e: DriverInput, n: int) -> void:
		var hart := banden.drive(car, FRAME, e, Surface.CARPET)
		if hart > 0.05:
			hits.append([n, hart]), "Banden")
	stoesse(hits, soll.stoesse, "Stöße")


func test_lenkt_nach_rechts() -> void:
	var car := _auto("trainer", 1.5)
	_fahre(car, 1, 0.5, 0.5)
	wahr(car.x > 0.1, "nach rechts")
	wahr(car.yaw_rate < 0, "dreht rechts herum")


func test_faehrt_nach_dem_zuruecklenken_geradeaus() -> void:
	var car := _auto("trainer", 1.7)
	_fahre(car, 1, 0.6, 0.5)
	_fahre(car, 0.6, 0, 0.5)
	wahr(absf(car.yaw_rate) < 0.05, "geradeaus")


func test_hoechstgeschwindigkeit() -> void:
	for spec: CarSpec in CarSpec.CARS.values():
		var car := _auto(spec.id)
		_fahre(car, 12, 0, 1)
		wahr(car.vx > spec.top_speed * 0.75 and car.vx <= spec.top_speed * 1.02, spec.id)


func test_bremst_bis_zum_stand_und_erst_nach_neutral_rueckwaerts() -> void:
	var car := _auto("club", 8)
	_fahre(car, 3, 0, -1)
	wahr(absf(car.vx) < 0.05, "steht")
	_fahre(car, 0.2, 0, 0)
	_fahre(car, 1, 0, -1)
	wahr(car.vx < -0.3, "rückwärts")


func test_bleibt_bei_jeder_eingabe_stabil() -> void:
	for spec: CarSpec in CarSpec.CARS.values():
		var car := _auto(spec.id, 6)
		var ruhig := true
		for i: int in 2000:
			car.update(FRAME, DriverInput.new(1.0 if sin(i * 0.9) > 0 else -1.0, sin(i * 0.13)))
			ruhig = ruhig and is_finite(car.x + car.y + car.heading) and car.speed() < 20
		wahr(ruhig, spec.id)


func test_dreht_sich_bei_vollgas_und_volleinschlag_nicht_weg() -> void:
	var car := _auto("club", 6)
	_fahre(car, 1.5, 1, 0.6)
	wahr(absf(atan2(car.vy, car.vx)) < 0.35, "gutmütig")
