## Fahrer und Spielstände aus tests/storage.test.ts und tests/profiles.test.ts. Alles im Arbeitsspeicher oder in einem eigenen Ordner.
extends Pruefung

const PAD := "Beispielsender (Vendor: 0000 Product: 0000)"
const BEFORE := {"version": 1, "calibrations": {"A": {"any": 1}}, "expo": {"A": 0.3}, "epa": {"A": {"gas": 0.6}}, "stars": {"a/full": 3, "b/full": 2},
	"bestLaps": {"club/stock": 15}, "settings": {"language": "fr", "muted": true}}


func _memory(items: Dictionary = {}) -> Store.Backend:
	var b := Store.Backend.new()
	for k: String in items:
		b.items[k] = items[k] if items[k] is String else JSON.stringify(items[k])
	return b


func _json(b: Store.Backend, key: String) -> Variant:
	return JSON.parse_string(b.get_item(key))


func _teil(ist: Dictionary, soll: Dictionary, text: String) -> void:
	for k: String in soll:
		if soll[k] is Dictionary and not soll[k].is_empty():
			_teil(ist[k], soll[k], text + "." + k)
		else:
			aehnlich(ist[k], soll[k], 0.0, text + "." + k)


func test_spielstand_aus_0_2_2_wird_vollstaendig_gelesen() -> void:
	var soll: Dictionary = daten("spielstand")
	var store := Store.new(_memory(soll.speicher))
	gleich(store.profile().name, "Ben", "gewählter Fahrer")
	gleich([store.stars_of("1"), store.stars_of("2")], [int(soll.starsOf["1"]), int(soll.starsOf["2"])], "Sterne")
	store.select_profile("1")
	aehnlich(store.data, soll.speicher["rc-fahrtrainer"], 0.0, "alle Daten des ersten Fahrers")
	var own := store.setup(PAD, "club")
	reihe([own.expo, own.epa.left, own.epa.right, own.epa.gas], [0.35, 0.8, 0.8, 1], 0.0, "eigene Werte eines Autos")
	reihe([store.setup(PAD, "stock").expo, store.setup(PAD, "stock").epa.brake], [0.2, 0.5], 0.0, "gemeinsame Werte")
	wahr(not store.record_lap("club/stock", 15.5), "langsamer ist keine Bestzeit")
	wahr(store.record_lap("club/stock", 15.3), "schneller schon")


func test_aeltere_staende_und_ton() -> void:
	var s: Dictionary = Store.new(_memory({"rc-fahrtrainer": {"version": 1, "settings": {"muted": true}}})).data.settings
	gleich([s.muted, s.language, s.sounds], [true, "de", {"voice": true, "signals": true, "car": true}], "Stand aus 0.1.1")
	gleich(Store.new(_memory()).data.settings.language, null, "neu: Sprache des Systems")
	var old := Store.new(_memory({"rc-fahrtrainer": {"version": 1, "bestLaps": {"hall/club": 11.2}, "settings": {"raceCar": "club", "raceTrack": "hall"}}})).data
	gleich(Garage.pick_car(Tracks.TRACKS[old.settings.raceTrack].cars, old.settings.raceCars.get("hall"), old.settings.raceCar), "club", "Auto aus 0.1.2")


func test_fahrer_sind_getrennt_sender_gemeinsam() -> void:
	var b := _memory({"rc-fahrtrainer": BEFORE})
	var store := Store.new(b)
	_teil(store.data, BEFORE, "erster Fahrer")
	gleich(b.items.size(), 1, "nichts verändert")
	store.add_profile("es")
	store.rename_profile("  Zweiter  ")
	gleich([store.data.stars, store.data.expo, store.data.settings.language, store.data.settings.muted], [{}, {}, "es", false], "fängt von vorn an")
	store.record_stars("a", "full", 1)
	store.update(func(d: Dictionary) -> void: d.calibrations.B = {"any": 1})
	var again := Store.new(b)
	gleich(again.profile(), {"id": "2", "name": "Zweiter"}, "gemerkt")
	gleich([again.stars_of("1"), again.stars_of("2")], [5, 1], "Sterne getrennt")
	again.select_profile("1")
	_teil(again.data, {"stars": BEFORE.stars, "calibrations": {"A": {"any": 1}, "B": {"any": 1}}}, "erster Fahrer")
	_teil(_json(b, "rc-fahrtrainer"), {"version": 1, "stars": BEFORE.stars}, "auf der Platte")


