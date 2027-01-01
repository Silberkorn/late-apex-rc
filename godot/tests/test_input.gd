## Expo, EPA und Einrichten der Fernsteuerung
extends Pruefung

const FRAME := 1.0 / 60.0


func test_werte_wie_im_original() -> void:
	var d: Dictionary = daten("eingabe")
	var epa := Epa.from_data(d.epa)
	for w: Array in d.applyExpo:
		nahe(Expo.apply_expo(w[0], w[1]), w[2], 1e-6, "applyExpo")
	for w: Array in d.undoExpo:
		nahe(Expo.undo_expo(w[0], w[1]), w[2], 1e-6, "undoExpo")
	for w: Array in d.stepExpo:
		gleich(Expo.step_expo(w[0], int(w[1])), w[2], "stepExpo")
	for w: Array in d.stepEpa:
		gleich(Epa.step_epa(w[0], int(w[1])), w[2], "stepEpa")
	for w: Array in d.applySteering:
		nahe(epa.apply_steering(w[0], w[1]), w[2], 1e-6, "applySteering")
	for w: Array in d.undoSteering:
		nahe(epa.undo_steering(w[0], w[1]), w[2], 1e-6, "undoSteering")
	for w: Array in d.applyTrigger:
		nahe(epa.apply_trigger(w[0]), w[1], 1e-6, "applyTrigger")
	var c := Calibration.new(d.calibration)
	for w: Array in d.applyCalibration:
		var i := c.apply(PackedFloat64Array(w[0]))
		aehnlich({"steer": i.steer, "throttle": i.throttle}, w[1], 1e-6, "applyCalibration %s" % [w[0]])


func test_einrichten_wie_im_original() -> void:
	var d: Dictionary = daten("eingabe").einrichten
	var w := CalibrationWizard.new()
	var verlauf := []
	var bild := 0
	for teil: Array in d.folge:
		for i: int in int(teil[1]):
			var vorher := w.step
			var still := w.throttle_silent()
			w.feed(PackedFloat64Array(teil[0]), FRAME)
			bild += 1
			if w.step != vorher:
				verlauf.append([bild, w.step])
			if w.throttle_silent() != still:
				verlauf.append([bild, "still" if w.throttle_silent() else "nicht mehr still"])
	aehnlich(verlauf, d.verlauf, 0.0, "Verlauf")
	aehnlich(w.result.to_data(), d.result, 1e-9, "Ergebnis")


func _calibrate(poses: Array) -> CalibrationWizard:
	var w := CalibrationWizard.new()
	for pose: Array in poses:
		for i: int in 60:
			w.feed(PackedFloat64Array(pose), FRAME)
	return w


func test_umgekehrte_achsen_und_kurze_bremse() -> void:
	var w := _calibrate([[0, 0.1, 0, -0.4], [0, 0.1, 0.8, -0.4], [0, 0.1, -0.7, -0.4], [0, 0.1, 0, -1], [0, 0.1, 0, -0.2]])
	gleich([w.result.steer.axis, w.result.throttle.axis], [2, 3], "Achsen")
	var i := w.result.apply([0, 0.1, 0.8, -1])
	gleich([i.steer, i.throttle], [-1.0, 1.0], "links und Vollgas")
	gleich(w.result.apply([0, 0.1, 0, -0.2]).throttle, -1.0, "Bremse")
	gleich(_calibrate([[0, 0], [-1, 0], [-0.9, 0], [0.1, 0]]).step, "right", "wartet auf die Gegenrichtung")


func test_wenig_gas_startet_trotzdem() -> void:
	var input := DriverInput.new(0, 0.2, NAN, 1)
	var parking := ParkingSession.new(Parking.build_lesson(Parking.LESSONS[0]), "full")
	gleich(parking.update(FRAME, input), [{"type": "start"}], "Parkplatz")
	var race := RaceSession.new(Circuit.build_circuit(Tracks.TRACKS.club, CarSpec.CARS.stock), CarSpec.CARS.stock)
	gleich(race.update(FRAME, input), [{"type": "start"}], "Rennen")
