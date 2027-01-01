extends Pruefung


## Zwei künstliche Kuppen auf dem Oval, die zweite auf einer Steilwand.
## So lassen sich Anlauf, Flug und Ausfahrt auch ohne das Höhenraster aus C2 prüfen.
func test_radlast_und_tempogrenzen() -> void:
	var line := Parking.loop_path(Parking.LOOPS.oval)
	var heights := PackedFloat64Array()
	var wall: Array[bool] = []
	for p: PathPoint in line.points:
		heights.append(maxf(0, 0.3 - 0.4 * absf(p.s - 5)) + maxf(0, 0.45 - 0.35 * absf(p.s - 22)))
		wall.append(p.s >= 20 and p.s <= 24)
	var van := RacingLine.compute_speed_profile(line, CarSpec.CARS.monsterVan, PedalLimits.new(), heights, wall)
	var buggy := RacingLine.compute_speed_profile(line, CarSpec.CARS.buggy4wd, PedalLimits.new(), heights, wall)
	var radlast := RacingLine.wheel_load(line, heights, van.target)
	nahe(van.brake_limit[line.index_at(4.9)], 2.4, 1e-6, "Anlauf zur Rampe")
	nahe(van.brake_limit[line.index_at(22.4)], 3.4, 1e-6, "Ausfahrt aus der Steilwand")
	gleich(radlast[line.index_at(5.3)], 0.0, "In der Luft")
	gleich(radlast[line.index_at(6)], 1.0, "Nach der Landung")
	wahr(buggy.target[line.index_at(4.9)] > van.target[line.index_at(4.9)], "Buggy ohne Kippgrenze")
