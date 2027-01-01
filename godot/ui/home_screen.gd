## Startseite: Liste links, rechts bleibt die Strecke frei.
class_name HomeScreen
extends Control

var _panel: Control
var _radio := Look.label("", 1.0, Look.TEXT, Color.WHITE, true)
var _update_text := Look.label("", 1.0, Look.SIGN_600)
var _update: NavItem


## `race`: gewählte Strecke und Bestzeit. `go`: Aufruf je Eintrag
func _init(driver: Dictionary, stars: int, race: String, go: Dictionary) -> void:
	var t: Dictionary = I18n.t
	set_anchors_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	set_meta("kind", "home")
	draw.connect(_draw_panel)
	resized.connect(_fit)

	var icon := TextureRect.new()
	icon.texture = load("res://assets/icon.png")
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.texture_filter = TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	icon.custom_minimum_size = Vector2(48, 48)
	var brand := Look.row(11.2, [icon, Look.row(0, [Look.label("LateApex", 2.0, Look.BRAND), Look.label("RC", 2.0, Look.BRAND_LIGHT)])])

	var side := GridContainer.new()
	side.columns = 2
	side.mouse_filter = MOUSE_FILTER_IGNORE
	side.add_theme_constant_override("h_separation", 10)
	side.add_theme_constant_override("v_separation", 10)
	side.add_child(NavItem.button(t.sound.title, go.sound).with("sound"))
	side.add_child(NavItem.button(t.expo.title, go.expo).with("expo"))
	# Die Weltkugel findet man auch in einer fremden Sprache wieder.
	var language := NavItem.new(Look.row(9.6, [Look.middle(Graphics.globe()), Look.label(t.common.language, 1.1, Look.SIGN_600)])).with("language")
	language.pressed.connect(go.language)
	side.add_child(language)
	side.add_child(NavItem.button(t.radio.setUp, go.calibrate).with("calibrate"))
	side.add_child(NavItem.button(t.controls.title, go.controls).with("controls"))
	for c: Control in side.get_children():
		c.size_flags_horizontal = SIZE_FILL

	var who := NavItem.new(Look.row(9.6, [MenuPage.start_number(driver), Look.middle(Look.label(MenuPage.profile_name(driver), 1.1, Look.SIGN_600)), Look.middle(Graphics.chevron())]), 12, 6).with("driver")
	who.pressed.connect(go.driver)
	who.set_anchors_and_offsets_preset(PRESET_TOP_RIGHT)
	who.grow_horizontal = GROW_DIRECTION_BEGIN
	who.offset_left = -Look.PAGE
	who.offset_right = -Look.PAGE
	who.offset_top = 24
	add_child(who)

	_update = NavItem.new(Look.middle(_update_text), 12.8, 3.2, 33.6).with("update")
	_update.pressed.connect(go.update)
	_update.set_anchors_and_offsets_preset(PRESET_TOP_RIGHT)
	_update.grow_horizontal = GROW_DIRECTION_BEGIN
	_update.offset_left = -Look.PAGE
	_update.offset_right = -Look.PAGE
	_update.offset_top = 80
	add_child(_update)

	_panel = MenuPage.scroller(Look.grow(Look.column(0, [
		Look.margin(brand, Look.PAGE, 24, 0, 20.8),
		_main("parking", t.home.parking, t.home.parkingHint, I18n.format_text(t.profiles.stars, [stars]), go.parking, 64),
		_main("race", t.home.race, t.home.raceHint, race, go.race, 88),
		Look.margin(Look.column(22.4, [Look.hair(), side]), Look.PAGE, 16, 130, 16),
	])))
	add_child(_panel)

	_radio.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	var style := Look.flat(Look.INK, 0, Look.PAGE, 4.8)
	var foot := Look.panel(style, Look.row(32, [_radio]))
	foot.custom_minimum_size.y = 44.8
	foot.set_anchors_and_offsets_preset(PRESET_BOTTOM_WIDE)
	foot.grow_vertical = GROW_DIRECTION_BEGIN
	foot.resized.connect(_fit)
	foot.name = "Fuss"
	add_child(foot)


func _main(key: String, title: String, hint: String, state: String, open: Callable, inset: float) -> Control:
	var item := NavItem.new(Look.column(2.4, [Look.label(title, 2.2, Look.SIGN), Look.label(hint, 1.1, Look.TEXT, Look.INK_2), Look.label(state, 1.1, Look.FIGURES_600)]), Look.PAGE, 16, 0)
	item.bare = true
	item.key = key
	item.pressed.connect(open)
	return Look.margin(item, 0, 0, inset, 0)


func _width() -> float:
	return minf(size.x * 0.595, 608.0)


func _fit() -> void:
	_panel.position = Vector2.ZERO
	_panel.size = Vector2(_width(), size.y - (get_node("Fuss") as Control).size.y)
	queue_redraw()


func _draw_panel() -> void:
	var w := _width()
	var lean := Look.CUT * size.y
	draw_colored_polygon([Vector2.ZERO, Vector2(w, 0), Vector2(w - lean, size.y), Vector2(0, size.y)], Color.WHITE)
	draw_colored_polygon([Vector2.ZERO, Vector2(w - 6.4, 0), Vector2(w - 6.4 - lean, size.y), Vector2(0, size.y)], Look.GROUND)


## Anteil der Fensterbreite, den die schräge Fläche auf halber Höhe verdeckt
func covered() -> float:
	return clampf((_width() - Look.CUT * size.y / 2.0) / maxf(size.x, 1.0), 0.0, 0.9)


func show_radio(text: String) -> void:
	if _radio.text != text:
		_radio.text = text



## Der Knopf sagt selbst, wie die Suche ausging; bei einer neuen Version führt er zum Download.
## `update`: `state` und bei `found` auch `version`
func show_update(update: Dictionary, current: String) -> void:
	var texts: Dictionary = I18n.t.home.update
	var found: bool = update.state == "found"
	match update.state:
		"found":
			_update_text.text = I18n.format_text(texts.found, [update.version])
		"current":
			_update_text.text = I18n.format_text(texts.current, [current])
		_:
			_update_text.text = texts[update.state]
	_update.chosen = found
	_update.queue_redraw()
