extends Pruefung


func test_benennt_jede_uebung_jede_kurve_und_jede_strecke() -> void:
	var lessons: Array = daten("parkplatz").lessons
	var tracks := {}
	for file: String in DirAccess.get_files_at(DATEN):
		if file.begins_with("strecke-") and file.ends_with(".json"):
			var track := file.get_basename().trim_prefix("strecke-")
			var cars: Dictionary = daten(file.get_basename()).autos
			tracks[track] = cars.values()[0].corners
	wahr(not tracks.is_empty(), "Strecken vorhanden")
	for id: String in I18n.LANGUAGE_IDS:
		var messages: Dictionary = I18n.LANGUAGES[id].messages
		for lesson: Dictionary in lessons:
			wahr(not messages.parking.lessons.get(lesson.id, "").is_empty(), id + " Übung " + lesson.id)
			wahr(not messages.spoken.intros.get(lesson.id, "").is_empty(), id + " Intro " + lesson.id)
		for track: String in tracks:
			for corner: Dictionary in tracks[track]:
				wahr(not messages.spoken.corners.get(corner.id, "").is_empty(), id + " Kurve " + corner.id)
			wahr(not messages.race.tracks.get(track, "").is_empty(), id + " Strecke " + track)
			wahr(not messages.race.trackHints.get(track, "").is_empty(), id + " Hinweis " + track)


func test_setzt_namen_und_zahlen_ein() -> void:
	for id: String in I18n.LANGUAGE_IDS:
		var messages: Dictionary = I18n.LANGUAGES[id].messages
		wahr(I18n.format_text(messages.home.ready, ["Pad X"]).contains("Pad X"), id + " Sender")
		var lap := I18n.format_text(messages.race.lapOf, [2, 5])
		wahr(lap.find("2") >= 0 and lap.find("5") > lap.find("2"), id + " Runde")
		wahr(I18n.format_text(messages.race.tips.brakeLate, ["1,5"]).contains("1,5"), id + " Abstand")
		wahr(I18n.format_text(messages.spoken.cones, [3]).begins_with("3 "), id + " Pylonen")


func _flat(value: Variant, path: String, result: Dictionary) -> void:
	if value is String or (value is Dictionary and value.has("parts")):
		result[path] = value
	elif value is Array:
		for i: int in value.size():
			_flat(value[i], path + "." + str(i), result)
	else:
		for key: String in value:
			_flat(value[key], key if path.is_empty() else path + "." + key, result)


func test_gleiche_schluessel_und_keine_deutschen_saetze_in_uebersetzungen() -> void:
	var german := {}
	_flat(I18n.LANGUAGES.de.messages, "", german)
	for id: String in I18n.LANGUAGE_IDS:
		if id == "de":
			continue
		var flat := {}
		_flat(I18n.LANGUAGES[id].messages, "", flat)
		gleich(flat.size(), german.size(), id + " Anzahl Schlüssel")
		for path: String in flat:
			wahr(german.has(path), id + " " + path)
			var value: Variant = flat[path]
			if value is String and value.contains(" "):
				wahr(value != german.get(path), id + " deutscher Satz bei " + path)


func test_wechselt_texte_und_zahlenformat_gemeinsam() -> void:
	var late := {"tip": "brakeLate", "brakeDelta": 1.5, "apexMiss": 0}
	gleich(Texts.tip_text(late), "1,5 m zu spät gebremst", "Deutsch")
	I18n.set_language("en")
	gleich(I18n.language, "en", "Sprache")
	gleich(I18n.t.common.back, "Back", "Zurück")
	gleich(Texts.tip_text(late), "braked 1.5 m too late", "Englisch")
	gleich(Texts.lap_time(16.42), "16.42 s", "Zeit")
	I18n.set_language("de")


func test_erste_unterstuetzte_systemsprache_sonst_englisch() -> void:
	gleich(I18n.preferred_language(["it-IT", "fr-CA", "de"]), "fr", "erste unterstützte")
	gleich(I18n.preferred_language(["es-MX"]), "es", "Spanisch")
	gleich(I18n.preferred_language(["ja"]), "en", "Ersatz")
	gleich(I18n.preferred_language(["DE-at"]), "de", "Großschreibung")