func test_loeschen_und_grenzen() -> void:
	var b := _memory({"rc-fahrtrainer": BEFORE})
	var store := Store.new(b)
	store.remove_profile()
	gleich(store.profiles.size(), 1, "erster bleibt")
	store.add_profile("de")
	store.record_stars("a", "full", 3)
	store.remove_profile()
	gleich([store.current, b.items.has("rc-fahrtrainer/2")], ["1", false], "ganz gelöscht")
	store.add_profile("de")
	gleich(Store.new(b).data.stars, {}, "neuer Fahrer ohne alte Sterne")
	for i: int in 20:
		store.add_profile("de")
	gleich(store.profiles.size(), Store.MAX_PROFILES, "höchstens acht")
	store.rename_profile("x".repeat(99))
	gleich(store.profile().name.length(), Store.MAX_NAME, "Länge des Namens")


func test_beschaedigt_und_unbekannt() -> void:
	for list: String in ["{kaputt", "null", '{"list":[null,{"id":5}],"current":"9"}', "[]"]:
		var s := Store.new(_memory({"rc-fahrtrainer": BEFORE, "rc-fahrtrainer/profiles": list}))
		gleich([s.current, s.stars_of("1")], ["1", 5], "Liste " + list)
	gleich(Store.new(_memory({"rc-fahrtrainer": "{kaputt"})).data.stars, {}, "unlesbar")
	var newer := {"version": 2, "neu": true}
	var b := _memory({"rc-fahrtrainer": newer})
	var store := Store.new(b)
	store.record_stars("a", "full", 3)
	store.add_profile("de")
	store.update(func(d: Dictionary) -> void: d.calibrations.A = {"any": 1})
	aehnlich(_json(b, "rc-fahrtrainer"), newer, 0.0, "neueres Format bleibt")
	b = _memory({"rc-fahrtrainer": BEFORE, "rc-fahrtrainer/profiles": "{kaputt", "rc-fahrtrainer/2": BEFORE})
	store = Store.new(b)
	store.add_profile("de")
	gleich(store.profile().id, "3", "Nummer nicht doppelt")
	aehnlich(_json(b, "rc-fahrtrainer/2"), BEFORE, 0.0, "fremder Stand bleibt")


func test_expo_und_epa_je_auto() -> void:
	var b := _memory({"rc-fahrtrainer": BEFORE})
	var store := Store.new(b)
	var own := Setup.new(0.0)
	own.epa.left = 0.8
	store.save_setup("A", "stock", own)
	var again := Store.new(b)
	gleich([again.has_own_setup("A", "stock"), again.has_own_setup("A", "club"), again.has_own_setup("B", "stock")], [true, false, false], "nur dieses Auto")
	gleich([again.setup("A", "stock").expo, again.setup("A", "stock").epa.left], [0.0, 0.8], "eigene Werte")
	gleich([again.setup("A", "club").expo, again.setup("A").epa.gas], [0.3, 0.6], "gemeinsame Werte")
	again.clear_setup("A", "stock")
	gleich(again.setup("A", "stock").expo, 0.3, "wieder gemeinsam")
	again.add_profile("de")
	gleich(again.setup("A", "stock").expo, 0.0, "gehört zum Fahrer")


func test_ordner_auf_der_platte() -> void:
	var folder := OS.get_cache_dir().path_join("late-apex-test-%d" % OS.get_process_id())
	var store := Store.new(SaveFolder.new(folder))
	store.record_stars("a", "full", 2)
	store.add_profile("fr")
	store.record_lap("club/stock", 12.5)
	var again := Store.new(SaveFolder.new(folder))
	gleich([again.current, again.data.bestLaps["club/stock"], again.stars_of("1")], ["2", 12.5, 2], "nach dem Neustart")
	again.remove_profile()
	gleich(again.stars_of("1"), 2, "erster bleibt")
	gleich(DirAccess.get_files_at(folder).size(), 2, "keine Reste")
	for f: String in DirAccess.get_files_at(folder):
		DirAccess.remove_absolute(folder.path_join(f))
	DirAccess.remove_absolute(folder)


