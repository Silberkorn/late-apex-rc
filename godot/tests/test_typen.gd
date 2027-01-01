extends Pruefung


func test_belaege_wie_im_original() -> void:
	var soll: Dictionary = daten("auto").flaechen
	var ist := {"ASPHALT": Surface.ASPHALT, "GRASS": Surface.GRASS, "CARPET": Surface.CARPET, "CLAY": Surface.CLAY, "CLAY_GRASS": Surface.CLAY_GRASS}
	gleich(soll.size(), ist.size(), "Anzahl")
	for name: String in soll:
		var s: Surface = ist[name]
		nahe(s.grip, soll[name].grip, 0.0, name + " grip")
		nahe(s.drag, soll[name].drag, 0.0, name + " drag")
		nahe(s.bite, soll[name].get("bite", 1.0), 0.0, name + " bite")


func test_hebel_in_der_hand() -> void:
	gleich(DriverInput.new(0.0, 0.4).lever(), 0.4, "ohne EPA")
	gleich(DriverInput.new(0.0, 0.4, NAN, 0.9).lever(), 0.9, "mit EPA")


func test_vec2_behaelt_alle_stellen() -> void:
	gleich(Vec2.new(0.1, 0.2).x, 0.1, "x")
