## Aufgezeichnete Rennen und freie Fahrten nachspielen
extends "res://tests/fahrt_pruefung.gd"

## Eine Strecke zu rechnen dauert, deshalb nur einmal je Auto.
static var _strecken: Dictionary[String, Circuit] = {}


static func strecke(track: String, auto: String) -> Circuit:
	var key := track + "/" + auto
	if not _strecken.has(key):
		_strecken[key] = Circuit.build_circuit(Tracks.TRACKS[track], CarSpec.CARS[auto])
	return _strecken[key]


func rennen(name: String) -> void:
	var soll: Dictionary = daten(name)
	var circuit := strecke(soll.strecke, soll.auto)
	var session := RaceSession.new(circuit, CarSpec.CARS[soll.auto], int(soll.options.get("corner", -1)))
	var events := []
	var results: Array[Dictionary] = []
	var rufe: Array = soll.rufe.map(func(n: float) -> int: return int(n))
	spiele(session.car, soll, func(e: DriverInput, n: int) -> void:
		var neu: Array[Dictionary] = []
		if n in rufe:
			neu.append_array(session.marshal())
		neu.append_array(session.update(FRAME, e))
		for x: Dictionary in neu:
			events.append([n, x])
			if x.type == "corner":
				results.append(x.result),
		name, func() -> Array: return [session.s, float(session.on_track), session.guide, session.lap_time, float(session.crashed())], int(soll.sicherBis), circuit.line.length)
	ereignisse(events, soll.ereignisse, 3, 0.001, name, int(soll.sicherBis))
	aehnlich(RaceSession.summarize(results.slice(0, int(soll.summaryAus)), circuit.corners), soll.summary, 0.001, name + " Auswertung")


func frei(name: String) -> void:
	var soll: Dictionary = daten(name)
	var drive := FreeDrive.new(strecke(soll.strecke, soll.auto), CarSpec.CARS[soll.auto])
	var events := []
	var rufe: Array = soll.rufe.map(func(n: float) -> int: return int(n))
	spiele(drive.car, soll, func(e: DriverInput, n: int) -> void:
		if n in rufe or drive.crashed():
			drive.marshal()
			events.append([n, {"type": "marshal"}])
		drive.update(FRAME, e),
		name, func() -> Array: return [float(drive.on_track), float(drive.crashed())], int(soll.sicherBis))
	ereignisse(events, soll.ereignisse, 3, 0.001, name, int(soll.sicherBis))


## Der übertragene Vorführfahrer fährt selbst.
func selbst(track: String, auto: String) -> void:
	var soll: Dictionary = daten("rennen-%s-%s" % [track, auto])
	var zeiten: Array = soll.ereignisse.filter(func(e: Array) -> bool: return e[1].type == "lap").map(func(e: Array) -> float: return e[1].lap.seconds)
	var circuit := strecke(track, auto)
	var session := RaceSession.new(circuit, CarSpec.CARS[auto])
	var resets := 0
	for n: int in 3600:
		var input := DriverInput.new(0, 1) if session.state == "ready" else Autopilot.race_driver(session.car, circuit.line, circuit.profile, session.s)
		for e: Dictionary in session.update(FRAME, input):
			resets += int(e.type == "reset")
	gleich(resets, 0, "%s %s ohne Hilfe" % [track, auto])
	reihe(session.laps.map(func(l: Dictionary) -> float: return l.seconds), zeiten, 0.05, "%s %s Rundenzeiten" % [track, auto])


func alles(track: String) -> void:
	var cars := Tracks.TRACKS[track].cars
	for auto: String in cars:
		var beginn := Time.get_ticks_msec()
		var circuit := strecke(track, auto)
		var dauer := Time.get_ticks_msec() - beginn
		print("       %s %s gerechnet in %d ms" % [track, auto, dauer])
		_strecke_vergleichen(circuit, auto)
		rennen("rennen-%s-%s" % [track, auto])
		rennen("wild-%s-%s" % [track, auto])
		selbst(track, auto)
	rennen("helfer-" + track)
	rennen("kurve-" + track)
	frei("frei-" + track)


func _strecke_vergleichen(c: Circuit, auto: String) -> void:
	var soll: Dictionary = daten("strecke-" + c.track.id)
	reihe(c.room.left, soll.room.left, 1e-6, "Platz links")
	reihe(c.room.right, soll.room.right, 1e-6, "Platz rechts")
	aehnlich({"from": c.bridge.from, "to": c.bridge.to} if c.bridge else null, soll.bridge, 1e-5, "Brücke")
	nahe(c.profile.lap_time, soll.autos[auto].lapTime, 1e-4, auto + " Solltempo")
	gleich(c.corners.size(), soll.autos[auto].corners.size(), "Anzahl Kurven")
	for i: int in c.corners.size():
		var ist := c.corners[i]
		aehnlich({"id": ist.id, "dir": ist.dir, "sBrake": ist.s_brake, "sEntry": ist.s_entry, "sApex": ist.s_apex, "sExit": ist.s_exit,
			"needsBrake": ist.needs_brake, "idealSpeed": ist.ideal_speed, "idealMinimum": ist.ideal_minimum, "from": ist.from, "to": ist.to, "idealTime": ist.ideal_time},
			soll.autos[auto].corners[i], 1e-4, "%s Kurve %s" % [auto, ist.id])
