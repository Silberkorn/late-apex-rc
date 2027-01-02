extends Pruefung

const STIMME := "res://assets/stimme/"


func test_dateiname_haengt_nur_am_satz() -> void:
	gleich(Voice.voice_key("Links"), Voice.voice_key("Links"), "gleicher Satz")
	wahr(Voice.voice_key("Links") != Voice.voice_key("Rechts"), "anderer Satz")


func test_zu_jeder_ansage_genau_eine_aufnahme_und_keine_verwaisten() -> void:
	for id: String in I18n.LANGUAGE_IDS:
		var files := {}
		for file: String in DirAccess.get_files_at(STIMME + id):
			if file.ends_with(".mp3"):
				files[STIMME + id + "/" + file] = file.get_basename()
		var spoken := Spoken.spoken_texts(id)
		var recorded := Voice.recordings(id, files)
		gleich(recorded.size(), files.size(), id + " Anzahl Aufnahmen")
		var keys := {}
		for line: String in spoken:
			var key := Voice.voice_key(line)
			gleich(recorded.get(key), key, id + " Aufnahme für " + line)
			keys[key] = true
		gleich(keys.size(), spoken.size(), id + " eindeutige Dateinamen")
		for key: String in recorded:
			wahr(keys.has(key), id + " verwaiste Aufnahme " + key)
