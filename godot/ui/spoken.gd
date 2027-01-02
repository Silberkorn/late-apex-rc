class_name Spoken
extends RefCounted

## Alle Ansagen in Reihenfolge, jede nur beim ersten Vorkommen.
static func spoken_texts(language: String) -> Array:
	var s: Dictionary = I18n.LANGUAGES[language].messages.spoken
	var lines: Array = [s.left, s.right, s.unwind]
	lines.append_array(s.intros.values())
	lines.append_array(s.verdicts.values())
	lines.append_array(s.brakeLane.values())
	lines.append_array([s.lost, s.gate])
	for hit: int in range(2, _most_cones() + 1):
		lines.append(I18n.format_text(s.cones, [hit]))
	lines.append_array(s.corners.values())
	lines.append_array(s.tips.values())
	var unique := {}
	for line: String in lines:
		unique[line] = true
	return unique.keys()


## So viele Pylonen können in einer Übung höchstens umfallen.
static func _most_cones() -> int:
	var most := 0
	for l: Lesson in Parking.LESSONS:
		most = maxi(most, Parking.build_lesson(l).cones.size())
	return most