func test_update_hinweis() -> void:
	var tags := func(...names: Array) -> Array: return names.map(func(n: String) -> Dictionary: return {"tag_name": n})
	gleich(UpdateCheck.newer_version(tags.call("v0.1.2", "v0.1.10", "v0.1.9"), "0.1.2"), "0.1.10", "zweistellig")
	gleich(UpdateCheck.newer_version(tags.call("v1.0.0"), "0.9.9"), "1.0.0", "neue Hauptversion")
	gleich(UpdateCheck.newer_version(tags.call("v0.1.2", "v0.1.1"), "0.1.2"), "", "gleich oder älter")
	gleich(UpdateCheck.newer_version([{"tag_name": "v9.0.0", "draft": true}], "0.1.2"), "", "Entwurf")
	gleich(UpdateCheck.newer_version([null, {}, {"tag_name": "v9.0.0/../x"}, {"tag_name": 7}], "0.1.2"), "", "Unsinn")
	for answer: Variant in [null, {}, "x", {"message": "rate limit"}]:
		gleich(UpdateCheck.newer_version(answer, "0.1.2"), "", "Antwort %s" % answer)
	gleich(UpdateCheck.download_page("0.2.0"), "https://github.com/Silberkorn/late-apex-rc/releases/tag/v0.2.0", "eigene Seite")


## Echter Speicher einer Electron-App, in drei Läufen 300-mal überschrieben, mit gelöschten Schlüsseln, Umlauten und Sonderzeichen
const ALT := "res://tests/daten/alter-speicher"


func _leerer_ordner(name: String) -> String:
	var ordner := "user://pruefung-" + name
	for f: String in DirAccess.get_files_at(ordner) if DirAccess.dir_exists_absolute(ordner) else PackedStringArray():
		DirAccess.remove_absolute(ordner.path_join(f))
	return ordner


func test_alter_speicher_wird_gelesen() -> void:
	var items := LevelDb.local_storage(ALT)
	var keys := items.keys()
	keys.sort()
	gleich(keys, ["rc-fahrtrainer", "rc-fahrtrainer/2", "rc-fahrtrainer/profiles", "weg"], "Schlüssel, der gelöschte Fahrer 3 fehlt")
	var main: Dictionary = JSON.parse_string(items["rc-fahrtrainer"])
	gleich([main.bestLaps["club/stock"], main.stars.size()], [15.0, 12], "neuester Stand")
	gleich(JSON.parse_string(items["rc-fahrtrainer/profiles"]).list[1].name, "Zoë ★", "Sonderzeichen")
	gleich(LevelDb.local_storage("user://gibt-es-nicht"), {}, "kein Ordner")


func test_beschaedigter_speicher_bringt_nichts_zum_absturz() -> void:
	var ordner := _leerer_ordner("kaputt")
	DirAccess.make_dir_recursive_absolute(ordner)
	for name: String in DirAccess.get_files_at(ALT):
		var bytes := FileAccess.get_file_as_bytes(ALT.path_join(name))
		for schritt: int in range(3, bytes.size(), 41):
			for art: int in 2:
				var kaputt := bytes.slice(0, schritt) if art == 0 else bytes.duplicate()
				if art == 1:
					kaputt[schritt] = 255 - kaputt[schritt]
				var datei := FileAccess.open(ordner.path_join(name), FileAccess.WRITE)
				datei.store_buffer(kaputt)
				datei.close()
				LevelDb.local_storage(ordner)
	wahr(true, "durchgelaufen")


