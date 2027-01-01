## Fahrklang aus tests/engine.test.ts und Vergleich mit den Abtastwerten des Originals.
extends Pruefung

const RATE := 48000
const FRAME := 1.0 / 60.0


func _at(vx: float = 8.0, motor_load: float = 0.0, slide: float = 0.0) -> EngineSound.CarSound:
	var c := EngineSound.CarSound.new()
	c.vx = vx
	c.motor_load = motor_load
	c.slide = slide
	c.gear_ratio = 5.0
	c.wheel_radius = 0.032
	return c


func test_im_stand_still_mit_tempo_hoeher_und_lauter() -> void:
	var still := EngineSound.sound_levels(_at(0.0, 1.0, 1.0))
	reihe([still.coast, still.pull, still.roll, still.scrub, still.rattle], [0, 0, 0, 0, 0], 0.0, "Stand")
	var slow := EngineSound.sound_levels(_at(3.0, 0.5))
	var fast := EngineSound.sound_levels(_at(12.0, 0.5))
	nahe(fast.revs, slow.revs * 4.0, 0.000001, "Drehzahl")
	wahr(fast.pull > slow.pull, "Motor wird lauter")
	wahr(fast.roll > slow.roll, "Reifen werden lauter")


func test_im_sprung_laeuft_nur_der_motor_weiter() -> void:
	var c := _at(8.0, 1.0)
	c.airborne = true
	var air := EngineSound.sound_levels(c)
	gleich(air.roll, 0.0, "kein Abrollen")
	gleich(air.rattle, 0.0, "kein Klappern")
	wahr(air.pull > 0.0, "Motor läuft")


func test_klappern_im_gras_darf_ueber_eins_liegen() -> void:
	# Trotz der Angabe 0..1 bei SoundLevels verstärkt das Original im Gras um den Faktor 1,6.
	var c := _at(11.0, 1.0)
	c.gear_ratio = 8.0
	c.on_grass = true
	nahe(EngineSound.sound_levels(c).rattle, 1.6, 0.000001, "Klappern im Gras")


func test_gas_rollen_und_bremsen_unterscheiden() -> void:
	var gas := EngineSound.sound_levels(_at(8.0, 1.0)).pull
	var coast := EngineSound.sound_levels(_at()).pull
	var brake := EngineSound.sound_levels(_at(8.0, -1.0)).pull
	gleich(coast, 0.0, "Rollen")
	wahr(brake > 0.1, "Bremsen")
	wahr(gas > brake, "Gas lauter als Bremse")


func _drive(car: RefCounted, seconds: float, input: DriverInput) -> EngineSound.CarSound:
	var t := 0.0
	while t < seconds:
		car.update(FRAME, input)
		t += FRAME
	return _at(car.vx, car.motor_load, car.slide)


func _fahrt() -> Array[EngineSound.CarSound]:
	if not ResourceLoader.exists("res://sim/car.gd"):
		# Stand-in bis zur Zusammenführung mit Car: vier Zustände aus tests/helpers.ts
		# mit CARS.club und den Fahrbefehlen unten, ausgelesen über Vite.
		print("Car fehlt noch. Klangtest mit vier Fahrzuständen aus dem TypeScript-Original.")
		return [
			_at(9.490096527114293, 0.631723666545559),
			_at(9.334982102632328),
			_at(7.887790014483721, -1.0),
			_at(9.026838683214628, 0.0, 1.0),
		]
	var car_script: GDScript = load("res://sim/car.gd")
	var specs: GDScript = load("res://sim/car_spec.gd")
	var car: RefCounted = car_script.new(specs.CARS.club)
	car.reset(0.0, 0.0, 0.0, 9.0)
	var wild: RefCounted = car_script.new(specs.CARS.club)
	wild.reset(0.0, 0.0, 0.0, 11.0)
	return [
		_drive(car, 0.1, DriverInput.new(0.0, 1.0)),
		_drive(car, 0.1, DriverInput.new(0.0, 0.0)),
		_drive(car, 0.1, DriverInput.new(0.0, -1.0)),
		_drive(wild, 0.3, DriverInput.new(1.0, 0.0)),
	]


func test_was_motor_und_reifen_gerade_tun() -> void:
	var fahrt := _fahrt()
	wahr(fahrt[0].motor_load > 0.5, "Gas")
	gleich(fahrt[0].slide, 0.0, "kein Rutschen")
	gleich(fahrt[1].motor_load, 0.0, "Rollen")
	gleich(fahrt[2].motor_load, -1.0, "Bremsen")
	wahr(fahrt[3].slide > 0.3, "Rutschen beim Einlenken")
	# Auch die Pegel aus diesen Fahrzuständen mit dem Original vergleichen.
	var pull := [0.664275008, 0.0, 0.558995044, 0.0]
	for i: int in fahrt.size():
		fahrt[i].gear_ratio = 4.75
		var levels := EngineSound.sound_levels(fahrt[i])
		nahe(levels.pull, pull[i], 0.000001, "Motor %d" % i)
		nahe(levels.scrub, 1.0 if i == 3 else 0.0, 0.000001, "Radieren %d" % i)


