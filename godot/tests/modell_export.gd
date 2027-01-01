## Nach dem Export und dem Import durch pruefen.sh mit -s tests/modell_export.gd starten.
## Hier muss der ganze Export vorliegen, auch wenn sonst nur die Logik geprüft wird.
extends SceneTree

const ORDNER := "res://welt/modelle/"

var p := Pruefung.new()
var abgeschlossen := 0


func _init() -> void:
	# Ein Abbruch durch einen Laufzeitfehler darf kein Erfolg sein.
	quit(1)
	var autos: Dictionary = p.daten("autos")
	for id: String in autos.specs:
		_pruefen("auto-" + id, autos.specs[id])
	for id: String in autos.freeCars:
		_pruefen("welt-" + id, {}, autos.freeCars[id])
	_pruefen("pylone")
	p.gleich(abgeschlossen, autos.specs.size() + autos.freeCars.size() + 1, "Vollständig geprüfte Szenen")
	for fehler: String in p.fehler.slice(0, 10):
		print("FEHLER ", fehler)
	print("%d Prüfungen, %d Fehler" % [p.geprueft, p.fehler.size()])
	quit(0 if p.fehler.is_empty() else 1)


func _pruefen(name: String, spec: Dictionary = {}, autos: Array = []) -> void:
	var basis := ORDNER + name
	var start := Time.get_ticks_msec()
	var info: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(basis + ".json"))
	var szene: PackedScene = load(basis + ".glb")
	var root: Node = szene.instantiate()
	print("%s geladen in %d ms" % [name, Time.get_ticks_msec() - start])
	var netze := {}
	var materialien := {}
	for mesh: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		netze[String(mesh.name)] = true
		for i: int in mesh.mesh.get_surface_count():
			var material := mesh.get_active_material(i)
			p.wahr(material != null, name + " Material " + String(mesh.name))
			if material:
				materialien[material.resource_name] = true
			var format := (mesh.mesh as ArrayMesh).surface_get_format(i)
			p.wahr((format & Mesh.ARRAY_FORMAT_NORMAL) != 0, name + " Normalen " + String(mesh.name))
	p.wahr(not netze.is_empty(), name + " Netze")
	for key: String in info.materials:
		p.wahr(materialien.has(key), name + " Material fehlt " + key)
	for key: String in info.silent:
		p.wahr(netze.has(key), name + " ohne Schatten " + key)
	var zahlen := FileAccess.get_file_as_bytes(basis + ".bin").size() / 4.0 if info.instances else 0.0
	var summe := 0.0
	for gruppe: Dictionary in info.instances:
		p.gleich(gruppe.from, summe, name + " Lage der Zahlen")
		summe += gruppe.count
		p.wahr(netze.has(gruppe.name), name + " MultiMesh " + gruppe.name)
		p.gleich(int(gruppe.count) % (16 if gruppe.color else 12), 0, name + " Matrix und Farbe")
	p.gleich(summe, zahlen, name + " Zahlen in der Binärdatei")
	if spec:
		p.gleich(info.body, spec.body, name + " Karosserie")
		p.nahe(info.wheelRadius, spec.wheelRadius, 0.000001, name + " Radius")
		for teil: String in ["karosserie", "lenk0", "lenk1", "dreh0", "dreh1", "dreh2", "dreh3"]:
			p.wahr(root.find_child(teil, true, false) != null, name + " " + teil)
		p.gleich(materialien.has("bremslicht"), spec.body in ["touring", "gt", "prototype"], name + " Bremslicht")
		var vorne: Node3D = root.find_child("dreh0", true, false)
		var hinten: Node3D = root.find_child("dreh2", true, false)
		p.nahe(_ort(vorne).x - _ort(hinten).x, spec.wheelbase, 0.00001, name + " Radstand")
		p.nahe(_ort(vorne).y, spec.wheelRadius, 0.00001, name + " Radmitte")
	elif autos:
		p.wahr(info.shadows.half > 0, name + " Schatten")
		if name != "welt-lot":
			p.wahr(info.car in autos, name + " Auto für die Fahrhilfen")
			p.wahr(root.find_child("hilfen", true, false) != null, name + " Fahrhilfen")
	else:
		p.gleich(netze.size(), 4, "Pylone mit Fuß und zwei Bändern")
	root.free()
	abgeschlossen += 1


func _ort(teil: Node3D) -> Vector3:
	var ort := Vector3.ZERO
	while teil:
		ort = teil.transform * ort
		teil = teil.get_parent() as Node3D
	return ort
