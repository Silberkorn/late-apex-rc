## Prüflauf: klickt sich mit nachgestelltem Sender durch die App und fotografiert jede Seite.
## godot --path godot res://proben/rundgang.tscn -- bilder=/ordner sprache=de teil=menue
extends Node


class Pad extends JoySource:
	var on := true
	var wheel := 0.0
	var trigger := 0.0

	func pads() -> Array[int]:
		var out: Array[int] = []
		if on:
			out.append(0)
		return out

	func id(_pad: int) -> String:
		return "Testsender (Vendor: 0000 Product: 0000)"

	func axes(_pad: int) -> PackedFloat64Array:
		return PackedFloat64Array([wheel, trigger, 0, 0])

	func buttons(_pad: int) -> Array[bool]:
		return [false]


var _args := {"bilder": "", "sprache": "de", "teil": "menue"}
var _pad := Pad.new()
var _app: App
var _count := 0


func _ready() -> void:
	for a: String in OS.get_cmdline_user_args():
		var kv := a.split("=")
		_args[kv[0]] = kv[1]
	DirAccess.make_dir_recursive_absolute(_args.bilder)
	var memory := Store.Backend.new()
	_app = App.new(memory, _pad)
	_app.store.update(func(d: Dictionary) -> void:
		d.settings.language = _args.sprache
		d.settings.muted = true
		d.calibrations["Testsender (Vendor: 0000 Product: 0000)"] = {"steer": {"axis": 0, "left": -1, "center": 0, "right": 1}, "throttle": {"axis": 1, "full": 1, "center": 0, "brake": -1}}
		d.stars = {"rechts/full": 3, "links/full": 2, "zickzack/full": 1}
		d.bestLaps = {"club/stock": 21.37})
	add_child(_app)
	call_deferred("_teil_" + str(_args.teil))


func _wait(seconds: float) -> void:
	var until := Time.get_ticks_msec() + roundi(seconds * 1000.0)
	while Time.get_ticks_msec() < until:
		await get_tree().process_frame
		# Ein verdecktes Fenster zeichnet sonst nicht, und der Lauf bliebe stehen.
		if not DisplayServer.window_can_draw():
			RenderingServer.force_draw()


func _shot(name: String, seconds: float = 0.5) -> void:
	await _wait(seconds)
	RenderingServer.force_draw()
	_count += 1
	get_viewport().get_texture().get_image().save_jpg("%s/%02d-%s.jpg" % [_args.bilder, _count, name], 0.9)


func _end() -> void:
	print("fertig, %d Bilder" % _count)
	get_tree().quit()


## Schnelles Blättern: Danach müssen trotzdem alle Autobilder da sein. Zweimal Pause darf nur eine Seite ergeben.
func _teil_eile() -> void:
	for i: int in 6:
		_app.race_menu()
		await get_tree().process_frame
		_app.sound_menu()
		await get_tree().process_frame
	_app._pick_free_car()
	await _wait(3.0)
	var pictures := _app.screen.find_children("*", "TextureRect", true, false).filter(func(n: Node) -> bool: return n is CarPicture)
	print("Autobilder: %d von %d" % [pictures.filter(func(c: CarPicture) -> bool: return c.texture != null).size(), pictures.size()])
	_app.drive_free()
	await _wait(0.3)
	_app.pause()
	_app.pause()
	_app.resume()
	await _wait(0.2)
	print("nach der Pause liegen %d Seiten über dem Bild (1 = nur die Anzeige)" % _app._overlay.get_child_count())
	_end()


## Update-Knopf in jedem Zustand, auch angewählt
func _teil_update() -> void:
	await _wait(2.0)
	for state: Dictionary in [{"state": "search"}, {"state": "searching"}, {"state": "current"}, {"state": "failed"}, {"state": "found", "version": "0.3.10"}]:
		_app.show_update(state)
		if state.state == "current":
			_app.home("update")
		await _shot(state.state)
	_end()


func _teil_menue() -> void:
	await _shot("start", 2.5)
	_app.parking_menu()
	await _shot("parkplatz", 2.0)
	_app._pick_free_car()
	await _shot("autos", 1.5)
	_app.race_menu()
	await _shot("rennen")
	_app._pick_track()
	await _shot("strecken")
	_app.expo_menu("club", _app.home)
	await _shot("expo")
	_app.sound_menu()
	await _shot("ton")
	_app._show(Screens.controls_screen(_app.home))
	await _shot("steuerung")
	_app._show(Screens.language_screen(_app._choose_language, _app.home), "language/fr")
	await _shot("sprache")
	_app.store.add_profile(_args.sprache)
	_app.profile_menu()
	await _shot("fahrer")
	_app._edit_profile()
	await _shot("name")
	_app._calibrate(_app.home)
	await _shot("einrichten")
	_end()


func _teil_fahrt() -> void:
	_app.drive_park("rechts", true)
	await _shot("uebung", 2.6)
	_app.pause()
	await _shot("pause")
	_app.drive_loop("rundkurs")
	_pad.trigger = 0.0
	await _wait(0.3)
	_pad.trigger = 0.6
	await _shot("rundkurs", 1.2)
	_pad.trigger = 0.0
	_app.drive_brake(true)
	await _shot("bremsen", 2.2)
	_app.drive_free()
	await _wait(0.3)
	_pad.trigger = 0.6
	_pad.wheel = 0.5
	await _shot("platz", 1.0)
	_pad.trigger = 0.0
	_app.drive_race(-1, true)
	await _shot("rennen", 7.0)
	_end()


