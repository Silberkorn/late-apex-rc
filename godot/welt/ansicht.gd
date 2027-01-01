## Prüfansicht: fährt eine Strecke selbst ab, macht Bilder und misst die Bildrate.
## godot --path godot res://welt/ansicht.tscn -- strecke=club auto=stock hilfe=full nach=6 bilder=/ordner
extends Node3D

var _stage := Stage.new()
var _drive: FreeDrive
var _circuit: Circuit
var _s := 0.0
var _args := {"strecke": "club", "auto": "", "hilfe": "full", "nach": "6", "bilder": "", "sicht": "stand", "stufe": "0"}


func _ready() -> void:
	for a: String in OS.get_cmdline_user_args():
		var kv := a.split("=")
		_args[kv[0]] = kv[1]
	var start := Time.get_ticks_msec()
	var track := Tracks.TRACKS[_args.strecke]
	var id: String = _args.auto if _args.auto else track.cars[0]
	_circuit = Circuit.build_circuit(track, CarSpec.CARS[id])
	var logic := Time.get_ticks_msec()
	_drive = FreeDrive.new(_circuit, CarSpec.CARS[id])
	add_child(_stage)
	_stage.quality.level = int(_args.stufe)
	_stage.show_place(track.id, _drive.car, Aids.new(_circuit, _args.hilfe), track.stand, 5.2 if track.terrain or track.barriers else 6.8, null, null, _drive.ground())
	_stage.pilot.mode = _args.sicht
	print("Strecke %d ms, Welt %d ms" % [logic - start, Time.get_ticks_msec() - logic])
	if _args.bilder:
		_shoot.call_deferred()


func _process(dt: float) -> void:
	var step := minf(dt, 0.05)
	_drive.update(step, Autopilot.race_driver(_drive.car, _circuit.line, _circuit.profile, _s, 0.85))
	_s = _circuit.line.project(_drive.car, _s).s
	_stage.render(step, 0.0)


func _shoot() -> void:
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	for i: int in int(_args.nach) * 3:
		await get_tree().create_timer(1.0 / 3.0).timeout
	var frames := Engine.get_frames_drawn()
	var from := Time.get_ticks_usec()
	await get_tree().create_timer(2.0).timeout
	print("%s: %.0f Bilder/s, %d Aufrufe, %d Dreiecke" % [_args.strecke, (Engine.get_frames_drawn() - frames) * 1e6 / (Time.get_ticks_usec() - from),
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s-%s.png" % [_args.bilder, _args.strecke, _args.sicht])
	get_tree().quit()
