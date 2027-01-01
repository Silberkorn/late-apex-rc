class_name Voice
extends RefCounted

# Godot kennt keine NFD-Normalisierung. Die Akzente der vier Sprachen fallen
# weg, die deutschen Umlaute werden wie im Original schon vorher umgeschrieben.
const PLAIN := {
	"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss",
	"à": "a", "á": "a", "â": "a", "ç": "c", "è": "e", "é": "e", "ê": "e", "ë": "e",
	"í": "i", "î": "i", "ï": "i", "ñ": "n", "ó": "o", "ô": "o", "ù": "u", "ú": "u", "û": "u",
}


static func voice_key(text: String) -> String:
	var key := ""
	var separator := false
	for c: String in text.to_lower():
		if c >= "\u0300" and c <= "\u036f":
			continue
		if PLAIN.has(c) or (c >= "a" and c <= "z") or (c >= "0" and c <= "9"):
			if separator:
				key += "-"
				separator = false
			key += PLAIN.get(c, c)
		else:
			separator = not key.is_empty()
	return key.left(60)


## Wie bei import.meta.glob ist files nach Pfad indiziert. Die Audiodaten liefert der Aufrufer.
static func recordings(language: String, files: Dictionary) -> Dictionary:
	var found := {}
	for path: String in files:
		if path.get_base_dir().get_file() == language and path.ends_with(".mp3"):
			found[path.get_file().get_basename()] = files[path]
	return found
