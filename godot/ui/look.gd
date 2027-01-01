## Farben, Schriften und Maße. Orange ist die eigene Hand (Fokus, Zeiger, Verlust), Türkis das Ziel
## (Sollmarke, Ideallinie, Bestzeit). Gefüllt ist je Seite genau ein Feld: der Fokus.
class_name Look
extends RefCounted

const GROUND := Color("e3e9eb")
const SHEET := Color("f7f9f9")
const INK := Color("14232b")
const INK_2 := Color("43545d")
const EDGE := Color("6f818a")
const HAIR := Color("bcc8cd")
const GOAL := Color("086a7d")
const GOAL_LIGHT := Color("43c6da")
const IS := Color("d94f06")
const IS_LIGHT := Color("ff7d33")
const BRAKE := Color("c4261d")
const ROAD := Color("2b3c45")
const FIELD := Color(0.078, 0.137, 0.169, 0.88)
const DARK_EDGE := Color("7d9099")
const PALE := Color("c9d5da")
const STAR := Color("f6b21c")
## Neigung des Schnitts aus dem Logo
const CUT := 0.187
## Alle Größen sind in Einheiten zu 1/16 rem; das Fenster skaliert sie.
const REM := 16.0
const PAGE := 32.0

const FONTS := "res://assets/schrift/"
static var TEXT: Font = load(FONTS + "barlow-500-normal.woff2")
static var SIGN: Font = load(FONTS + "barlow-semi-condensed-700-normal.woff2")
static var SIGN_600: Font = load(FONTS + "barlow-semi-condensed-600-normal.woff2")
static var BRAND: Font = load(FONTS + "barlow-semi-condensed-700-italic.woff2")
static var BRAND_LIGHT: Font = load(FONTS + "barlow-semi-condensed-500-italic.woff2")
## Gleich breite Ziffern für Zeiten
static var FIGURES: Font = _tabular(SIGN)
static var FIGURES_600: Font = _tabular(SIGN_600)


static func _tabular(font: Font) -> FontVariation:
	var v := FontVariation.new()
	v.base_font = font
	v.opentype_features = {TextServerManager.get_primary_interface().name_to_tag("tnum"): 1}
	return v


## Skalierung, die im System eingestellt ist. Unter Windows verrät sie nur die Punktdichte, 96 entspricht 100 %.
static func screen_scale() -> float:
	var scale := DisplayServer.screen_get_scale()
	return maxf(scale, DisplayServer.screen_get_dpi() / 96.0) if OS.get_name() == "Windows" else scale


## Wächst mit dem Fenster, weil man mit dem Sender in der Hand weiter weg sitzt.
static func scale_for(size: Vector2, screen_scale: float) -> float:
	return clampf(minf(size.x * 0.015625, size.y * 0.0263), 16.0 * screen_scale, 30.0 * screen_scale) / REM


static func label(text: String, size: float, font: Font = TEXT, color: Color = INK, multiline: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font)
	l.add_theme_font_size_override("font_size", roundi(size * REM))
	l.add_theme_color_override("font_color", color)
	l.add_theme_constant_override("line_spacing", -2)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if multiline:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return l


## Text in gleichmäßig langen Zeilen von höchstens `width`. Ein Label, das selbst umbricht, kennt seine Höhe erst ein Bild später.
static func broken(text: String, size: float, font: Font, width: float) -> String:
	var wide := func(s: String) -> float: return font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, roundi(size * REM)).x
	var all: float = wide.call(text)
	if all <= width:
		return text
	var limit := minf(width, all / ceilf(all / width) * 1.12)
	var lines: PackedStringArray = [""]
	for word: String in text.split(" "):
		var longer := (lines[-1] + " " + word).strip_edges()
		if lines[-1] and wide.call(longer) > limit:
			lines.append(word)
		else:
			lines[-1] = longer
	return "\n".join(lines)


static func flat(color: Color, radius: int = 4, pad_x: float = 0.0, pad_y: float = 0.0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = color
	s.set_corner_radius_all(radius)
	s.content_margin_left = pad_x
	s.content_margin_right = pad_x
	s.content_margin_top = pad_y
	s.content_margin_bottom = pad_y
	return s


static func panel(style: StyleBox, child: Control) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", style)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(child)
	return p


static func _fill(box: Container, gap: float, children: Array) -> void:
	box.add_theme_constant_override("separation", roundi(gap))
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for c: Variant in children:
		if c is Node:
			box.add_child(c)


static func row(gap: float, children: Array) -> HBoxContainer:
	var b := HBoxContainer.new()
	_fill(b, gap, children)
	return b


static func column(gap: float, children: Array) -> VBoxContainer:
	var b := VBoxContainer.new()
	_fill(b, gap, children)
	return b


## Umbricht, wenn die Breite nicht reicht
static func flow(gap: float, children: Array) -> HFlowContainer:
	var b := HFlowContainer.new()
	b.add_theme_constant_override("h_separation", roundi(gap))
	b.add_theme_constant_override("v_separation", roundi(gap * 0.7))
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for c: Variant in children:
		if c is Node:
			b.add_child(c)
	return b


static func margin(child: Control, left: float, top: float, right: float, bottom: float) -> MarginContainer:
	var m := MarginContainer.new()
	m.add_theme_constant_override("margin_left", roundi(left))
	m.add_theme_constant_override("margin_top", roundi(top))
	m.add_theme_constant_override("margin_right", roundi(right))
	m.add_theme_constant_override("margin_bottom", roundi(bottom))
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_child(child)
	return m


static func spacer() -> Control:
	var c := Control.new()
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func hair(color: Color = HAIR, height: float = 2.0) -> ColorRect:
	var r := ColorRect.new()
	r.color = color
	r.custom_minimum_size.y = height
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


static func grow(c: Control, ratio: float = 1.0) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_stretch_ratio = ratio
	return c


static func tall(c: Control) -> Control:
	c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	return c


static func middle(c: Control) -> Control:
	c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return c
