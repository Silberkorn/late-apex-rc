class_name Spoken
extends RefCounted

# Wie in src/ui/spoken.ts aus den Übungen berechnet, hier beim Übertragen der Texte.
const MOST_CONES := preload("res://i18n/catalog.gd").MOST_CONES


## Alle Ansagen in Reihenfolge, jede nur beim ersten Vorkommen.
static func spoken_texts(language: String) -> Array:
	var s: Dictionary = I18n.LANGUAGES[language].messages.spoken
	var lines: Array = [s.left, s.right, s.unwind]
	lines.append_array(s.intros.values())
	lines.append_array(s.verdicts.values())
	lines.append_array(s.brakeLane.values())
	lines.append_array([s.lost, s.gate])
	for hit: int in range(2, MOST_CONES + 1):
		lines.append(I18n.format_text(s.cones, [hit]))
	lines.append_array(s.corners.values())
	lines.append_array(s.tips.values())
	var unique := {}
	for line: String in lines:
		unique[line] = true
	return unique.keys()
