## Spielt aufgezeichnete Eingaben nach und vergleicht das Auto zehnmal in der Sekunde mit dem Original.
extends Pruefung

const FRAME := 1.0 / 60.0
const JEDES := 6


## `schritt` bekommt Eingabe und Bild. `zusatz` liefert weitere Werte je Lage, `bis` ist das letzte vergleichbare Bild.
func spiele(car: Car, fahrt: Dictionary, schritt: Callable, text: String, zusatz: Callable = Callable(), bis: int = 1 << 30, runde: float = NAN) -> void:
	var spalten: Array = fahrt.spalten
	_lage(car, zusatz, spalten, fahrt.lagen[0], text, runde)
	var n := 0
	for e: Array in fahrt.eingaben:
		n += 1
		schritt.call(DriverInput.new(e[0], e[1]), n)
		if n % JEDES == 0 and n <= bis and not fehler:
			_lage(car, zusatz, spalten, fahrt.lagen[roundi(float(n) / JEDES)], text, runde)


func _lage(car: Car, zusatz: Callable, spalten: Array, soll: Array, text: String, runde: float) -> void:
	var ist: Array = [soll[0], car.x, car.y, car.heading, car.vx, car.vy, car.yaw_rate, car.steer_angle, car.z, car.pitch, car.roll, float(car.airborne), float(car.rolled_over)]
	if zusatz.is_valid():
		ist.append_array(zusatz.call())
	geprueft += 1
	for i: int in range(1, spalten.size()):
		if soll[i] == null:
			if is_finite(ist[i]):
				fehler.append("%s Bild %d: %s ist %s statt keiner Zahl" % [text, soll[0], spalten[i], ist[i]])
			continue
		var ab := absf(float(ist[i]) - float(soll[i]))
		# Um Start und Ziel darf der Ort eine ganze Runde daneben liegen.
		if spalten[i] == "s" and not is_nan(runde):
			ab = minf(ab, absf(ab - runde))
		if not ab <= (0.0 if spalten[i] in ["airborne", "rolledOver", "onTrack", "crashed", "dir", "laps"] else 0.001):
			fehler.append("%s Bild %d: %s ist %.6f statt %.6f" % [text, soll[0], spalten[i], ist[i], soll[i]])
			return


## Landungen und Stöße: `[bild, stärke]`
func stoesse(ist: Array, soll: Array, text: String) -> void:
	ereignisse(ist, soll, 3, 0.001, text)
