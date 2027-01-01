extends Pruefung

const FRAME := 1.0 / 60.0


class Zustand extends RefCounted:
	var held := 0.0
	var since := NAN
	var snapped_back := false


func _run(id: String, hand: Callable) -> UnwindCoach:
	var lesson: Lesson = Parking.LESSONS.filter(func(l: Lesson) -> bool: return l.id == id)[0]
	var path := Parking.build_lesson(lesson).path
	var car := Car.new(CarSpec.CARS.trainer)
	var start := path.at(0)
	car.reset(start.x, start.y, start.heading, 1.5)
	var coach := UnwindCoach.new(path, 0.3)
	var s := 0.0
	var t := 0.0
	while t < 40.0 and s < path.length - 0.3 and not coach.done():
		var steer: float = hand.call(Autopilot.ideal_steer(car, path, s), t)
		car.update(FRAME, DriverInput.new(steer, Autopilot.hold_speed(car, 1.7)))
		s = path.project(car, s, 1.5).s
		coach.update(FRAME, s, car.heading, car.yaw_rate, car.speed(), steer)
		t += FRAME
	return coach


## Lenkt gut ein, reagiert beim Zurücklenken aber erst `delay` Sekunden später.
func _late(delay: float) -> Callable:
	var z := Zustand.new()
	return func(ideal: float, t: float) -> float:
		z.held = maxf(z.held, ideal)
		if z.held > 0.4 and ideal < z.held * 0.7:
			if is_nan(z.since):
				z.since = t
			if t - z.since < delay:
				return z.held
		return ideal


## Führt das Lenkrad ab dem richtigen Moment gleichmäßig in `seconds` von voll gehalten auf null.
func _return_in(seconds: float, counter: float = 0.0) -> Callable:
	var z := Zustand.new()
	return func(ideal: float, t: float) -> float:
		z.held = maxf(z.held, ideal)
		if z.held > 0.4 and ideal < z.held * 0.85 and is_nan(z.since):
			z.since = t
		if is_nan(z.since):
			return maxf(ideal, 0.0)
		var done := (t - z.since) / seconds
		if done < 1.0:
			return z.held * (1.0 - done)
		return -counter if t - z.since < seconds + 0.1 else 0.0


func test_guter_fahrer_bekommt_drei_sterne() -> void:
	for lesson: Lesson in Parking.LESSONS:
		var r := _run(lesson.id, func(ideal: float, _t: float) -> float: return ideal)
		gleich(r.scores.size(), r.corners.size(), lesson.id + " alle Kurven")
		gleich(r.stars(), 3, lesson.id)


func test_zu_spaet_und_gar_nicht() -> void:
	var late := _run("rechts", _late(0.9))
	gleich(late.scores[0].verdict, "late", "zu spät")
	gleich(late.stars(), 1, "ein Stern")
	gleich(_run("rechts", _late(99)).scores[0].verdict, "missed", "gar nicht")
	gleich(_run("rechts", func(ideal: float, _t: float) -> float: return minf(ideal, 0.18)).scores[0].verdict, "short", "zu wenig eingelenkt")


func test_zurueckschnappen() -> void:
	var z := Zustand.new()
	var r := _run("rechts", func(ideal: float, _t: float) -> float:
		z.held = maxf(z.held, ideal)
		if z.held > 0.4 and ideal < z.held * 0.75:
			z.snapped_back = true
		return 0.0 if z.snapped_back else maxf(ideal, 0.0))
	gleich(r.scores[0].verdict, "snapped", "losgelassen")
	gleich(r.stars(), 2, "zwei Sterne")
	for seconds: float in [0.05, 0.1]:
		gleich(_run("rechts", _return_in(seconds)).scores[0].verdict, "snapped", "Feder in %s s" % seconds)
	for seconds: float in [0.2, 0.25, 0.35]:
		wahr(_run("rechts", _return_in(seconds)).scores[0].verdict != "snapped", "geführt in %s s" % seconds)
	wahr(_run("rechts", _return_in(0.25, 0.35)).scores[0].verdict != "snapped", "kleine Korrektur erlaubt")
	gleich(_run("rechts", _return_in(0.25, 0.6)).scores[0].verdict, "snapped", "durchgeschwungen")
