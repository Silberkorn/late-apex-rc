extends Pruefung


func test_alle_ansagen_und_dateinamen_wie_im_original() -> void:
	var soll: Dictionary = daten("texte")
	for id: String in soll:
		var spoken := Spoken.spoken_texts(id)
		var expected: Array = soll[id].ansagen
		gleich(spoken.size(), expected.size(), id + " Anzahl Ansagen")
		for i: int in mini(spoken.size(), expected.size()):
			gleich(spoken[i], expected[i][0], id + " Ansage " + str(i))
			gleich(Voice.voice_key(spoken[i]), expected[i][1], id + " Dateiname " + spoken[i])


func test_zu_jeder_ansage_genau_eine_aufnahme_und_keine_verwaisten() -> void:
	var soll: Dictionary = daten("texte")
	# Die Vergleichsdaten enthalten nur die Namen. Statt des Tons den Pfad durchreichen.
	var files := {}
	for id: String in soll:
		for key: String in soll[id].aufnahmen:
			var path := "voice/%s/%s.mp3" % [id, key]
			files[path] = path
	for id: String in I18n.LANGUAGE_IDS:
		var spoken := Spoken.spoken_texts(id)
		var recorded := Voice.recordings(id, files)
		gleich(recorded.size(), soll[id].aufnahmen.size(), id + " Anzahl Aufnahmen")
		var keys := {}
		for line: String in spoken:
			var key := Voice.voice_key(line)
			gleich(recorded.get(key), "voice/%s/%s.mp3" % [id, key], id + " Aufnahme für " + line)
			keys[key] = true
		gleich(keys.size(), spoken.size(), id + " eindeutige Dateinamen")
		for key: String in recorded:
			wahr(keys.has(key), id + " verwaiste Aufnahme " + key)
