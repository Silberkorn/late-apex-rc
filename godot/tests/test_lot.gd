extends "res://tests/pfad_pruefung.gd"


func _stellen(punkte: Array[Vec2]) -> Array:
	var stellen: Array = []
	for p: Vec2 in punkte:
		stellen.append([p.x, p.y])
	return stellen


func test_uebungen() -> void:
	var alle: Array = daten("parkplatz").lessons
	gleich(Parking.LESSONS.size(), alle.size(), "Anzahl Übungen")
	for i: int in alle.size():
		var soll: Dictionary = alle[i]
		var b := Parking.build_lesson(Parking.LESSONS[i])
		var id := b.lesson.id
		gleich(id, soll.id, "Übung")
		pruefe_pfad(b.path, soll.path, id)
		pruefe_kurven(b.path, soll.corners, id)
		aehnlich(_stellen(b.cones), soll.cones, 1e-6, id + " Pylonen")
		aehnlich(_stellen(b.finish), soll.finish, 1e-6, id + " Ziel")


func test_rundkurse_und_pylonen() -> void:
	var alle: Dictionary = daten("parkplatz").loops
	gleich(Parking.LOOP_IDS, alle.keys(), "Rundkurse")
	for id: String in Parking.LOOP_IDS:
		var loop: Loop = Parking.LOOPS[id]
		var path := Parking.loop_path(loop)
		pruefe_pfad(path, alle[id].links, id + " links")
		pruefe_pfad(Parking.loop_path(loop, -1), alle[id].rechts, id + " rechts")
		var cones := Parking.loop_cones(loop)
		aehnlich(_stellen(cones), alle[id].cones, 1e-6, id + " Pylonen")
		for c: Vec2 in cones:
			wahr(absf(path.project(c).offset) > 0.85, id + " Fahrbahn frei")
			wahr(c.x > Parking.LOT_SPACE.min_x and c.x < Parking.LOT_SPACE.max_x and
				c.y > Parking.LOT_SPACE.min_y and c.y < Parking.LOT_SPACE.max_y, id + " auf dem Platz")
	var dirs: Dictionary = {}
	for c: PathCorner in Parking.loop_path(Parking.LOOPS.rundkurs).corners():
		dirs[c.dir] = true
	gleich(dirs.size(), 2, "Links- und Rechtskurven")


func test_leere_pylonenliste() -> void:
	var rechts := Parking.LESSONS[0]
	var lesson := Lesson.new(rechts.id, rechts.waypoints, rechts.gates, rechts.auto_speed)
	var mit_innenpylone := Parking.build_lesson(lesson)
	lesson.cones = []
	var ohne_innenpylone := Parking.build_lesson(lesson)
	gleich(mit_innenpylone.cones.size(), 5, "Fehlende Liste ergänzt Innenpylone")
	gleich(ohne_innenpylone.cones.size(), 4, "Leere Liste lässt nur die beiden Tore")
