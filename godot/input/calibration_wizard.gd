## Erkennt die Achsen selbst: Nutzer bewegt der Reihe nach Lenkrad und Hebel und
## hält kurz. Es muss nichts angeklickt werden, beide Hände bleiben am Sender.
class_name CalibrationWizard
extends RefCounted

const NEXT := {"neutral": "left", "left": "right", "right": "full", "full": "brake", "brake": "done", "done": "done"}
## So weit muss ausgelenkt werden. Die Bremse hat bei manchen Sendern nur wenig Weg.
const MIN_TRAVEL := {"left": 0.25, "right": 0.25, "full": 0.25, "brake": 0.12}
const HOLD_SECONDS := 0.6
const STEADY := 0.04
const SILENT_SECONDS := 5.0

var step := "neutral"
## 0..1, wie lange die aktuelle Stellung schon gehalten wird
var progress := 0.0
## Erst da, wenn `step` auf `done` steht
var result: Calibration
## Sekunden im aktuellen Schritt, ohne dass sich die gesuchte Achse weit genug bewegt
var _waiting := 0.0
var _center := PackedFloat64Array()
var _reference := PackedFloat64Array()
var _held := 0.0
var _steer := {"axis": -1, "left": 0.0, "right": 0.0}
var _throttle := {"axis": -1, "full": 0.0}


## Der Gashebel kommt nicht an, meist weil im Sender die Gassperre aktiv ist.
func throttle_silent() -> bool:
	return step == "full" and _waiting > SILENT_SECONDS


func feed(axes: PackedFloat64Array, dt: float) -> void:
	if step == "done":
		return
	var steady := _reference.size() == axes.size()
	for i: int in axes.size():
		steady = steady and absf(axes[i] - _reference[i]) < STEADY
	var axis := _candidate(axes)
	_waiting = _waiting + dt if axis < 0 else 0.0
	if not steady or axis < 0:
		_reference = axes.duplicate()
		_held = 0.0
	else:
		_held += dt
	progress = clampf(_held / HOLD_SECONDS, 0.0, 1.0)
	if _held >= HOLD_SECONDS and axis >= 0:
		_capture(axes, axis)


func _moved(axes: PackedFloat64Array, i: int) -> float:
	return (axes[i] if i < axes.size() else 0.0) - (_center[i] if i < _center.size() else 0.0)


func _strongest(axes: PackedFloat64Array, skip: int) -> int:
	var best := -1
	for i: int in axes.size():
		if i != skip and (best < 0 or absf(_moved(axes, i)) > absf(_moved(axes, best))):
			best = i
	return best


## Ist Achse `i` weit genug bewegt, und falls verlangt zur anderen Seite als `first`?
func _check(axes: PackedFloat64Array, i: int, first: float = NAN) -> int:
	if i < 0 or absf(_moved(axes, i)) <= MIN_TRAVEL[step]:
		return -1
	return i if is_nan(first) or signf(_moved(axes, i)) != signf(first - _center[i]) else -1


## Achse, die zum aktuellen Schritt passt; -1 = noch nicht weit genug bewegt.
func _candidate(axes: PackedFloat64Array) -> int:
	match step:
		"neutral":
			return 0
		"left":
			return _check(axes, _strongest(axes, -1))
		"right":
			return _check(axes, _steer.axis, _steer.left)
		"full":
			return _check(axes, _strongest(axes, _steer.axis))
		"brake":
			return _check(axes, _throttle.axis, _throttle.full)
	return -1


func _capture(axes: PackedFloat64Array, axis: int) -> void:
	match step:
		"neutral":
			_center = axes.duplicate()
		"left":
			_steer = {"axis": axis, "left": axes[axis], "right": 0.0}
		"right":
			_steer.right = axes[axis]
		"full":
			_throttle = {"axis": axis, "full": axes[axis]}
		"brake":
			_steer.center = _center[_steer.axis]
			_throttle.brake = axes[axis]
			_throttle.center = _center[axis]
			result = Calibration.new({"steer": _steer, "throttle": _throttle})
	step = NEXT[step]
	_waiting = 0.0
	_held = 0.0
	progress = 0.0
