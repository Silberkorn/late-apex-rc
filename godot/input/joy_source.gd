## Angeschlossene Sender, wie Godot sie meldet. Tests setzen hier einen nachgestellten Sender ein.
class_name JoySource
extends RefCounted

const AXES := 10
const BUTTONS := 32


func pads() -> Array[int]:
	return Input.get_connected_joypads()


## Gleiche Schreibweise wie in der bisherigen App, damit Expo und EPA beim Umstieg erhalten bleiben
func id(pad: int) -> String:
	var info := Input.get_joy_info(pad)
	return "%s (Vendor: %04x Product: %04x)" % [info.get("raw_name", Input.get_joy_name(pad)), int(info.get("vendor_id", 0)), int(info.get("product_id", 0))]


func axes(pad: int) -> PackedFloat64Array:
	var out := PackedFloat64Array()
	for i: int in AXES:
		out.append(Input.get_joy_axis(pad, i as JoyAxis))
	return out


func buttons(pad: int) -> Array[bool]:
	var out: Array[bool] = []
	for i: int in BUTTONS:
		out.append(Input.is_joy_button_pressed(pad, i as JoyButton))
	return out