func test_alle_texte_und_vorlagen_wie_im_original() -> void:
	var soll: Dictionary = daten("texte")
	gleich(I18n.LANGUAGE_IDS, soll.keys(), "Sprachen")
	for id: String in soll:
		I18n.set_language(id)
		gleich(I18n.locale(), soll[id].locale, id + " locale")
		var flat := {}
		_flat(I18n.t, "", flat)
		var texte: Dictionary = soll[id].texte
		gleich(flat.size(), texte.size(), id + " Anzahl Texte")
		for path: String in texte:
			var ort := id + " " + path
			var expected: Variant = texte[path]
			if expected is String:
				gleich(flat.get(path), expected, ort)
			else:
				var template: Dictionary = flat[path]
				gleich(template.parts.size() - 1, expected.werte, ort + " Stellen")
				for pair: Array in expected.beispiele:
					gleich(I18n.format_text(template, pair[0]), pair[1], ort + " " + str(pair[0]))
				gleich(I18n.format_text(template, ["A", "B", "C"]), expected.beispielText, ort + " Text")
	I18n.set_language("de")


func test_zahlen_zeiten_und_hinweise_wie_im_original() -> void:
	var soll: Dictionary = daten("texte")
	for id: String in soll:
		I18n.set_language(id)
		var cases: Dictionary = soll[id].saetze
		for pair: Array in cases.number:
			gleich(Texts.number(pair[0], int(pair[1])), pair[2], id + " Zahl " + str(pair[0]))
		for pair: Array in cases.lapTime:
			gleich(Texts.lap_time(pair[0]), pair[1], id + " Zeit " + str(pair[0]))
		for pair: Array in cases.tipText:
			gleich(Texts.tip_text(pair[0]), pair[1], id + " Tipp " + str(pair[0]))
		for pair: Array in cases.parkingAdvice:
			gleich(Texts.parking_advice(pair[0]), pair[1], id + " Rat " + str(pair[0]))
		for corner: String in I18n.t.spoken.corners:
			gleich(Texts.corner_name(corner), soll[id].texte["spoken.corners." + corner], id + " " + corner)
		gleich(Texts.corner_name("xyz"), "xyz", id + " unbekannte Kurve")
	I18n.set_language("de")


# Bis C5 vorliegt: nur der hier benötigte Ausschnitt von Store.load aus src/core/storage.ts.
# Beim Zusammenführen die drei Fälle mit dem echten Store und Speicher im Arbeitsspeicher verbinden.
class StoreStandIn:
	var data := {"bestLaps": {}, "settings": {"language": null, "raceTrack": "club", "raceCar": "stock"}}

	func _init(saved: Variant) -> void:
		if saved == null:
			return
		var loaded: Dictionary = JSON.parse_string(saved)
		var settings: Dictionary = data.settings
		settings.language = "de"
		settings.merge(loaded.get("settings", {}), true)
		data.merge(loaded, true)
		data.settings = settings


func test_aeltere_spielstaende_bleiben_deutsch() -> void:
	var before := JSON.stringify({"version": 1, "settings": {"muted": true}})
	var settings: Dictionary = StoreStandIn.new(before).data.settings
	gleich(settings.language, "de", "Sprache")
	gleich(settings.muted, true, "Stumm")


func test_ergaenzt_die_streckenwahl_in_aelteren_spielstaenden() -> void:
	var before := JSON.stringify({"version": 1, "bestLaps": {"club/stock": 15.97}, "settings": {"raceCar": "club"}})
	var data := StoreStandIn.new(before).data
	nahe(data.bestLaps["club/stock"], 15.97, 0.000001, "Bestzeit")
	gleich(data.settings.raceCar, "club", "Auto")
	gleich(data.settings.raceTrack, "club", "Strecke")


func test_sprache_bei_neuen_nutzern_noch_offen() -> void:
	gleich(StoreStandIn.new(null).data.settings.language, null, "Sprache")
