extends "res://tests/pfad_pruefung.gd"

const EDGE_MARGIN := 0.35


## Bis C2 und C3 den Platz neben der Fahrbahn messen, kommt er dort aus dem Original.
func pruefe_strecke(track: Track, center: Path, zeit_mitte: int) -> Path:
	var soll: Dictionary = daten("strecke-" + track.id)
	pruefe_pfad(center, soll.center, track.id + " Mitte")
	pruefe_kurven(center, soll.centerCorners, track.id)
	gleich(track.cars, soll.autos.keys(), track.id + " Autos")
	var namen: Array[String] = []
	for corner: Dictionary in soll.autos[track.cars[0]].corners:
		namen.append(corner.id)
	gleich(track.corner_ids, namen, track.id + " Kurvennamen")
	var room: Room
	if track.barriers.is_empty() and not track.terrain:
		room = RacingLine.even_room(center, track.width / 2)
		reihe(room.left, soll.room.left, 1e-6, "Platz links")
		reihe(room.right, soll.room.right, 1e-6, "Platz rechts")
	else:
		room = Room.new(PackedFloat64Array(soll.room.left), PackedFloat64Array(soll.room.right))
	var start := Time.get_ticks_usec()
	for i: int in center.points.size():
		room.left[i] -= EDGE_MARGIN
		room.right[i] -= EDGE_MARGIN
	var line := RacingLine.compute_racing_line(center, room)
	var zeit_linie := Time.get_ticks_usec() - start
	pruefe_pfad(line, soll.line, track.id + " Ideallinie")
	var zeit_tempo := 0
	if not track.terrain:
		for id: String in track.cars:
			var auto: Dictionary = soll.autos[id]
			start = Time.get_ticks_usec()
			var spec := CarSpec.new(CarSpec.CARS[id])
			spec.grip *= track.surface.grip
			var profil := RacingLine.compute_speed_profile(line, spec)
			var dauer := Time.get_ticks_usec() - start
			if id == track.cars[0]:
				zeit_tempo = dauer
			reihe(profil.target, auto.target, 1e-6, id + " Solltempo")
			reihe(profil.brake_limit, auto.brakeLimit, 1e-6, id + " Bremskurve")
			nahe(profil.lap_time, auto.lapTime, 1e-6, id + " Rundenzeit")
			var sanft := RacingLine.compute_speed_profile(line, spec, PedalLimits.new(0.6, 0.5))
			nahe(sanft.lap_time, auto.sanft.lapTime, 1e-6, id + " Rundenzeit sanft")
	var zeit := zeit_mitte + zeit_linie + zeit_tempo
	var tempo := "ohne Tempo" if track.terrain else "Tempo %s %.2f ms" % [track.cars[0], zeit_tempo / 1000.0]
	print("       %s %.2f ms (Mitte %.2f ms, Linie %.2f ms, %s)" % [
		track.id, zeit / 1000.0, zeit_mitte / 1000.0, zeit_linie / 1000.0, tempo])
	return line


func strecke(track: Track) -> Path:
	var start := Time.get_ticks_usec()
	var center := Track.build_track_center(track)
	var zeit_mitte := Time.get_ticks_usec() - start
	return pruefe_strecke(track, center, zeit_mitte)
