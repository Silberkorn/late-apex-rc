## Einblendungen während der Fahrt. Jede Angabe hat ihren festen Platz.
class_name Hud
extends Control

signal pause_wanted

## So lange steht da, womit man die Pause öffnet, s
const HINT := 6.0
const NOTE_WIDTH := 540.0

var _dial: SteerDial
var _info: Control
var _status := Look.label("", 1.1, Look.FIGURES_600, Color("d5dfe3"))
var _time := Look.label("", 3.2, Look.FIGURES, Color.WHITE)
var _last := Look.label("", 1.15, Look.SIGN_600, Color.WHITE)
var _last_box: Control
var _cue := CenterContainer.new()
var _note := Look.label("", 1.3, Look.SIGN_600, Color.WHITE)
var _note_box: PanelContainer
## Womit man das Menü am Sender öffnet; verschwindet nach kurzer Zeit
var _hint: Control
var _speed := Look.label("0", 2.4, Look.FIGURES, Color.WHITE)
var _pedal: Drawing
var _lever := 0.0
var _clock := 0.0
var _note_until := 0.0
var _cue_until := 0.0
var _last_until := 0.0


## `kind`: "parking" = gezeichnetes Lenkrad, "race" = Tempo, Skala und Hebel, "brake" = nur der Hebel zählt
func _init(title: String, kind: String, guide: bool) -> void:
	set_anchors_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	_dial = SteerDial.new(guide, kind == "parking")
	_build_info(title)
	_build_buttons()

	_cue.set_anchors_and_offsets_preset(PRESET_CENTER_TOP)
	_cue.grow_horizontal = GROW_DIRECTION_BOTH
	_cue.offset_top = 16
	_cue.mouse_filter = MOUSE_FILTER_IGNORE
	_cue.visible = false
	add_child(_cue)

	_note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_note_box = Look.panel(Look.flat(Look.FIELD, 4, 17.6, 9.6), _note)
	_at_bottom(_note_box, 168.0 if kind == "parking" else 105.6)
	_note_box.visible = false
	add_child(_note_box)
	_build_controls(kind)


func _at_bottom(c: Control, distance: float) -> void:
	c.set_anchors_and_offsets_preset(PRESET_CENTER_BOTTOM)
	c.grow_horizontal = GROW_DIRECTION_BOTH
	c.grow_vertical = GROW_DIRECTION_BEGIN
	c.offset_top = -distance
	c.offset_bottom = -distance


func _build_info(title: String) -> void:
	_time.visible = false
	_last_box = Look.column(6.4, [Look.hair(Color("6d818b")), _last])
	_last_box.visible = false
	var info := Look.margin(Look.column(0, [Look.label(title, 1.2, Look.SIGN, Color.WHITE), _status, _time, _last_box]), 22.4, 11.2, 54.4, 11.2)
	info.draw.connect(func() -> void:
		var s := info.size
		info.draw_colored_polygon([Vector2.ZERO, Vector2(s.x, 0), Vector2(s.x - 20.8, s.y), Vector2(0, s.y)], Look.FIELD))
	_info = info
	add_child(info)


func _build_buttons() -> void:
	var bars := Drawing.new(Rect2(0, 0, 20, 16), func(d: Drawing) -> void:
		for y: float in [1.5, 8.0, 14.5]:
			d.draw_line(Vector2(0, y), Vector2(20, y), Color.WHITE, 3), Vector2(20, 16))
	var menu := NavItem.new(Look.row(9.6, [Look.middle(bars), Look.label(I18n.t.hud.menu, 1.1, Look.SIGN_600, Color.WHITE), MenuPage.key_cap("Esc", true)]))
	# Ohne Fokus, sonst drückt eine Taste später diesen Knopf.
	menu.focus_mode = FOCUS_NONE
	menu.remove_meta("nav")
	menu.on_picture = true
	menu.size_flags_horizontal = SIZE_SHRINK_END
	menu.pressed.connect(pause_wanted.emit)
	_hint = Look.panel(Look.flat(Look.FIELD, 4, 9.6, 3.2), Look.label(I18n.t.hud.pauseHint, 1.0, Look.TEXT, Color.WHITE))
	_hint.size_flags_horizontal = SIZE_SHRINK_END
	var corner := Look.column(8, [menu, _hint])
	corner.set_anchors_and_offsets_preset(PRESET_TOP_RIGHT)
	corner.grow_horizontal = GROW_DIRECTION_BEGIN
	corner.offset_right = -16
	corner.offset_left = -16
	corner.offset_top = 16
	add_child(corner)


