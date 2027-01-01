## Fahrer, Sterne, Bestzeiten und Einstellungen. Aufbau der Daten wie in der bisherigen App, damit alte Stände lesbar bleiben.
class_name Store
extends RefCounted

## Früherer Name der App. Nicht ändern, sonst sind alle gespeicherten Daten weg.
const KEY := "rc-fahrtrainer"
const VERSION := 1
## Liste der Fahrer. Der erste benutzt weiter `KEY`, damit vorhandene Daten ohne Umbau erhalten bleiben.
const PROFILES_KEY := KEY + "/profiles"
const MAIN := "1"
const MAX_PROFILES := 8
const MAX_NAME := 16

## Daten des gewählten Fahrers, Schlüssel wie in `_empty`
var data: Dictionary
## Je Fahrer `id` (laufende Nummer) und `name` (leer, solange keiner eingegeben ist)
var profiles: Array[Dictionary] = [{"id": MAIN, "name": ""}]
var current := MAIN
var _storage: Backend
## Fahrer, deren Stand ein unbekanntes Format hat
var _foreign: Dictionary[String, bool] = {}
## Eingerichtete Fernsteuerungen gehören dem Gerät und gelten für alle Fahrer; sie stehen beim ersten.
var _main: Dictionary


## Ablage von Texten unter einem Schlüssel; diese hier nur im Arbeitsspeicher.
class Backend extends RefCounted:
	var items: Dictionary[String, String] = {}

	## Leer, wenn es den Schlüssel nicht gibt
	func get_item(key: String) -> String:
		return items.get(key, "")

	func set_item(key: String, value: String) -> void:
		items[key] = value

	func remove_item(key: String) -> void:
		items.erase(key)


static func _empty() -> Dictionary:
	return {
		"version": VERSION,
		# Schlüssel: Kennung des Geräts
		"calibrations": {},
		# Expo der Lenkung 0..0,8 je Gerät
		"expo": {},
		# Endpunkte 0,3..1 je Gerät für Lenkung, Gas und Bremse; was fehlt, steht auf 100 %
		"epa": {},
		# Eigene Werte einzelner Autos, Schlüssel `auto/gerät`; die anderen Autos benutzen `expo` und `epa`.
		"carSetups": {},
		# Sterne je Übung und Hilfestufe, Schlüssel `übung/hilfe`
		"stars": {},
		# Bestzeit je Strecke und Auto, Schlüssel `strecke/auto`
		"bestLaps": {},
		"settings": {
			# null = noch nicht gewählt, dann gilt die Sprache des Systems
			"language": null,
			"camera": "stand",
			# Alles stumm (Taste M); `sounds` bleibt dabei erhalten
			"muted": false,
			"sounds": {"voice": true, "signals": true, "car": true},
			"parkingHelp": "full", "raceHelp": "full", "raceTrack": "club",
			# Zuletzt gewähltes Auto; gilt auf Strecken, für die noch keins gewählt ist.
			"raceCar": "stock",
			"raceCars": {},
			"freePlace": "lot",
			"freeCars": {},
		},
	}


static func _key_of(id: String) -> String:
	return KEY if id == MAIN else KEY + "/" + id


## Liest JSON ohne Fehlermeldung; `null` bei unlesbarem Inhalt
static func _parse(text: String) -> Variant:
	var json := JSON.new()
	return json.data if json.parse(text) == OK else null


static func _write(value: Variant) -> String:
	return JSON.stringify(value, "", false, true)


func _init(storage: Backend) -> void:
	_storage = storage
	_load_profiles()
	_main = _load(MAIN)
	data = _open(current)


func _load_profiles() -> void:
	var saved: Variant = _parse(_storage.get_item(PROFILES_KEY))
	if not saved is Dictionary or not saved.get("list") is Array:
		return
	var list: Array[Dictionary] = []
	var has_main := false
	for p: Variant in saved.list:
		if p is Dictionary and p.get("id") is String and p.get("name") is String:
			list.append(p)
			has_main = has_main or p.id == MAIN
	if not has_main:
		list.push_front({"id": MAIN, "name": ""})
	profiles = list
	for p: Dictionary in list:
		if p.id is String and saved.get("current") is String and p.id == saved.current:
			current = p.id


func _save_profiles() -> void:
	_storage.set_item(PROFILES_KEY, _write({"current": current, "list": profiles}))


func _load(id: String) -> Dictionary:
	var base := _empty()
	var raw := _storage.get_item(_key_of(id))
	if raw.is_empty():
		return base
	var saved: Variant = _parse(raw)
	if saved == null:
		push_warning("Gespeicherter Stand ist nicht lesbar, es wird neu begonnen.")
		return base
	# Künftige Formate hier migrieren. Unbekanntes (die App war schon einmal neuer) bleibt unangetastet.
	if not saved is Dictionary or not (saved.get("version") is float or saved.get("version") is int) or saved.version != VERSION:
		_foreign[id] = true
		push_warning("Der gespeicherte Stand hat ein unbekanntes Format. Änderungen werden nicht gespeichert.")
		return base
	var settings: Dictionary = base.settings
	# Ältere Speicherstände kennen keine Sprache: Bis dahin war die App immer deutsch.
	settings.language = "de"
	if saved.get("settings") is Dictionary:
		settings.merge(saved.settings, true)
	base.merge(saved, true)
	base.settings = settings
	return base


func _open(id: String) -> Dictionary:
	if id == MAIN:
		return _main
	var own := _load(id)
	own.calibrations = _main.calibrations
	return own


