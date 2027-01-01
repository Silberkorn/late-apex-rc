extends Pruefung


func test_autowahl() -> void:
	gleich(Garage.free_cars("lot"), CarSpec.CARS.keys(), "Alle Autos auf dem Parkplatz")
	gleich(Garage.pick_car(Tracks.TRACKS.hall.cars, null, "club"), "club", "Letzte Wahl")
	gleich(Garage.pick_car(Tracks.TRACKS.clay.cars, null, "club"), "buggyClassic", "Zahmstes Auto")
	gleich(Garage.pick_car(Tracks.TRACKS.clay.cars, "buggy4wd", "club"), "buggy4wd", "Erste Wahl")
	var car := Garage.pick_car(Tracks.TRACKS.hall.cars, null, "club")
	gleich(Tracks.lap_key("hall", car), "hall/club", "Schlüssel aus Version 0.1.2")


func test_orte_und_bestzeiten() -> void:
	var soll: Dictionary = daten("autos")
	var keys: Dictionary = {}
	var cars: Dictionary = {"lot": Garage.free_cars("lot")}
	for id: String in Tracks.TRACK_IDS:
		cars[id] = Garage.free_cars(id)
		for car: String in Tracks.TRACKS[id].cars:
			keys[id + " " + car] = Tracks.lap_key(id, car)
	gleich(keys, soll.lapKeys, "Bestzeiten")
	aehnlich(cars, soll.freeCars, 1e-6, "Freies Fahren")
