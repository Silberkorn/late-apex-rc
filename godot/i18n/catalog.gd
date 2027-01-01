# Erzeugt mit node tools/texte/erzeugen.mjs aus src/i18n.
extends RefCounted

const LANGUAGES := {
	"de": preload("de.gd").DATA,
	"en": preload("en.gd").DATA,
	"fr": preload("fr.gd").DATA,
	"es": preload("es.gd").DATA,
}
const MOST_CONES := 8