func test_gesperrte_datei_ergibt_keinen_halben_stand() -> void:
	# Rechte zum Sperren gibt es nur auf Mac und Linux.
	if OS.get_name() == "Windows":
		return
	var ordner := _leerer_ordner("gesperrt")
	DirAccess.make_dir_recursive_absolute(ordner)
	for name: String in DirAccess.get_files_at(ALT):
		DirAccess.copy_absolute(ALT.path_join(name), ordner.path_join(name))
	var gesperrt := ordner.path_join(Array(DirAccess.get_files_at(ordner)).filter(func(f: String) -> bool: return f.ends_with(".log"))[0])
	FileAccess.set_unix_permissions(gesperrt, 0)
	var folder := SaveFolder.new(_leerer_ordner("nach-sperre"))
	wahr(not folder.adopt(ordner), "nichts übernommen")
	FileAccess.set_unix_permissions(gesperrt, FileAccess.UNIX_READ_OWNER | FileAccess.UNIX_WRITE_OWNER)
	wahr(folder.adopt(ordner), "nächster Start klappt")


func test_snappy() -> void:
	# Beispiele: Text, Kopie mit Überlappung, zu weiter Rückgriff
	gleich(LevelDb.unsnap(PackedByteArray([3, 8, 97, 98, 99])).get_string_from_ascii(), "abc", "nur Text")
	gleich(LevelDb.unsnap(PackedByteArray([9, 4, 97, 98, 9, 2])), PackedByteArray(), "Länge stimmt nicht")
	gleich(LevelDb.unsnap(PackedByteArray([8, 4, 97, 98, 22, 2, 0])).get_string_from_ascii(), "abababab", "Kopie überlappt")
	gleich(LevelDb.unsnap(PackedByteArray([8, 4, 97, 98, 22, 9, 0])), PackedByteArray(), "Rückgriff vor den Anfang")


func test_uebernahme_aus_der_bisherigen_app() -> void:
	var folder := SaveFolder.new(_leerer_ordner("uebernahme"))
	wahr(folder.adopt(ALT), "übernommen")
	var store := Store.new(folder)
	gleich(store.profile().name, "Zoë ★", "gewählter Fahrer")
	store.select_profile("1")
	gleich([store.profile().name, store.data.bestLaps["club/stock"], store.data.calibrations], ["Jürgen", 15.0, {}], "Bestzeit bleibt, Sender neu einrichten")
	wahr(not folder.get_item("weg"), "fremde Schlüssel bleiben weg")
	store.record_stars("neu", "full", 3)
	folder = SaveFolder.new("user://pruefung-uebernahme")
	wahr(not folder.adopt(ALT), "nur beim ersten Mal")
	gleich(Store.new(folder).data.stars["neu/full"], 3.0, "neue Sterne bleiben")
	# Abbruch mitten in der Übernahme: Der nächste Start fängt sie von vorn an.
	FileAccess.open("user://pruefung-uebernahme/uebernahme-laeuft", FileAccess.WRITE).close()
	wahr(folder.adopt(ALT), "abgebrochene Übernahme beginnt neu")
	wahr(not folder.adopt(ALT), "danach ist sie fertig")


func test_expo_gehoert_zum_geraet_auch_bei_anderem_namen() -> void:
	var browser := "Beispielsender Extra (Vendor: 1209 Product: 4F54)"
	var store := Store.new(_memory({"rc-fahrtrainer": {"version": 1, "expo": {browser: 0.3}, "carSetups": {"club/" + browser: {"expo": 0.5, "epa": {"gas": 0.7}}}}}))
	var godot := "Beispielsender (Vendor: 1209 Product: 4f54)"
	reihe([store.setup(godot).expo, store.setup(godot, "club").expo, store.setup(godot, "club").epa.gas], [0.3, 0.5, 0.7], 0.0, "Expo und EPA desselben Geräts")
	gleich(store.setup("Anderer (Vendor: 1209 Product: 0001)").expo, 0.0, "anderes Gerät")
	store.clear_setup(godot, "club")
	wahr(not store.has_own_setup(godot, "club"), "eigene Werte gelöscht")


func test_ergebnis_der_update_suche() -> void:
	gleich(UpdateCheck.result([{"tag_name": "v0.3.0"}], "0.2.3"), {"state": "found", "version": "0.3.0"}, "neu")
	gleich(UpdateCheck.result([{"tag_name": "v0.2.3"}], "0.2.3"), {"state": "current"}, "aktuell")
	gleich(UpdateCheck.result(null, "0.2.3"), {"state": "failed"}, "keine Antwort")
	gleich(UpdateCheck.result({"message": "rate limit"}, "0.2.3"), {"state": "failed"}, "abgewiesen")
