extends Pruefung


func pruefe_pfad(path: Path, soll: Dictionary, ort: String) -> void:
	nahe(path.length, soll.length, 1e-6, ort + " Länge")
	nahe(path.step(), soll.step, 1e-6, ort + " Schritt")
	gleich(path.closed, soll.closed, ort + " geschlossen")
	gleich(path.points.size(), soll.points.size(), ort + " Punktzahl")
	for i: int in mini(path.points.size(), soll.points.size()):
		var p := path.points[i]
		reihe([p.x, p.y, p.s, p.heading, p.curvature], soll.points[i], 1e-6, "%s Punkt %d" % [ort, i])


func pruefe_kurven(path: Path, soll: Array, ort: String) -> void:
	var ist: Array = []
	for c: PathCorner in path.corners():
		ist.append({"sEntry": c.s_entry, "sExit": c.s_exit, "dir": c.dir,
			"entryHeading": c.entry_heading, "exitHeading": c.exit_heading})
	aehnlich(ist, soll, 1e-6, ort + " Kurven")
