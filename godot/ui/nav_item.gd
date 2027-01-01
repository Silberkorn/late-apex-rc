## Alles, was man anwählen kann: Knöpfe, Zeilen und Kacheln. Der Fokus füllt das Feld
## und trägt den schrägen orangen Schnitt aus dem Logo.
class_name NavItem
extends MarginContainer

signal pressed
## Nur bei Werten: -1 oder +1
signal adjusted(direction: int)
## Angewählt oder mit der Maus berührt
signal shown

## Hält die Auswahl beim Neuzeichnen einer Seite fest.
var key := ""
var is_back := false
## Bekommt beim Öffnen der Seite den Fokus
var primary := false
## Gewählte Möglichkeit, mit türkisem Strich
var chosen := false
## Zeile mit Linie oben statt Rahmen
var line := false
## Ohne Rahmen und Fläche, solange er nicht angewählt ist
var bare := false
## Auf dunklem Grund
var dark := false
## Auf dem Bild: dunkles Feld mit weißem Rahmen
var on_picture := false
## Wo der Schnitt sitzt, gemessen vom rechten Rand; negativ = keiner
var cut_at := 12.8
## Höhe des Schnitts, 0 = ganze Höhe
var cut_height := 0.0
var editable := false
var editing := false
var _hover := false
var _pad := 0


func _init(content: Control, pad_x: float = 16.0, pad_y: float = 5.0, min_height: float = 41.6) -> void:
	set_meta("nav", true)
	focus_mode = Control.FOCUS_ALL
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for side: String in ["left", "right"]:
		add_theme_constant_override("margin_" + side, roundi(pad_x))
	for side: String in ["top", "bottom"]:
		add_theme_constant_override("margin_" + side, roundi(pad_y))
	custom_minimum_size.y = min_height
	_pad = roundi(pad_x)
	add_child(content)
	for s: Signal in [focus_entered, focus_exited, mouse_entered, mouse_exited]:
		s.connect(_refresh.bind(s.get_name()))


static func button(text: String, go: Callable, size: float = 1.1) -> NavItem:
	var l := Look.label(text, size, Look.SIGN if size > 1.3 else Look.SIGN_600)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	var big := size > 1.3
	var b := NavItem.new(l, 20.8 if big else 16.0, 4.8, 62.4 if big else 41.6)
	b.pressed.connect(go)
	return b


## Zum Aneinanderhängen: `NavItem.button(...).with("key")`
func with(name: String) -> NavItem:
	key = name
	return self


func first() -> NavItem:
	primary = true
	return self


func back() -> NavItem:
	is_back = true
	return self


func on_dark() -> NavItem:
	dark = true
	_tint()
	return self


func press() -> void:
	if is_visible_in_tree():
		pressed.emit()


func set_editing(on: bool) -> void:
	editing = on
	_tint()


func _refresh(what: StringName) -> void:
	match what:
		&"mouse_entered":
			_hover = true
			shown.emit()
		&"mouse_exited":
			_hover = false
		&"focus_entered":
			shown.emit()
		&"focus_exited":
			editing = false
	_tint()


func _ready() -> void:
	_tint()


func _gui_input(e: InputEvent) -> void:
	var click := e as InputEventMouseButton
	if click and click.button_index == MOUSE_BUTTON_LEFT and not click.pressed and Rect2(Vector2.ZERO, size).has_point(click.position):
		accept_event()
		if not editable:
			press()


## Schriften und Zeichnungen wechseln mit dem Fokus die Farbe. `tone` merkt sich die eigene.
func _tint() -> void:
	var lit := has_focus()
	# Platz für den Schnitt, sonst läuft er durch die Schrift.
	if not line and not bare and cut_height == 0.0 and cut_at > 0.0:
		add_theme_constant_override("margin_right", maxi(get_theme_constant("margin_right"), _pad + 18) if lit else _pad)
	for c: Control in find_children("*", "Control", true, false):
		if c is Label:
			if not c.has_meta("tone"):
				c.set_meta("tone", c.get_theme_color("font_color"))
			var own: Color = c.get_meta("tone")
			var quiet := own == Look.INK_2
			if c.has_meta("fest"):
				continue
			var color := own
			if dark or on_picture:
				color = Look.INK if lit else Color.WHITE
			elif lit:
				color = Look.PALE if quiet else Look.GOAL_LIGHT if own == Look.GOAL else Color.WHITE
			c.add_theme_color_override("font_color", color)
		elif c is Drawing:
			(c as Drawing).lit = lit
			c.queue_redraw()
	queue_redraw()


func _draw() -> void:
	var lit := has_focus()
	var all := Rect2(Vector2.ZERO, size)
	var fill := Color.TRANSPARENT
	var border := Color.TRANSPARENT
	if lit:
		fill = Look.GROUND if dark or on_picture else Look.INK
		border = fill
	elif on_picture:
		fill = Look.INK if _hover else Look.FIELD
		border = Color.WHITE
	elif dark:
		border = Color.WHITE if _hover else Look.DARK_EDGE
	elif line or bare:
		fill = Color(1, 1, 1, 0.5) if _hover else Color.TRANSPARENT
	else:
		fill = Look.SHEET
		border = Look.INK if _hover else Look.EDGE
	var s := Look.flat(fill, 0 if line or bare else 4)
	if border.a > 0.0:
		s.border_color = border
		s.set_border_width_all(2)
	draw_style_box(s, all)
	if line and not lit:
		draw_rect(Rect2(0, 0, size.x, 2), Look.HAIR)
	if chosen:
		draw_rect(Rect2(0, size.y - 6, size.x, 6), Look.GOAL_LIGHT if lit else Look.GOAL)
	if lit and cut_at >= 0.0:
		var h := cut_height if cut_height > 0.0 else size.y
		var lean := Look.CUT * h / 2.0
		var x := size.x - cut_at - 8.0
		draw_colored_polygon([Vector2(x + lean, 0), Vector2(x + 8 + lean, 0), Vector2(x + 8 - lean, h), Vector2(x - lean, h)], Look.IS if dark or on_picture else Look.IS_LIGHT)
