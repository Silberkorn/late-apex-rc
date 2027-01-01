## Bausteine, aus denen alle Menüseiten bestehen
class_name MenuPage
extends RefCounted


## Ganze Seite auf hellem Grund; was nicht passt, lässt sich rollen. `kind` merkt sich, welche Seite es ist.
## `fixed`: Die Seite enthält selbst eine Liste zum Rollen.
static func page(kind: String, header: Control, parts: Array, gap: float = 20.8, fixed: bool = false) -> Control:
	var root := _root(kind)
	var ground := ColorRect.new()
	ground.color = Look.GROUND
	ground.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(ground)
	var body := Look.margin(Look.column(gap, [header] + parts), Look.PAGE, 24, Look.PAGE, 24)
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var holder: Control = body if fixed else scroller(body)
	holder.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(holder)
	return root


static func _root(kind: String) -> Control:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.set_meta("kind", kind)
	return root


static func scroller(body: Control) -> ScrollContainer:
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	# In langen Listen und kleinen Fenstern kann die Auswahl sonst außerhalb liegen.
	scroll.follow_focus = true
	# Schmaler Balken, der nur erscheint, wenn etwas nicht passt
	var bar := scroll.get_v_scroll_bar()
	bar.custom_minimum_size.x = 6
	for state: String in ["scroll", "scroll_focus"]:
		bar.add_theme_stylebox_override(state, StyleBoxEmpty.new())
	for state: String in ["grabber", "grabber_highlight", "grabber_pressed"]:
		bar.add_theme_stylebox_override(state, Look.flat(Look.EDGE, 3))
	scroll.add_child(body)
	return scroll


## Kopf jeder Seite. Wer fährt, steht überall da, damit keine Bestzeit beim Falschen landet.
static func header(title: String, back: Callable, driver: Dictionary = {}) -> Control:
	var parts: Array = [NavItem.button(I18n.t.common.back, back).back().with("back"), Look.middle(Look.label(title, 2.2, Look.SIGN))]
	if driver:
		parts.append_array([Look.spacer(), Look.middle(start_number(driver)), Look.middle(Look.label(profile_name(driver), 1.1, Look.SIGN_600))])
	return Look.row(19.2 if driver.is_empty() else 12.0, parts)


static func profile_name(p: Dictionary) -> String:
	return p.name if p.name else I18n.format_text(I18n.t.profiles.unnamed, [p.id])


## Startnummer wie im Rennen: Die erkennt auch, wer noch langsam liest.
static func start_number(p: Dictionary) -> Control:
	var l := Look.label(str(p.id), 1.35, Look.SIGN)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.set_meta("fest", true)
	var style := Look.flat(Color.WHITE, 3, 4.8, 0)
	style.border_color = Look.INK
	style.set_border_width_all(2)
	var box := Look.middle(Look.panel(style, l))
	box.custom_minimum_size = Vector2(33.6, 32)
	return box


static func key_cap(text: String, dark: bool = false) -> Control:
	var l := Look.label(text, 1.0, Look.SIGN_600, Color.WHITE if dark else Look.INK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var style := Look.flat(Color.TRANSPARENT if dark else Color.WHITE, 3, 6.4, 0)
	style.border_color = Look.DARK_EDGE if dark else Look.EDGE
	style.set_border_width_all(2)
	var box := Look.middle(Look.panel(style, l))
	box.custom_minimum_size.x = 27.2
	return box


static func actions(parts: Array) -> HFlowContainer:
	return Look.flow(19.2, parts)


static func sheet(child: Control, pad: float = 9.6) -> PanelContainer:
	return Look.panel(Look.flat(Look.SHEET, 4, pad, pad), child)


## Breite begrenzen, ohne bei kleinen Fenstern überzustehen
static func at_most(child: Control, width: float) -> Control:
	child.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var room := MarginContainer.new()
	room.mouse_filter = Control.MOUSE_FILTER_IGNORE
	room.add_child(child)
	room.resized.connect(func() -> void:
		var spare := maxi(0, roundi(room.size.x - width))
		if room.get_theme_constant("margin_right") != spare:
			room.add_theme_constant_override("margin_right", spare))
	return room


## Zeile, die zeigt, was gewählt ist, und zur Auswahlseite führt.
static func selection(key: String, legend: String, name: String, hint: String, open: Callable, picture: Control = null) -> NavItem:
	var words := Look.label(legend, 1.1, Look.SIGN_600, Look.INK_2)
	words.custom_minimum_size.x = 80
	words.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var value := Look.grow(Look.column(1.6, [Look.label(name, 1.4, Look.SIGN), Look.label(hint, 1.0, Look.TEXT, Look.INK_2, true)]))
	value.name = "Wert"
	var parts: Array = [Look.middle(words), Look.middle(value)]
	if picture:
		parts.append(Look.middle(picture))
	parts.append(Look.middle(Graphics.chevron()))
	var item := NavItem.new(Look.row(16, parts), 12.8, 8, 80)
	item.line = true
	item.key = key
	item.pressed.connect(open)
	return item


## Auswahl aus wenigen Knöpfen; der Hinweis zur gewählten Möglichkeit steht darunter.
## `texts`: je Möglichkeit `name` und `hint`
static func choice(key: String, legend: String, texts: Dictionary, selected: String, pick: Callable) -> Control:
	var words := Look.label(legend, 1.1, Look.SIGN_600, Look.INK_2)
	words.custom_minimum_size = Vector2(80, 41.6)
	words.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	words.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var buttons := Look.row(-2, [])
	for id: String in texts:
		var b := NavItem.button(texts[id].name, pick.bind(id)).with(key + "/" + id)
		b.chosen = id == selected
		b.add_theme_constant_override("margin_left", 10)
		b.add_theme_constant_override("margin_right", 12)
		b.cut_at = 0
		buttons.add_child(b)
	var hint := Look.label(texts[selected].hint, 1.0, Look.TEXT, Look.INK, true)
	hint.custom_minimum_size.y = 40
	return Look.column(0, [Look.hair(), Look.margin(Look.row(16, [words, Look.grow(Look.column(8, [buttons, hint]))]), 12.8, 14.4, 0, 8)])