func _build_controls(kind: String) -> void:
	_speed.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	var unit := Look.label("km/h", 1.1, Look.SIGN_600, Color("d5dfe3"))
	unit.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	var speed := Look.middle(Look.column(-4, [_speed, unit]))
	speed.custom_minimum_size.x = 58
	var pedal_size := Vector2(41.6, 86.4) if kind == "brake" else Vector2(25.6, 73.6)
	_pedal = Drawing.new(Rect2(Vector2.ZERO, pedal_size), func(d: Drawing) -> void:
		var half := (pedal_size.y - 3.0) / 2.0
		d.draw_rect(Rect2(Vector2.ZERO, pedal_size), Look.INK_2)
		d.draw_rect(Rect2(0, half, pedal_size.x, 3), Color.WHITE)
		if _lever > 0.0:
			d.draw_rect(Rect2(0, half * (1.0 - _lever), pedal_size.x, half * _lever), Look.IS_LIGHT)
		elif _lever < 0.0:
			d.draw_rect(Rect2(0, half + 3.0, pedal_size.x, -half * _lever), Color("ef4a3f")), pedal_size)
	Look.middle(_pedal)
	var parts: Array = {"parking": [_dial], "race": [speed, _dial, _pedal], "brake": [speed, _pedal]}[kind]
	for c: Control in [speed, _dial, _pedal]:
		if c not in parts:
			c.free()
	if kind == "brake":
		_dial = null
	if kind == "parking":
		_pedal = null
		_speed = null
	var box := Look.margin(Look.row(12.8, parts), 35.2, 6.4, 35.2, 6.4)
	box.draw.connect(func() -> void:
		var s := box.size
		box.draw_colored_polygon([Vector2(17.6, 0), Vector2(s.x - 17.6, 0), s, Vector2(0, s.y)], Look.FIELD))
	_at_bottom(box, 0)
	add_child(box)


func set_status(text: String) -> void:
	_status.text = text


## Laufende Zeit, groß und mit gleich breiten Ziffern
func set_time(text: String) -> void:
	_time.visible = true
	_time.text = text


## Urteil zur letzten Kurve: steht abseits, damit es den nächsten Hinweis nicht stört.
func show_last(text: String, seconds: float = 2.6) -> void:
	_last.text = Look.broken(text, 1.15, Look.SIGN_600, 320)
	_last_box.visible = true
	_last_until = _clock + seconds
	_info.reset_size()


func say(text: String, seconds: float = 3.0) -> void:
	_note_until = _clock + seconds
	_note_box.visible = true
	_note.text = Look.broken(text, 1.3, Look.SIGN_600, NOTE_WIDTH)
	_note_box.reset_size()


func show_direction(direction: String, text: String, seconds: float = 1.6) -> void:
	var color := Look.GOAL if direction == "straight" else Color("0d56b3")
	var name_plate := Look.panel(Look.flat(color, 4, 21.8, 8), Look.label(text, 1.7, Look.SIGN, Color.WHITE))
	name_plate.size_flags_horizontal = SIZE_SHRINK_CENTER
	var sign_plate := Graphics.direction_sign(direction)
	sign_plate.size_flags_horizontal = SIZE_SHRINK_CENTER
	_show_cue(Look.column(8, [sign_plate, name_plate]), seconds)


func show_brake(count: int) -> void:
	var t: Dictionary = I18n.t.hud
	if count == 0:
		_show_cue(Look.panel(Look.flat(Look.BRAKE, 4, 22.4, 4), Look.label(t.brake, 3.6, Look.SIGN, Color.WHITE)), 0.6)
		return
	var words := Look.middle(Look.label(t.brakeIn, 1.7, Look.SIGN, Color.WHITE))
	_show_cue(Look.panel(Look.flat(Color(Look.INK, 0.92), 4, 22.4, 4), Look.row(16, [words, Look.label(str(count), 4.2, Look.FIGURES, Color.WHITE)])), 0.32)


func _show_cue(content: Control, seconds: float) -> void:
	for c: Node in _cue.get_children():
		c.queue_free()
		_cue.remove_child(c)
	_cue.add_child(content)
	_cue.reset_size()
	_cue.visible = true
	_cue_until = _clock + seconds


func update(dt: float, steer: float, throttle: float, guide: float, speed: float) -> void:
	_clock += dt
	if _clock > HINT:
		_hint.visible = false
	if _clock > _note_until:
		_note_box.visible = false
	if _clock > _cue_until:
		_cue.visible = false
	if _clock > _last_until:
		if _last_box.visible:
			_last_box.visible = false
			_info.reset_size()
	if _dial:
		_dial.update(steer, guide)
	if _speed:
		_speed.text = str(roundi(speed * 3.6))
	if _pedal and throttle != _lever:
		_lever = throttle
		_pedal.queue_redraw()