func test_entfernung_und_richtung() -> void:
	var ear := EngineSound.Ear.new(0.0, -3.0)
	ear.height = 2.0
	ear.right = Vec2.new(1.0, 0.0)
	var near := EngineSound.hearing(ear, Vec2.new(2.0, 0.0))
	var far := EngineSound.hearing(ear, Vec2.new(-12.0, 20.0))
	wahr(far.gain < near.gain / 2.0, "weiter weg leiser")
	wahr(far.cutoff < near.cutoff, "weiter weg dumpfer")
	wahr(near.pan > 0.0, "rechts")
	wahr(far.pan < 0.0, "links")


func test_tonhoehe_beim_herankommen_wegfahren_und_zuruecksetzen() -> void:
	wahr(EngineSound.doppler(10.0, 9.8, FRAME) > 1.02, "Herankommen")
	wahr(EngineSound.doppler(10.0, 10.2, FRAME) < 0.98, "Wegfahren")
	gleich(EngineSound.doppler(30.0, 5.0, FRAME), 1.0, "Zurücksetzen")


func test_pegel_und_gehoer_wie_im_original() -> void:
	var soll: Dictionary = daten("klang")
	aehnlich(EngineSound.CHARACTER, soll.CHARACTER, 0.0, "Mischung")
	for z: Array in soll.soundLevels:
		var f: Dictionary = z[0]
		var c := _at(f.vx, f.motorLoad, f.slide)
		c.gear_ratio = f.gearRatio
		c.wheel_radius = f.wheelRadius
		c.on_grass = f.onGrass
		c.airborne = f.get("airborne", false)
		var l := EngineSound.sound_levels(c)
		aehnlich({
			"revs": l.revs, "coast": l.coast, "pull": l.pull, "roll": l.roll,
			"scrub": l.scrub, "grass": l.grass, "rattle": l.rattle,
		}, z[1], 0.000001, "Pegel %s" % f)
	var ear := EngineSound.Ear.new(soll.ear.x, soll.ear.y)
	ear.height = soll.ear.height
	ear.right = Vec2.new(soll.ear.right.x, soll.ear.right.y)
	for z: Array in soll.hearing:
		var h := EngineSound.hearing(ear, Vec2.new(z[0], z[1]))
		aehnlich({
			"gain": h.gain, "pan": h.pan, "cutoff": h.cutoff, "distance": h.distance,
		}, z[2], 0.000001, "Gehör (%s, %s)" % [z[0], z[1]])
	for z: Array in soll.doppler:
		nahe(EngineSound.doppler(z[0], z[1], z[2]), z[3], 0.000001, "Doppler %s" % [z])


func _uebergang(loop: PackedFloat32Array, name: String) -> void:
	var jump := 0.0
	var leise := true
	for i: int in loop.size():
		if not absf(loop[i]) < 6.0:
			leise = false
		if i > 0:
			jump = maxf(jump, absf(loop[i] - loop[i - 1]))
	wahr(leise, name + " ohne Übersteuern")
	wahr(absf(loop[0] - loop[-1]) <= jump, name + " ohne Knacken am Übergang")


func test_schleifen_und_nachhall_wie_im_original() -> void:
	var soll: Dictionary = daten("klang")
	gleich(soll.rate, RATE, "Abtastrate")
	# Nur einmal erzeugen, damit die Übergangsprüfung keine zweite Ladezeit kostet.
	var beginn := Time.get_ticks_usec()
	var schleifen := {
		"coastLoop": EngineSound.coast_loop(RATE),
		"pullLoop": EngineSound.pull_loop(RATE),
		"flutterLoop": EngineSound.flutter_loop(RATE),
		"rattleLoop": EngineSound.rattle_loop(RATE),
		"noiseLoop": EngineSound.noise_loop(RATE),
	}
	var mitte := Time.get_ticks_usec()
	var echos := {
		"outdoorEcho0": EngineSound.outdoor_echo(RATE, 0),
		"outdoorEcho1": EngineSound.outdoor_echo(RATE, 1),
		"hallEcho0": EngineSound.hall_echo(RATE, 0),
		"hallEcho1": EngineSound.hall_echo(RATE, 1),
	}
	var ende := Time.get_ticks_usec()
	print("Motorklang: Schleifen %.1f ms, Nachhall %.1f ms, zusammen %.1f ms" % [
		(mitte - beginn) / 1000.0, (ende - mitte) / 1000.0, (ende - beginn) / 1000.0])
	for name: String in schleifen:
		_uebergang(schleifen[name], name)
	var alle := schleifen.merged(echos)
	gleich(alle.size(), soll.schleifen.size(), "Anzahl Schleifen und Echokanäle")
	for name: String in soll.schleifen:
		var loop: PackedFloat32Array = alle[name]
		var vorgabe: Dictionary = soll.schleifen[name]
		gleich(loop.size(), vorgabe.laenge, name + " Länge")
		var werte := PackedFloat32Array()
		for i: int in range(0, loop.size(), int(vorgabe.schritt)):
			werte.append(loop[i])
		reihe(werte, vorgabe.werte, 0.0001, name)
