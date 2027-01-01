class_name Garage
extends RefCounted

const LEARNER := "trainer"


## Auf dem Parkplatz alle Autos, auf ebenen Strecken zusätzlich das Übungsauto.
static func free_cars(place: String) -> Array[String]:
	if place == "lot":
		return CarSpec.CARS.keys()
	var track := Tracks.TRACKS[place]
	if track.terrain:
		return track.cars
	var cars: Array[String] = [LEARNER]
	cars.append_array(track.cars)
	return cars


## Das erste gewünschte Auto, das hier fährt, sonst das zahmste.
static func pick_car(cars: Array[String], ...wishes: Array) -> String:
	for id: Variant in wishes:
		if id is String and id != "" and id in cars:
			return id
	return cars[0]
