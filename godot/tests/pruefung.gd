## Grundlage jeder Testdatei. Jede Methode, die mit `test_` beginnt, ist ein Test.
class_name Pruefung
extends RefCounted

const DATEN := "res://tests/daten/"

var fehler: PackedStringArray = []
var geprueft := 0


func wahr(bedingung: bool, text: String) -> void:
	geprueft += 1
	if not bedingung:
		fehler.append(text)


func gleich(ist: Variant, soll: Variant, text: String) -> void:
	geprueft += 1
	# JSON kennt nur Kommazahlen: 3 und 3.0 sind hier dasselbe.
	var zahlen := (ist is int or ist is float) and (soll is int or soll is float)
	var passt: bool = (float(ist) == float(soll)) if zahlen else (typeof(ist) == typeof(soll) and ist == soll)
	if not passt:
		fehler.append("%s: %s statt %s" % [text, ist, soll])


func nahe(ist: float, soll: float, toleranz: float, text: String) -> void:
	geprueft += 1
	# So herum geschrieben, damit auch NaN auffällt.
	if not absf(ist - soll) <= toleranz:
		fehler.append("%s: %.9f statt %.9f (erlaubt %s)" % [text, ist, soll, toleranz])


## Vergleicht zwei Zahlenreihen und meldet nur die größte Abweichung. `null` im Soll steht für unendlich.
func reihe(ist: Variant, soll: Array, toleranz: float, text: String) -> void:
	geprueft += 1
	var anzahl: int = len(ist)
	if anzahl != soll.size():
		fehler.append("%s: %d Werte statt %d" % [text, anzahl, soll.size()])
		return
	var schlimmste := 0.0
	var stelle := -1
	for i: int in anzahl:
		var a: float = ist[i]
		var ab := 0.0 if soll[i] == null and not is_finite(a) else (INF if soll[i] == null else absf(a - float(soll[i])))
		if not ab <= toleranz and (stelle < 0 or not ab <= schlimmste):
			schlimmste = ab
			stelle = i
	if stelle >= 0:
		fehler.append("%s: Stelle %d ist %s statt %s (erlaubt %s)" % [text, stelle, ist[stelle], soll[stelle], toleranz])


## Vergleicht verschachtelte Daten aus `Dictionary`, `Array`, Zahlen und Texten. `null` im Soll passt zu NAN, INF und null.
func aehnlich(ist: Variant, soll: Variant, toleranz: float, text: String) -> void:
	geprueft += 1
	if not _aehnlich(ist, soll, toleranz):
		fehler.append("%s: %s statt %s" % [text, ist, soll])


## Gleiche Ereignisse in gleicher Reihenfolge. Jedes ist `[bild, ereignis]`; der Zeitpunkt darf um `bilder` abweichen.
## Mit `bis` (aus `sicherBis`) zählen nur die Ereignisse bis zu diesem Bild.
func ereignisse(alle_ist: Array, alle_soll: Array, bilder: int, toleranz: float, text: String, bis: int = -1) -> void:
	geprueft += 1
	var ist := alle_ist
	var soll := alle_soll
	if bis >= 0:
		soll = alle_soll.filter(func(e: Array) -> bool: return e[0] <= bis)
		# Nahe an der Grenze darf ein weiteres Ereignis knapp davor liegen.
		var rest := alle_ist.slice(soll.size()).filter(func(e: Array) -> bool: return e[0] <= bis - bilder)
		ist = alle_ist.slice(0, soll.size()) + rest
	for i: int in mini(ist.size(), soll.size()):
		if absi(int(ist[i][0]) - int(soll[i][0])) > bilder or not _aehnlich(ist[i][1], soll[i][1], toleranz):
			fehler.append("%s: Ereignis %d ist %s statt %s" % [text, i, ist[i], soll[i]])
			return
	if ist.size() != soll.size():
		fehler.append("%s: %d Ereignisse statt %d" % [text, ist.size(), soll.size()])


func _aehnlich(a: Variant, b: Variant, toleranz: float) -> bool:
	if (a is int or a is float) and (b is int or b is float):
		return absf(float(a) - float(b)) <= toleranz
	if b == null:
		return a == null or (a is float and not is_finite(a))
	if typeof(a) != typeof(b):
		return false
	if b is Dictionary:
		var da: Dictionary = a
		var db: Dictionary = b
		if da.size() != db.size():
			return false
		for k: Variant in db:
			if not da.has(k) or not _aehnlich(da[k], db[k], toleranz):
				return false
		return true
	if b is Array:
		var aa: Array = a
		var ab: Array = b
		if aa.size() != ab.size():
			return false
		for i: int in ab.size():
			if not _aehnlich(aa[i], ab[i], toleranz):
				return false
		return true
	return a == b


## Vergleichsdaten aus dem Original, erzeugt von tools/godot/erzeugen.mjs.
func daten(name: String) -> Variant:
	var text := FileAccess.get_file_as_string(DATEN + name + ".json")
	var inhalt: Variant = JSON.parse_string(text) if text else null
	# Zählt nicht als Prüfung: Wer nur lädt, hat noch nichts geprüft.
	if inhalt == null:
		fehler.append("Vergleichsdaten „%s“ fehlen oder sind unlesbar" % name)
	return inhalt
