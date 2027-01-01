## Menüs mit der Fernsteuerung bedienen: Lenkrad wählt, Gas bestätigt, Bremse geht
## zurück. Nach jedem Druck muss der Hebel erst wieder in die Mitte.
class_name RadioNav
extends RefCounted

## Halten am Anschlag blättert weiter: erste Pause, danach Abstand je Schritt, s
const HOLD := 0.5
const REPEAT := 0.18

var _steer_armed := false
var _trigger_armed := false
var _centered := true
var _wait := 0.0


## Was sich anwählen lässt; Verstecktes würde den Umlauf anhalten.
static func nav_items(root: Node) -> Array[Control]:
	var out: Array[Control] = []
	for c: Control in root.find_children("*", "Control", true, false):
		if c.has_meta("nav") and c.is_visible_in_tree():
			out.append(c)
	return out


static func current(root: Control) -> Control:
	var c := root.get_viewport().gui_get_focus_owner()
	return c if c and c.has_meta("nav") and root.is_ancestor_of(c) else null


static func go_back(root: Control) -> void:
	for c: Control in nav_items(root):
		if c is NavItem and (c as NavItem).is_back:
			(c as NavItem).press()
			return


static func step(root: Control, direction: int) -> void:
	var now := current(root)
	if now is NavItem and (now as NavItem).editing:
		(now as NavItem).adjusted.emit(direction)
		return
	var items := nav_items(root)
	if items:
		items[posmod(items.find(now) + direction, items.size()) if now else 0].grab_focus()


## Bei jedem neuen Bildschirm, damit ein noch gezogener Gashebel nichts auslöst.
func reset() -> void:
	_steer_armed = false
	_trigger_armed = false


func update(root: Control, wheel: float, trigger: float, dt: float) -> void:
	if absf(wheel) < 0.2:
		_steer_armed = true
		_centered = true
		_wait = 0.0
	if absf(trigger) < 0.15:
		_trigger_armed = true
	if _steer_armed and absf(wheel) > 0.55:
		if _wait <= 0.0:
			_wait = HOLD if _centered else REPEAT
			_centered = false
			step(root, 1 if wheel > 0.0 else -1)
		_wait -= dt
	if not _trigger_armed or absf(trigger) <= 0.6:
		return
	_trigger_armed = false
	var item := current(root) as NavItem
	if trigger > 0.0:
		if item and item.editable:
			item.set_editing(not item.editing)
		elif item:
			item.press()
	elif item and item.editing:
		item.set_editing(false)
	else:
		go_back(root)
