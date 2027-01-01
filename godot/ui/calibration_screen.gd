## Fernsteuerung einrichten: eine Anweisung nach der anderen
class_name CalibrationScreen
extends Control

const STEPS: Array[String] = ["neutral", "left", "right", "full", "brake"]

var _title := Look.label("", 2.2, Look.SIGN)
var _connect := Look.column(8, [])
var _live: Control
var _steps := Look.flow(8, [])
var _text := Look.label("", 1.9, Look.SIGN, Look.INK, true)
var _silent: Control
var _bars: Drawing
var _progress := 0.0
var _axes := PackedFloat64Array()


func _init(back: Callable) -> void:
	var t: Dictionary = I18n.t.radio
	set_anchors_preset(PRESET_FULL_RECT)
	set_meta("kind", "calibrate")
	var ground := ColorRect.new()
	ground.color = Look.GROUND
	ground.set_anchors_preset(PRESET_FULL_RECT)
	add_child(ground)
	for step: String in t.connectSteps:
		_connect.add_child(Look.label(step, 1.1, Look.TEXT, Look.INK, true))
	for s: String in STEPS:
		_steps.add_child(Look.panel(StyleBoxEmpty.new(), Look.label(t.steps[s], 1.1, Look.SIGN_600)))
	var warning := Look.flat(Look.SHEET, 0, 16, 12.8)
	warning.border_width_left = 8
	warning.border_color = Look.IS
	_silent = Look.panel(warning, Look.label(t.noThrottle, 1.0, Look.TEXT, Look.INK, true))
	_bars = Drawing.new(Rect2(0, 0, 544, 130), _draw_bars, Vector2(544, 130))
	_bars.size_flags_horizontal = SIZE_SHRINK_BEGIN
	_live = Look.column(20.8, [_steps, _text, _silent, _bars])
	var middle := Look.column(0, [MenuPage.at_most(Look.column(0, [_connect, _live]), 736)])
	middle.alignment = BoxContainer.ALIGNMENT_CENTER
	var all := Look.margin(Look.column(0, [Look.row(19.2, [NavItem.button(I18n.t.common.back, back).back(), Look.middle(_title)]), Look.tall(middle)]), Look.PAGE, 24, Look.PAGE, 24)
	all.set_anchors_preset(PRESET_FULL_RECT)
	add_child(all)


func _draw_bars(d: Drawing) -> void:
	d.draw_rect(Rect2(0, 0, 544, 12.8), Look.HAIR)
	d.draw_rect(Rect2(0, 0, 544 * _progress, 12.8), Look.GOAL)
	for i: int in _axes.size():
		d.draw_rect(Rect2(263 + _axes[i] * 263, 30 + i * 10, 18, 5), Look.IS)


## `pad`: Name des Senders oder leer
func update(pad: String, wizard: CalibrationWizard, axes: PackedFloat64Array) -> void:
	var t: Dictionary = I18n.t.radio
	_connect.visible = pad == ""
	_live.visible = pad != ""
	_title.text = I18n.format_text(t.setUpPad, [pad]) if pad else str(t.connect)
	_silent.visible = wizard.throttle_silent()
	_text.text = t[wizard.step]
	_progress = wizard.progress
	_axes = axes
	_bars.queue_redraw()
	var now := STEPS.find(wizard.step)
	for i: int in STEPS.size():
		var done := wizard.step == "done" or i < now
		var style := Look.flat(Look.GOAL if done else Look.INK if i == now else Color.TRANSPARENT, 4, 15.8, 6)
		style.border_color = Look.GOAL if done else Look.INK if i == now else Look.EDGE
		style.set_border_width_all(2)
		var box: PanelContainer = _steps.get_child(i)
		box.add_theme_stylebox_override("panel", style)
		(box.get_child(0) as Label).add_theme_color_override("font_color", Color.WHITE if done or i == now else Look.INK)
