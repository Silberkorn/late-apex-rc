extends "res://tests/strecken_pruefung.gd"


func test_lehmstrecke() -> void:
	var track := ClayTrack.CLAY_TRACK
	var center := Track.build_track_center(track)
	gleich(MathUtil.round_js(center.length), 104, "Länge im Menü")
	gleich(center.corners().size(), track.corner_ids.size(), "Für jede Kurve ein Name")
	strecke(track)


## Das Brett oben an der Steilwand schleudert niemanden hoch.
func test_brett_schleudert_niemanden_hoch() -> void:
	var track := ClayTrack.CLAY_TRACK
	var land := Landscape.landscape(track.terrain, Track.build_track_center(track))
	var relief := land.relief
	var ground := func(x: float, y: float) -> float: return relief.height(x, y)
	var bank: Bank = track.terrain.banks[0]
	for id: String in ["buggyClassic", "buggy4wd"]:
		var impact := 0.0
		for along: float in [0.8, 1.0]:
			for slant: float in [-0.5, 0.0, 0.5]:
				for tempo: float in [4.0, 6.0, 8.0]:
					var from := relief.bank_point(bank, along, -0.6)
					var to := relief.bank_point(bank, along, 1.0)
					var car := Car.new(CarSpec.CARS[id])
					car.reset(from.x, from.y, atan2(to.y - from.y, to.x - from.x) + slant, tempo, ground)
					var hop := 0.0
					for i: int in 60:
						impact = maxf(impact, land.boards.drive(car, 1.0 / 60.0, DriverInput.new(0.0, 0.5), track.surface, ground))
						if relief.on_bank_at(car.x, car.y):
							hop = maxf(hop, car.z - car.ground_z)
					wahr(hop < 0.15, "%s bei %.1f m, %.0f m/s: %.2f m hoch" % [id, along, tempo, hop])
		# Die schnellen sind wirklich oben angestoßen.
		wahr(impact > 2.0, "%s stößt oben an" % id)
