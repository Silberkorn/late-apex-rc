## Fernsteuerungen am USB-Anschluss. Sind mehrere gleichzeitig verbunden,
## gilt die zuletzt bewegte: So kann man den Fahrer wechseln, ohne umzustellen.
class_name GamepadInput
extends RefCounted

const ACTIVITY := 0.15

var _source: JoySource
var _store: Store
## Auto, dessen Expo und EPA gelten
var car := ""
var _active := -1
var _last: Dictionary[int, PackedFloat64Array] = {}
var _held_by := -1
var _held: Array[bool] = []


func _init(store: Store, source: JoySource = JoySource.new()) -> void:
	_store = store
	_source = source


## Kurzer Name aus der Kennung, z. B. "Name (Vendor: ...)".
static func pad_name(id: String) -> String:
	var name := RegEx.create_from_string("\\s*\\(.*\\)\\s*$").sub(id, "")
	name = RegEx.create_from_string("^(?i)[0-9a-f]{4}-[0-9a-f]{4}-").sub(name, "").strip_edges()
	return name if name else str(I18n.t.radio.name)


## Nummer des benutzten Senders oder -1
func active() -> int:
	var pads := _source.pads()
	for pad: int in pads:
		var now := _source.axes(pad)
		if not _last.has(pad):
			_last[pad] = now
			continue
		for i: int in now.size():
			if absf(now[i] - _last[pad][i]) > ACTIVITY:
				_last[pad] = now
				_active = pad
				break
	if _active in pads:
		return _active
	return pads[0] if pads else -1


## Kennung des benutzten Senders oder leer
func id() -> String:
	var pad := active()
	return _source.id(pad) if pad >= 0 else ""


func axes() -> PackedFloat64Array:
	var pad := active()
	return _source.axes(pad) if pad >= 0 else PackedFloat64Array()


## Wurde seit dem letzten Aufruf ein Knopf oder Schalter betätigt? Welcher, hängt von der Fernsteuerung ab.
## Schalter, die beim Verbinden schon an sind, zählen nicht.
func pressed() -> bool:
	var pad := active()
	if pad < 0:
		_held_by = -1
		return false
	var now := _source.buttons(pad)
	var hit := false
	if _held_by == pad:
		for i: int in now.size():
			hit = hit or (now[i] and not _held[i])
	_held_by = pad
	_held = now
	return hit


func _calibration(pad_id: String) -> Calibration:
	var all: Dictionary = _store.data.calibrations
	return Calibration.new(all[pad_id]) if pad_id and all.has(pad_id) else null


func needs_calibration() -> bool:
	var pad_id := id()
	return pad_id != "" and not _store.data.calibrations.has(pad_id)


func ready() -> bool:
	return _store.data.calibrations.has(id())


## Expo und EPA der Fernsteuerung, die gerade benutzt wird, für das gefahrene Auto
func setup() -> Setup:
	return _store.setup(id(), car) if ready() else Setup.new()


func read() -> DriverInput:
	var c := _calibration(id())
	if not c:
		return DriverInput.new(0, 0, 0, 0)
	var hand := c.apply(axes())
	var own := setup()
	return DriverInput.new(own.epa.apply_steering(hand.steer, own.expo), own.epa.apply_trigger(hand.throttle), hand.steer, hand.throttle)
