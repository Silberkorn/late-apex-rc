## Gibt alle Ansagen aller Sprachen als JSON aus, für tools/stimme/erzeugen.sh.
extends SceneTree


func _init() -> void:
	var out := []
	for id: String in I18n.LANGUAGE_IDS:
		for text: String in Spoken.spoken_texts(id):
			out.append({"language": id, "key": Voice.voice_key(text), "text": text})
	print(JSON.stringify(out))
	quit()
