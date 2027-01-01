extends Pruefung


func test_kippt_vor_dem_rutschen() -> void:
	var van: CarSpec = CarSpec.CARS.monsterVan
	wahr(CarSpec.tip_limit(van) < van.grip * CarSpec.GRAVITY, "Kippgrenze des Vans")
	gleich(CarSpec.tip_limit(CarSpec.CARS.buggy4wd), INF, "Allrad-Buggy kippt nicht")


func _felder(objekt: RefCounted, soll: Dictionary, ort: String) -> void:
	for name: String in soll:
		var wert: Variant = objekt.get(name.to_snake_case())
		var feld := ort + "." + name
		if soll[name] is Dictionary:
			wahr(wert is RefCounted, feld)
			if wert is RefCounted:
				_felder(wert, soll[name], feld)
		else:
			aehnlich(wert, soll[name], 1e-6, feld)


func test_fahrzeugdaten_und_kraefte() -> void:
	var soll: Dictionary = daten("autos")
	gleich(CarSpec.CARS.keys(), soll.specs.keys(), "Auto-IDs")
	for id: String in soll.specs:
		var spec: CarSpec = CarSpec.CARS[id]
		_felder(spec, soll.specs[id], id)
		gleich(spec.sway != null, soll.specs[id].has("sway"), id + " Fahrwerk")
		var werte: Dictionary = soll.abgeleitet[id]
		aehnlich(CarSpec.tip_limit(spec), werte.tipLimit, 1e-6, id + " Kippgrenze")
		aehnlich(CarSpec.lift_force(spec), werte.liftForce, 1e-6, id + " Abheben")
		for z: Array in werte.motorForce:
			nahe(CarSpec.motor_force(spec, z[0], z[1]), z[2], 1e-6, id + " Vortrieb")
	for z: Array in soll.dragForce:
		nahe(CarSpec.drag_force(z[0]), z[1], 1e-6, "Widerstand")
