## Pilotensicht: Der Fahrer steht fest, nur der Blick folgt dem Auto. Je weiter weg,
## desto enger der Bildausschnitt, weil sich auch das Auge auf das Auto konzentriert;
## ohne diesen Zoom wäre ein 1/10-Auto in 20 m Entfernung nur wenige Pixel groß.
class_name PilotCamera
extends Camera3D

## Luft links und rechts von Auto und Ziel, im Bogenmaß
const GOAL_MARGIN := 0.24

## "stand", "chase" oder "top"
var mode := "stand"
var _stand := Track.Stand.new(0, -3, 2)
## Sichtbare Höhe in Metern auf Entfernung des Autos
var _view := 6.0
var _top_target: Path
## Bleibt zusammen mit dem Auto im Bild, damit man darauf zielen kann.
var _goal: Vec2
var _gaze := Vector3.ZERO
var _chase_heading := 0.0
var _chase_z := 0.0
var _angle := 45.0
var _fresh := true
var _covered := 0.0


func _init() -> void:
	near = 0.1
	far = 420.0


func configure(stand: Track.Stand, view: float, top_target: Path = null, goal: Vec2 = null) -> void:
	_stand = stand
	_view = view
	_top_target = top_target
	_goal = goal
	_covered = 0.0
	snap()


## Links verdeckt ein Menü diesen Anteil der Breite: Das Auto soll mitten im freien Rest fahren.
func cover(share: float) -> void:
	_covered = share


## Nächstes Bild ohne weiche Überblendung (neuer Start, andere Ansicht).
func snap() -> void:
	_fresh = true


func _aspect() -> float:
	var size := get_viewport().get_visible_rect().size
	return size.x / maxf(1.0, size.y)


func update(car: Car, dt: float) -> void:
	if mode == "top" and _top_target:
		_look_from_above()
		return
	var v := car.speed()
	var direction := car.heading + (atan2(car.vy, absf(car.vx)) if v > 0.5 else 0.0)
	# Man schaut etwas voraus, dorthin, wo das Auto gleich ist.
	var ahead := minf(2.2, v * 0.28)
	var target := Vector3(car.x + cos(direction) * ahead, car.z + 0.05, -(car.y + sin(direction) * ahead))
	var eye := Vector3(_stand.x, _stand.height, -_stand.y)
	var span := 0.0
	if _goal and mode == "stand":
		var to_car := target - eye
		var to_goal := Vector3(_goal.x, 0.05, -_goal.y) - eye
		span = to_car.angle_to(to_goal) + GOAL_MARGIN
		target = eye + (to_car.normalized() + to_goal.normalized()).normalized() * minf(to_car.length(), to_goal.length())
	_gaze = target if _fresh else _gaze.lerp(target, 1.0 - exp(-7.0 * dt))
	if mode == "chase":
		_chase_heading = car.heading if _fresh else _chase_heading + MathUtil.wrap_angle(car.heading - _chase_heading) * (1.0 - exp(-5.0 * dt))
		# Sprünge federt die Kamera weich ab, sonst springt das ganze Bild mit.
		_chase_z = car.z if _fresh else _chase_z + (car.z - _chase_z) * (1.0 - exp(-6.0 * dt))
		var h := Vector3(cos(_chase_heading), 0, -sin(_chase_heading))
		var at := Vector3(car.x, _chase_z, -car.y)
		look_at_from_position(at - h * 1.5 + Vector3.UP * 0.75, at + h * 1.4 + Vector3.UP * 0.05)
		_angle = 58.0
	else:
		look_at_from_position(eye, _gaze)
		var both := 2.0 * atan(tan(minf(span, 2.4) / 2.0) / _aspect())
		var wanted := clampf(rad_to_deg(maxf(both, 2.0 * atan(_view / 2.0 / eye.distance_to(_gaze)))), 13.0, 56.0)
		_angle = wanted if _fresh else _angle + (wanted - _angle) * (1.0 - exp(-4.0 * dt))
	_fresh = false
	_apply_angle()


func _look_from_above() -> void:
	var low := Vector2(INF, INF)
	var high := -low
	for p: PathPoint in _top_target.points:
		low = low.min(Vector2(p.x, p.y))
		high = high.max(Vector2(p.x, p.y))
	var middle := (low + high) / 2.0
	# Unten im Bild steht die Auswertung, deshalb mehr Platz in der Höhe.
	var height := (high.y - low.y + 3.0) * 1.55
	var need := maxf(height, (high.x - low.x + 4.0) / _aspect())
	_angle = 40.0
	var at := Vector3(middle.x, 0, -(middle.y - height * 0.14))
	look_at_from_position(at + Vector3.UP * (need / 2.0 / tan(deg_to_rad(_angle) / 2.0)), at, Vector3.FORWARD)
	_fresh = true
	_apply_angle()


func _apply_angle() -> void:
	if _covered <= 0.0:
		set_perspective(_angle, near, far)
		return
	var size := 2.0 * near * tan(deg_to_rad(_angle) / 2.0)
	set_frustum(size, Vector2(-_covered / 2.0 * _aspect() * size, 0), near, far)