## Ergebnisse: Der Autopilot fährt im Zeitraffer, ohne dass etwas davon als Vorführung gilt.
func _teil_ergebnis() -> void:
	_app.set_process(false)
	_app.drive_park("zickzack")
	var course: Path = _app._lesson_paths["zickzack"]
	await _drive_until_menu(func(car: Car, at: Dictionary) -> DriverInput:
		at.s = course.project(car, at.s).s
		return DriverInput.new(Autopilot.ideal_steer(car, course, at.s), 1.0 if car.speed() < 0.1 else Autopilot.hold_speed(car, 1.7)))
	await _shot("uebung")
	print("Tempo hinter dem Ergebnis: %.2f" % (_app.activity.car.call() as Car).speed())
	await _wait(2.0)
	print("2 s später: %.2f" % (_app.activity.car.call() as Car).speed())
	_app.set_process(false)
	_app.drive_race()
	var c := _app._circuit()
	await _drive_until_menu(func(car: Car, at: Dictionary) -> DriverInput:
		at.s = c.line.project(car, at.s).s
		var out := Autopilot.race_driver(car, c.line, c.profile, at.s, 0.82)
		if car.speed() < 0.1:
			out.throttle = 1.0
		return out)
	await _shot("rennen")
	_end()


## Jede Strecke aus Fahrersicht, mit Ladezeit und Bildrate; zuletzt noch einmal in einer anderen Sprache
func _teil_strecken() -> void:
	for id: String in ["lot", "club", "hall", "carpetOffroad", "clay", "arena", "hangar"]:
		await _strecke(id)
	I18n.set_language("en" if _args.sprache != "en" else "de")
	await _strecke("club")
	_end()


func _strecke(id: String) -> void:
	_app.store.update(func(d: Dictionary) -> void:
		d.settings.freePlace = id
		d.settings.raceTrack = id)
	var from := Time.get_ticks_msec()
	if id == "lot":
		_app.drive_loop("rundkurs")
	else:
		_app.drive_race(-1, true)
	var built := Time.get_ticks_msec()
	await RenderingServer.frame_post_draw
	var shown := Time.get_ticks_msec()
	await _wait(1.5)
	var frames := Engine.get_frames_drawn()
	var began := Time.get_ticks_usec()
	await _wait(2.0)
	print("%s: gebaut %d ms, erstes Bild nach %d ms, %.0f Bilder/s" % [id, built - from, shown - from, (Engine.get_frames_drawn() - frames) * 1e6 / (Time.get_ticks_usec() - began)])
	await _shot(id, 0.1)


func _drive_until_menu(driver: Callable) -> void:
	var at := {"s": 0.0}
	for i: int in 60 * 200:
		if _app.screen:
			break
		_app.activity.update.call(1.0 / 60.0, driver.call(_app.activity.car.call(), at))
		if i % 600 == 0:
			await get_tree().process_frame
	_app.set_process(true)


## Alle Bilder der Anleitung, mit den Namen aus docs/images. Zwischen den Bildern fahren die Autos im Zeitraffer weiter.
func _teil_anleitung() -> void:
	_app.store.update(func(d: Dictionary) -> void:
		d.stars = {"rechts/full": 3, "links/full": 3, "zickzack/full": 2, "rechts/some": 1})
	_app.home()
	await _page("home", 2.5)
	_app.parking_menu()
	await _page("free-driving", 2.0)
	_app._pick_free_car()
	await _page("choose-car", 2.0)
	_app._pick_track()
	await _page("choose-track", 1.0)
	_app.race_menu()
	await _page("race-menu-club")
	_app.store.update(func(d: Dictionary) -> void: d.settings.raceTrack = "arena")
	_app.race_menu()
	await _page("race-menu-arena")
	_app.store.update(func(d: Dictionary) -> void: d.expo = {"Testsender (Vendor: 0000 Product: 0000)": 0.3})
	_app.expo_menu("club", _app.home)
	await _page("expo")
	_app.store.add_profile(_args.sprache)
	_app.store.add_profile(_args.sprache)
	_app.store.select_profile("1")
	_app.profile_menu()
	await _page("drivers")
	_app._calibrate(_app.home)
	_pad.wheel = -0.7
	await _page("setup", 0.8)
	_pad.wheel = 0.0
	_app.drive_park("rechts")
	await _page("exercise-start", 0.8)
	_app.drive_park("rechts", true)
	await _ahead(3.2)
	await _page("exercise-turn", 0.1)
	await _ahead(0.9)
	await _page("exercise-back", 0.1)
	_app.drive_loop("rundkurs")
	await _wait(0.3)
	_pad.trigger = 0.6
	await _page("exercise-circuit", 1.6)
	_pad.trigger = 0.0
	_app.drive_brake(true)
	await _ahead(2.6)
	await _page("exercise-brake", 0.1)
	for shot: Array in [["race-club", "club", 2.2], ["race-hall", "hall", 5.0], ["race-carpet-offroad", "carpetOffroad", 8.6], ["race-clay", "clay", 14.2], ["race-arena", "arena", 4.0], ["race-hangar", "hangar", 9.0]]:
		_app.store.update(func(d: Dictionary) -> void: d.settings.raceTrack = shot[1])
		_app.drive_race(-1, true)
		await _ahead(shot[2])
		await _page(shot[0], 0.3)
	_app.store.update(func(d: Dictionary) -> void: d.settings.raceTrack = "club")
	_app.drive_race(-1, true)
	await _ahead(6.0)
	_app._toggle_camera()
	await _ahead(0.8)
	await _page("race-chase", 0.3)
	_app.pause()
	await _page("pause")
	_app._toggle_camera()
	await _teil_ergebnis()


func _page(name: String, seconds: float = 0.6) -> void:
	await _shot(name, seconds)


func _ahead(seconds: float) -> void:
	for i: int in roundi(seconds * 60.0):
		_app.tick(1.0 / 60.0)
		if i % 30 == 0:
			await get_tree().process_frame
