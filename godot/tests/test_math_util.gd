## Muster für alle weiteren Testdateien: Werte des Originals laden, eigenes Ergebnis danebenhalten.
extends Pruefung


func test_wie_im_original() -> void:
	var soll: Dictionary = daten("mathe")
	for z: Array in soll.wrapAngle:
		nahe(MathUtil.wrap_angle(z[0]), z[1], 1e-9, "wrap_angle(%s)" % z[0])
	for z: Array in soll.smoothstep:
		nahe(MathUtil.smooth(z[0], z[1], z[2]), z[3], 1e-9, "smooth(%s)" % [z])
	for z: Array in soll.approach:
		nahe(MathUtil.approach(z[0], z[1], z[2]), z[3], 1e-9, "approach(%s)" % [z])
	for z: Array in soll.round:
		gleich(MathUtil.round_js(z[0]), z[1], "round_js(%s)" % z[0])


func test_gleiche_behalten_ihre_reihenfolge() -> void:
	var liste: Array = []
	for i: int in 40:
		liste.append([i % 3, i])
	MathUtil.sort_stable(liste, func(a: Array, b: Array) -> float: return float(a[0]) - float(b[0]))
	for i: int in range(1, liste.size()):
		var vorher: Array = liste[i - 1]
		var jetzt: Array = liste[i]
		wahr(vorher[0] < jetzt[0] or (vorher[0] == jetzt[0] and vorher[1] < jetzt[1]), "Reihenfolge an Stelle %d" % i)
