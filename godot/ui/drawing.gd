## Kleine Zeichnung, die sich in ihr Feld einpasst. `painter` bekommt die Zeichnung selbst.
class_name Drawing
extends Control

## Angewählt: Zeichnungen nehmen dann helle Farben.
var lit := false
var painter: Callable
var bounds: Rect2


func _init(box: Rect2, paint: Callable, least: Vector2 = Vector2.ZERO) -> void:
	bounds = box
	painter = paint
	custom_minimum_size = least
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _draw() -> void:
	place(Vector2.ZERO)
	painter.call(self)


func ink() -> Color:
	return Color.WHITE if lit else Look.INK


## Pixel je Einheit der Zeichnung
func zoom() -> float:
	return minf(size.x / bounds.size.x, size.y / bounds.size.y)


func _place_of(at: Vector2) -> Vector2:
	return (size - bounds.size * zoom()) / 2.0 + (at - bounds.position) * zoom()


## Verschoben und gedreht, bis zum nächsten Aufruf
func place(at: Vector2, turn: float = 0.0) -> void:
	draw_set_transform(_place_of(at), turn, Vector2(zoom(), zoom()))


## Glatte Linie und glatter Kreis. Godots weicher Rand würde sonst mitvergrößert und die Zeichnung verwaschen.
func stroke(points: PackedVector2Array, color: Color, width: float) -> void:
	var out := PackedVector2Array()
	for p: Vector2 in points:
		out.append(_place_of(p))
	draw_set_transform(Vector2.ZERO)
	draw_polyline(out, color, width * zoom(), true)
	place(Vector2.ZERO)


func disc(at: Vector2, radius: float, color: Color) -> void:
	draw_set_transform(Vector2.ZERO)
	draw_circle(_place_of(at), radius * zoom(), color, true, -1, true)
	place(Vector2.ZERO)
