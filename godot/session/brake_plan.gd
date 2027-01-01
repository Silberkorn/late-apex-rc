## Linie und Box der Bremsübung, passend zum Auto und zu seinen Grenzen für Gas und Bremse.
class_name BrakePlan
extends RefCounted

## Ab hier bremsen, m auf der Bahn
var line: float
## Mitte der Box
var box: float
## Tempo an der Linie mit vollem Gas, m/s
var speed: float
## Kürzester Bremsweg, m
var distance: float


## Gerechnet wird mit der Fahrphysik selbst.
static func brake_plan(spec: CarSpec, pedals: PedalLimits) -> BrakePlan:
	const DT := 1.0 / 120.0
	var gas := DriverInput.new(0.0, pedals.gas)
	var brake := DriverInput.new(0.0, -pedals.brake)
	var run_up: float = Parking.BRAKE_LANE.longest_run_up
	while true:
		var car := Car.new(spec)
		car.reset(Parking.BRAKE_LANE.start, Parking.BRAKE_LANE.y, 0.0)
		var plan := BrakePlan.new()
		plan.line = Parking.BRAKE_LANE.start + run_up
		var t := 0.0
		while car.x < plan.line and t < 30.0:
			car.update(DT, gas)
			t += DT
		plan.speed = car.vx
		var from := car.x
		t = 0.0
		while car.vx > 0.05 and t < 30.0:
			car.update(DT, brake)
			t += DT
		plan.distance = car.x - from
		# Etwas Luft: Wer an der Linie bremst, muss nicht voll bremsen.
		plan.box = plan.line + plan.distance * 1.3 + 0.2
		if plan.box <= Parking.BRAKE_LANE.last_box or run_up <= 3.0:
			return plan
		run_up -= 0.5
	return null