## `change` bekommt die Daten und ändert sie; danach wird gespeichert.
func update(change: Callable) -> void:
	var before := _write(_main.calibrations)
	change.call(data)
	if not _foreign.has(current):
		_storage.set_item(_key_of(current), _write(data))
	_main.calibrations = data.calibrations
	if current != MAIN and _write(_main.calibrations) != before:
		_save_calibrations()


## Ergänzt nur die Fernsteuerungen: Den Stand des ersten Fahrers darf ein anderer nicht ersetzen, auch keinen mit unbekanntem Format.
func _save_calibrations() -> void:
	if _foreign.has(MAIN):
		return
	var stored: Variant = _parse(_storage.get_item(KEY))
	# Unlesbar: Da gibt es nichts zu bewahren.
	var out: Dictionary = stored if stored is Dictionary else _main.duplicate()
	out.calibrations = _main.calibrations
	_storage.set_item(KEY, _write(out))


func profile() -> Dictionary:
	for p: Dictionary in profiles:
		if p.id == current:
			return p
	return profiles[0]


## Der erste Fahrer lässt sich nicht löschen.
func removable() -> bool:
	return current != MAIN


func select_profile(id: String) -> void:
	if not profiles.any(func(p: Dictionary) -> bool: return p.id == id):
		return
	current = id
	data = _open(id)
	_save_profiles()


## Legt einen Fahrer an und wählt ihn. Er fängt von vorn an, nur die Sprache bleibt.
func add_profile(language: String) -> void:
	if profiles.size() >= MAX_PROFILES:
		return
	var next := 0
	for p: Dictionary in profiles:
		next = maxi(next, str(p.id).to_int())
	next += 1
	# Nummern mit Daten überspringen: War die Fahrerliste unlesbar, gehören sie noch jemandem.
	while _storage.get_item(_key_of(str(next))):
		next += 1
	current = str(next)
	profiles.append({"id": current, "name": ""})
	# Reste eines früheren Fahrers mit derselben Nummer dürfen nicht wieder auftauchen.
	data = _empty()
	data.calibrations = _main.calibrations
	update(func(d: Dictionary) -> void: d.settings.language = language)
	_save_profiles()


func rename_profile(name: String) -> void:
	profile().name = name.strip_edges().left(MAX_NAME)
	_save_profiles()


## Löscht den gewählten Fahrer mit allen Daten und wechselt zum ersten.
func remove_profile() -> void:
	if not removable():
		return
	var gone := current
	profiles = profiles.filter(func(p: Dictionary) -> bool: return p.id != gone)
	select_profile(MAIN)
	_storage.remove_item(_key_of(gone))
	_foreign.erase(gone)


## Alle Sterne eines Fahrers, auch wenn er gerade nicht gewählt ist
func stars_of(id: String) -> int:
	var sum := 0
	for n: float in (data if id == current else _load(id)).stars.values():
		sum += int(n)
	return sum


## Hersteller- und Gerätenummer aus der Kennung, sonst leer
static func _numbers(pad: String) -> String:
	var hit := RegEx.create_from_string("(?i)vendor: ?([0-9a-f]{4}) product: ?([0-9a-f]{4})").search(pad)
	return (hit.get_string(1) + hit.get_string(2)).to_lower() if hit and hit.get_string(1) != "0000" else ""


static func _same_device(a: String, b: String) -> bool:
	var x := _numbers(a)
	var y := _numbers(b)
	return x == y if x and y else GamepadInput.pad_name(a) == GamepadInput.pad_name(b)


## Schlüssel der Werte für ein Gerät, sonst leer. Die bisherige App benannte Geräte etwas anders, gemeint ist trotzdem dasselbe.
static func _find(values: Dictionary, pad: String, car: String = "") -> String:
	var start := car + "/" if car else ""
	if values.has(start + pad):
		return start + pad
	for key: String in values:
		if pad and key.begins_with(start) and _same_device(key.trim_prefix(start), pad):
			return key
	return ""


func has_own_setup(pad: String, car: String) -> bool:
	return _find(data.carSetups, pad, car) != ""


## Expo und EPA für ein Auto; ohne eigene Werte oder mit leerem `car` die gemeinsamen
func setup(pad: String, car: String = "") -> Setup:
	var out := Setup.new()
	if car and has_own_setup(pad, car):
		var own: Dictionary = data.carSetups[_find(data.carSetups, pad, car)]
		out.expo = own.expo
		out.epa = Epa.from_data(own.epa)
	else:
		out.expo = data.expo.get(_find(data.expo, pad), 0.0)
		out.epa = Epa.from_data(data.epa.get(_find(data.epa, pad), {}))
	return out


func save_setup(pad: String, car: String, values: Setup) -> void:
	update(func(d: Dictionary) -> void:
		if car:
			d.carSetups[car + "/" + pad] = {"expo": values.expo, "epa": values.epa.to_data()}
		else:
			d.expo[pad] = values.expo
			d.epa[pad] = values.epa.to_data())


## Das Auto benutzt wieder die gemeinsamen Werte.
func clear_setup(pad: String, car: String) -> void:
	update(func(d: Dictionary) -> void: 
		while _find(d.carSetups, pad, car):
			d.carSetups.erase(_find(d.carSetups, pad, car)))


## Speichert nur Verbesserungen.
func record_stars(lesson: String, help: String, stars: int) -> void:
	var key := lesson + "/" + help
	if stars > data.stars.get(key, 0):
		update(func(d: Dictionary) -> void: d.stars[key] = stars)


## Gibt true zurück, wenn es eine neue Bestzeit ist.
func record_lap(key: String, seconds: float) -> bool:
	if data.bestLaps.has(key) and data.bestLaps[key] <= seconds:
		return false
	update(func(d: Dictionary) -> void: d.bestLaps[key] = seconds)
	return true
