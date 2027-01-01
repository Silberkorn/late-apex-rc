## Liest aus der Antwort von GitHub, ob es eine neuere Version gibt.
class_name UpdateCheck
extends RefCounted

const REPO := "Silberkorn/late-apex-rc"
## Nicht „/latest“: Das übergeht Vorabversionen, und bisher gibt es nur solche.
const RELEASES := "https://api.github.com/repos/" + REPO + "/releases?per_page=20"
const TIMEOUT := 6.0


## Drei Zahlen oder leer
static func _parse(tag: Variant) -> PackedInt64Array:
	if not tag is String:
		return []
	var m := RegEx.create_from_string("^v?([0-9]+)\\.([0-9]+)\\.([0-9]+)$").search(tag)
	return PackedInt64Array([m.get_string(1).to_int(), m.get_string(2).to_int(), m.get_string(3).to_int()]) if m else PackedInt64Array()


static func _newer(a: PackedInt64Array, b: PackedInt64Array) -> bool:
	for i: int in 3:
		if a[i] != b[i]:
			return a[i] > b[i]
	return false


## Neueste Version aus der Antwort, falls sie neuer ist als `current`, sonst leer
static func newer_version(releases: Variant, current: String) -> String:
	var best := _parse(current)
	var found := false
	if best.is_empty() or not releases is Array:
		return ""
	for r: Variant in releases:
		if not r is Dictionary or r.get("draft", false):
			continue
		var v := _parse(r.get("tag_name"))
		if not v.is_empty() and _newer(v, best):
			best = v
			found = true
	return "%d.%d.%d" % [best[0], best[1], best[2]] if found else ""


## Ergebnis einer Anfrage: `current`, `failed` oder `found` mit `version`. `releases` ist null, wenn nichts Brauchbares kam.
static func result(releases: Variant, current: String) -> Dictionary:
	if not releases is Array:
		return {"state": "failed"}
	var version := newer_version(releases, current)
	return {"state": "found", "version": version} if version else {"state": "current"}


## Aus der geprüften Nummer gebaut statt aus der Antwort übernommen, damit nie eine fremde Adresse aufgeht.
static func download_page(version: String) -> String:
	return "https://github.com/%s/releases/tag/v%s" % [REPO, version]
