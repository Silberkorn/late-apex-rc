extends Pruefung


func test_projektion_an_der_kreuzung() -> void:
	var acht := Path.from_waypoints(Parking.LESSONS[-1].waypoints, false)
	var kreuzung := Vec2.new(0, 7)
	var erste := acht.project(kreuzung, 5, 1.5)
	var mitte := acht.project(kreuzung, 24, 1.5)
	var letzte := acht.project(kreuzung, 43, 1.5)
	wahr(erste.s < 7 and letzte.s > 41, "Auf dem jeweiligen Ast bleiben")
	wahr(erste.offset < 0 and letzte.offset > 0, "Versatz rechts und links")
	nahe(mitte.offset, 0.0, 1e-6, "Mittlerer Ast durch die Kreuzung")
	nahe(acht.project(kreuzung).s, mitte.s, 1e-6, "Ohne Fenster der nächste Ast")
	gleich(acht.wrap_s(-1), 0.0, "Vor dem Start")
	gleich(acht.wrap_s(acht.length + 1), acht.length, "Hinter dem Ziel")
	nahe(acht.delta(letzte.s, erste.s), erste.s - letzte.s, 1e-6, "Kein Rundenschluss")


func test_projektion_ueber_start_ziel() -> void:
	var oval := Parking.loop_path(Parking.LOOPS.oval)
	var p := oval.project(Vec2.new(-0.125, 4.7), 0, 1.5)
	nahe(p.offset, 0.5, 1e-6, "Links der Geraden")
	nahe(p.s, oval.length - 0.125, 1e-6, "Vor der Linie")
	nahe(oval.delta(p.s, 0.25), 0.375, 1e-6, "Vorwärts")
	nahe(oval.delta(0.25, p.s), -0.375, 1e-6, "Rückwärts")
