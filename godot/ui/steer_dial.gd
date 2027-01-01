## Stellung des Lenkrads auf einer Skala. Die türkise Marke zeigt die Sollstellung;
## beim Zurücklenken wandert sie ruhig zur Mitte und man folgt ihr mit dem orangen Zeiger.
## In den Übungen gehört das gezeichnete Lenkrad dazu, auf der Strecke reicht die Skala.
class_name SteerDial
extends Control

const SWEEP := deg_to_rad(62.0)
const R := 84.0

var _guided: bool
var _with_wheel: bool
var _steer := 0.0
var _guide := 0.0
var _box: Rect2


func _init(guided: bool, with_wheel: bool) -> void:
	_guided = guided
	_with_wheel = with_wheel
	_box = Rect2(-110, -112, 220, 172) if with_wheel else Rect2(-96, -112, 192, 82)
	var width := 200.0 if with_wheel else 176.0
	custom_minimum_size = Vector2(width, width * _box.size.y / _box.size.x)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func update(steer: float, guide: float) -> void:
	if steer != _steer or guide != _guide:
		_steer = steer
		_guide = guide
		queue_redraw()


func _place(turn: float) -> void:
	var k := size.x / _box.size.x
	draw_set_transform(-_box.position * k, turn, Vector2(k, k))


func _draw() -> void:
	_place(0.0)
	draw_arc(Vector2.ZERO, R, -PI / 2.0 - SWEEP, -PI / 2.0 + SWEEP, 48, Color.WHITE, 4, true)
	for at: float in [-1.0, -0.5, 0.0, 0.5, 1.0]:
		var dir := Vector2.UP.rotated(at * SWEEP)
		draw_line(dir * R, dir * (100.0 if at == 0.0 else 93.0), Color.WHITE, 5 if at == 0.0 else 3, true)
	if _guided:
		_place(_guide * SWEEP)
		draw_colored_polygon([Vector2(0, -86), Vector2(12, -108), Vector2(-12, -108)], Look.GOAL_LIGHT)
		draw_polyline([Vector2(0, -86), Vector2(12, -108), Vector2(-12, -108), Vector2(0, -86)], Look.INK, 2, true)
	_place(_steer * SWEEP)
	if _with_wheel:
		var black := Color("0b151a")
		draw_circle(Vector2.ZERO, 57, black, true, -1, true)
		draw_circle(Vector2.ZERO, 38, Look.INK_2, true, -1, true)
		for i: int in 5:
			var dir := Vector2.UP.rotated(i * TAU / 5.0)
			draw_line(dir * 10, dir * 42, black, 9, true)
		draw_circle(Vector2.ZERO, 11, black, true, -1, true)
		draw_rect(Rect2(-5, -78, 10, 24), Look.IS_LIGHT)
	else:
		draw_rect(Rect2(-4.5, -80, 9, 32), Look.IS_LIGHT)
