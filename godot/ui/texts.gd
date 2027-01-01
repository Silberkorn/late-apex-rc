class_name Texts
extends RefCounted

const SEVERITY := ["missed", "late", "snapped", "short", "ok", "clean"]


## Wie number in src/ui/dom.ts: feste Nachkommastellen und die Gruppierung der jeweiligen Sprache.
static func number(v: float, digits: int = 1) -> String:
	if is_nan(v):
		return "NaN"
	var prefix := "-" if v < 0.0 or (v == 0.0 and 1.0 / v < 0.0) else ""
	if is_inf(v):
		return prefix + "∞"
	# Intl rundet dezimal, bei genau der Hälfte vom Nullpunkt weg. Die Grenze
	# zurückrechnen, weil z. B. 1.005 * 100 knapp unter 100.5 liegt.
	var scale := pow(10.0, digits)
	var magnitude := absf(v)
	var units := floori(magnitude * scale)
	if magnitude >= (units + 0.5) / scale:
		units += 1
	var text := str(units).lpad(digits + 1, "0")
	var whole := text.left(text.length() - digits)
	var locale := I18n.locale()
	var group := "," if locale == "en-US" else ("\u202f" if locale == "fr-FR" else ".")
	if locale != "es-ES" or whole.length() > 4:
		for i: int in range(whole.length() - 3, 0, -3):
			whole = whole.insert(i, group)
	var decimal := "." if locale == "en-US" else ","
	return prefix + whole + (decimal + text.right(digits) if digits else "")


## Genau ein Satz: für ein Kind zählt nur der wichtigste Hinweis.
static func parking_advice(r: Dictionary) -> String:
	var s: Dictionary = I18n.t.spoken
	var worst := "ok"
	for verdict: String in SEVERITY:
		if r.scores.any(func(score: Dictionary) -> bool: return score.verdict == verdict):
			worst = verdict
			break
	if worst != "clean" and worst != "ok":
		return s.verdicts[worst]
	if r.lost:
		return s.lost
	if r.conesHit > 1:
		return I18n.format_text(s.cones, [r.conesHit])
	if not r.throughGate:
		return s.gate
	return s.verdicts[worst]


static func tip_text(r: Dictionary) -> String:
	var delta: Variant = r.get("brakeDelta")
	var meters := number(r.apexMiss if r.tip == "missedApex" else absf(delta if delta != null else 0.0))
	return I18n.format_text(I18n.t.race.tips[r.tip], [meters])


static func corner_name(id: String) -> String:
	return I18n.t.spoken.corners.get(id, id)


static func lap_time(seconds: float) -> String:
	return number(seconds, 2) + " s"
