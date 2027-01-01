## Sprache und Texte wie in src/i18n/index.ts. Schlüssel bleiben auch in Vorlagen unverändert.
class_name I18n
extends RefCounted

const LANGUAGES := preload("catalog.gd").LANGUAGES
static var LANGUAGE_IDS := LANGUAGES.keys()
static var language := "de"
static var t: Dictionary = LANGUAGES.de.messages


static func set_language(id: String) -> void:
	language = id
	t = LANGUAGES[id].messages


static func locale() -> String:
	return LANGUAGES[language].locale


static func preferred_language(wanted: PackedStringArray) -> String:
	for tag: String in wanted:
		var id := tag.to_lower().get_slice("-", 0)
		if id in LANGUAGE_IDS:
			return id
	return "en"


## Zwischen den Teilen steht je ein Wert. Ein eingesetzter Name selbst darf beliebige Zeichen enthalten.
static func format_text(template: Dictionary, values: Array = []) -> String:
	if template.has("one") and (values[0] is int or values[0] is float) and values[0] == 1:
		return template.one
	var parts: Array = template.parts
	var result: String = parts[0]
	for i: int in parts.size() - 1:
		var value: Variant = values[i]
		# Aus JSON kommen auch ganze Anzahlen als float, in JavaScript ohne .0.
		if value is float and value == floorf(value):
			value = int(value)
		result += str(value) + parts[i + 1]
	return result
