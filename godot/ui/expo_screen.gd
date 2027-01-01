## Expo und EPA, eine Zeile je Wert wie am Sender: Gas öffnet sie, das Lenkrad ändert den Wert.
## Mit der Maus gehen die Tasten − und +.
class_name ExpoScreen
extends RefCounted

var root: Control
var _setup: Setup
var _car: String
var _go: Dictionary
var _graph: Drawing
var _about := Look.label("", 1.0, Look.TEXT, Look.INK, true)
var _scope: NavItem
var _reset: NavItem


## `car`: leer = alle Autos ohne eigene Werte. `go`: change(setup), scope, reset, back
func _init(pad: String, car: String, own: bool, setup: Setup, go: Dictionary) -> void:
	var t: Dictionary = I18n.t.expo
	_setup = setup
	_car = car
	_go = go
	_graph = Graphics.expo_graph(setup)
	_graph.custom_minimum_size = Vector2(200, 300)
	_about.custom_minimum_size.y = 84
	var hint: String = t.allCarsHint if car == "" else t.own if own else t.shared
	_scope = MenuPage.selection("scope", t.scope, Pickers.car_name(car) if car else str(t.allCars), hint, go.scope, CarPicture.new(car, Vector2(104, 62)) if car else null)
	_reset = NavItem.button(t.reset, go.reset).with("reset")
	_reset.visible = own
	var rows := Look.column(0, [_scope, _row("expo", t.expo), _row("left", t.epaLeft), _row("right", t.epaRight), _row("gas", t.epaGas), _row("brake", t.epaBrake), Look.hair()])
	_explain("expo")
	root = MenuPage.page("expo", MenuPage.header(t.title, go.back), [Look.row(40, [
		Look.grow(Look.column(16, [rows, Look.label(t.edit, 1.0, Look.TEXT, Look.INK_2, true), MenuPage.actions([NavItem.button(I18n.t.common.done, go.back).first(), _reset])])),
		Look.grow(Look.column(16, [MenuPage.sheet(_graph), _about, Look.label(I18n.format_text(t.note, [pad]), 1.0, Look.TEXT, Look.INK_2, true)])),
	])])


func _value(key: String) -> float:
	return _setup.expo if key == "expo" else _setup.epa.get(key)


func _explain(key: String) -> void:
	var t: Dictionary = I18n.t.expo
	if key == "expo":
		var effect: String = t.off if _setup.expo == 0.0 else I18n.format_text(t.effect, [Texts.number(Expo.apply_expo(0.5, _setup.expo) * 100.0, 0)])
		_about.text = "%s %s" % [t.lead, effect]
	else:
		_about.text = t.epaLead if key in ["left", "right"] else t.epaPedals


func _row(key: String, title: String) -> NavItem:
	var name := Look.middle(Look.label(title, 1.1, Look.SIGN_600))
	name.custom_minimum_size.x = 112
	var row := Look.row(9.6, [name])
	var item := NavItem.new(row, 12.8, 4, 52.8)
	item.line = true
	# Platz für den Schnitt neben der Taste +
	item.add_theme_constant_override("margin_right", 34)
	item.editable = true
	item.key = key
	var bar := Control.new()
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.custom_minimum_size.y = 8
	bar.draw.connect(func() -> void:
		var lit := item.has_focus()
		bar.draw_rect(Rect2(Vector2.ZERO, bar.size), Look.INK_2 if lit else Look.HAIR)
		bar.draw_rect(Rect2(0, 0, bar.size.x * _value(key), bar.size.y), Look.IS_LIGHT if item.editing else Look.GOAL_LIGHT if lit else Look.GOAL))
	row.add_child(Look.middle(Look.grow(bar)))
	var percent := Drawing.new(Rect2(0, 0, 68, 30), func(d: Drawing) -> void:
		if item.editing:
			d.draw_rect(Rect2(0, 0, 68, 30), Look.IS_LIGHT)
		d.draw_string(Look.FIGURES, Vector2(0, 23), Texts.number(_value(key) * 100.0, 0) + "\u00a0%", HORIZONTAL_ALIGNMENT_CENTER, 68, 22, Look.INK if item.editing else d.ink()), Vector2(68, 30))
	row.add_child(_step(item, "−", -1))
	row.add_child(Look.middle(percent))
	row.add_child(_step(item, "+", 1))
	item.draw.connect(bar.queue_redraw)
	item.focus_entered.connect(_explain.bind(key))
	item.adjusted.connect(func(direction: int) -> void:
		if key == "expo":
			_setup.expo = Expo.step_expo(_setup.expo, direction)
		else:
			_setup.epa.set(key, Epa.step_epa(_value(key), direction))
		_go.change.call(_setup)
		_explain(key)
		for c: CanvasItem in [bar, percent, _graph]:
			c.queue_redraw()
		# Mit der ersten Änderung bekommt das Auto eigene Werte.
		if _car:
			_reset.visible = true
			(_scope.find_child("Wert", true, false).get_child(1) as Label).text = I18n.t.expo.own)
	return item


func _step(item: NavItem, text: String, direction: int) -> Control:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(32, 32)
	b.add_theme_font_override("font", Look.SIGN_600)
	b.add_theme_font_size_override("font_size", 20)
	for state: String in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(state, Look.INK)
	for state: String in ["normal", "hover", "pressed"]:
		var s := Look.flat(Look.SHEET)
		s.border_color = Look.EDGE if state == "normal" else Look.INK
		s.set_border_width_all(2)
		b.add_theme_stylebox_override(state, s)
	b.pressed.connect(func() -> void:
		item.grab_focus()
		item.adjusted.emit(direction))
	return Look.middle(b)


func update(wheel: float) -> void:
	# Die Auswahl des Autos ersetzt diese Seite, die Anzeige läuft dann noch kurz weiter.
	if is_instance_valid(_graph) and _graph.get_meta("wheel") != wheel:
		_graph.set_meta("wheel", wheel)
		_graph.queue_redraw()
