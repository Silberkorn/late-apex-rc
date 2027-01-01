## Verbindet Eingabe, Fahrten, Bühne, Ton und Menüs.
class_name App
extends Node

## Jemand möchte wissen, ob es eine neue Version gibt.
signal update_wanted

## Platz am Rand des Parkplatzes, leicht erhöht wie auf einer Bordsteinkante oder Kiste.
static var PARKING_STAND := Track.Stand.new(0, -3.2, 2.3)
const PARKING_VIEW := 6.4
const BRAKE_VIEW := 5.0
## Weiter hinten, damit Auto und Box zusammen ins Bild passen
static var BRAKE_STAND := Track.Stand.new(0, -7, 2.6)
const TRACK_VIEW := 6.8
## Sichtbare Höhe in m; zwischen Banden ist alles enger, deshalb näher heran
const HALL_VIEW := 5.2
const MAX_FRAME := 0.05
const DEMO_SPEED := 1.7
## So lange muss das Auto mit voller Bremse stehen, bis die Pause aufgeht, s
const BRAKE_FOR_PAUSE := 3.0

var store: Store
var gamepad: GamepadInput
var keyboard := KeyboardInput.new()
var stage := Stage.new()
var audio := CoachAudio.new()
## Gerade sichtbares Menü oder null
var screen: Control
var activity := Activity.new()
var paused := false
var _nav := RadioNav.new()
var _overlay := Control.new()
var _lesson_paths: Dictionary[String, Path] = {}
var _circuits: Dictionary[String, Circuit] = {}
## Stand der Suche nach einer neuen Version, Werte wie in `UpdateCheck.result`, davor `search` und `searching`
var update := {"state": "search"}
## Nach einem Menü: Das Gas wirkt erst, wenn der Hebel einmal los war.
var _hold_throttle := false
var _old_hud: Hud
var _braked_for := 0.0
## Auto, das gerade gefahren wird; von ihm hängen Expo und EPA ab.
var _car := ParkingSession.PARKING_CAR


## Tests übergeben einen eigenen Speicher und einen nachgestellten Sender.
func _init(storage: Store.Backend = null, source: JoySource = null) -> void:
	if not storage:
		var folder := SaveFolder.new()
		folder.adopt()
		storage = folder
	store = Store.new(storage)
	gamepad = GamepadInput.new(store, source if source else JoySource.new())


func _ready() -> void:
	_keep_joypads_out_of_menus()
	for l: Lesson in Parking.LESSONS:
		_lesson_paths[l.id] = Parking.build_lesson(l).path
	for id: String in Parking.LOOP_IDS:
		_lesson_paths[id] = Parking.loop_path(Parking.LOOPS[id])
	I18n.set_language(_own_language())
	add_child(stage)
	var layer := CanvasLayer.new()
	add_child(layer)
	_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(_overlay)
	add_child(audio)
	audio.set_muted(store.data.settings.muted)
	audio.set_sounds(store.data.settings.sounds)
	get_window().size_changed.connect(_scale_menus)
	get_window().min_size = Vector2i(Vector2(900, 590) * Look.screen_scale())
	_scale_menus()
	for id: String in Tracks.TRACKS:
		Landscape.prepare(Tracks.TRACKS[id])
	home()
	# Sonst landen Sterne und Bestzeiten beim falschen Fahrer.
	if store.profiles.size() > 1:
		profile_menu()


## Godot bedient Menüs selbst mit jedem Gamecontroller. Das übernimmt hier `RadioNav`, sonst springt die Auswahl doppelt.
func _keep_joypads_out_of_menus() -> void:
	for action: StringName in InputMap.get_actions():
		for e: InputEvent in InputMap.action_get_events(action):
			if e is InputEventJoypadButton or e is InputEventJoypadMotion:
				InputMap.action_erase_event(action, e)


func _scale_menus() -> void:
	var w := get_window()
	# Ohne das rechnet Godot die Grundgröße aus den Projekteinstellungen noch dazu.
	w.content_scale_size = Vector2i.ZERO
	w.content_scale_mode = Window.CONTENT_SCALE_MODE_CANVAS_ITEMS
	w.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_EXPAND
	w.content_scale_factor = Look.scale_for(Vector2(w.size), Look.screen_scale())


func _process(real_dt: float) -> void:
	tick(clampf(real_dt, 0.0, MAX_FRAME), real_dt)


func tick(dt: float, real_dt: float = 0.0) -> void:
	gamepad.car = _car
	var input := _read_input(dt)
	var button := gamepad.pressed()
	if button and paused:
		resume()
	elif not screen and (button or _braked_to_stop(dt, input)):
		_call_marshal_or_pause()
	if screen:
		_nav.update(screen, input.wheel, input.lever(), dt)
	if not paused and activity.update.is_valid():
		activity.update.call(dt, input)
	stage.render(0.0 if paused else dt, real_dt)


func _read_input(dt: float) -> DriverInput:
	var keys := keyboard.read(dt)
	var radio := gamepad.read()
	# Mit eingerichteter Fernsteuerung bleiben die Pfeiltasten in Menüs den Knöpfen überlassen.
	if screen:
		keys = DriverInput.new()
	var input := DriverInput.new(clampf(radio.steer + keys.steer, -1, 1), clampf(radio.throttle + keys.throttle, -1, 1),
		clampf(radio.wheel + keys.steer, -1, 1), clampf(radio.trigger + keys.throttle, -1, 1))
	if _hold_throttle and not screen:
		if absf(input.trigger) < 0.15:
			_hold_throttle = false
		else:
			input.throttle = 0.0
			input.trigger = 0.0
	return input


# ---------- Pause ----------


## Am Sender ist es ein Knopf für beides: Nach einem Unfall kommt der Helfer, sonst die Pause.
func _call_marshal_or_pause() -> void:
	if activity.crashed.is_valid() and activity.crashed.call():
		activity.marshal.call()
	else:
		pause()


## Ersatz für Sender ohne nutzbaren Knopf
func _braked_to_stop(dt: float, input: DriverInput) -> bool:
	var car: Car = activity.car.call() if activity.car.is_valid() else null
	# Wer ausgerollt ist und dann bremst, fährt rückwärts; das zählt mit.
	var held := car != null and car.vx < 0.05 and input.lever() < -0.85
	_braked_for = _braked_for + dt if held else 0.0
	return _braked_for > BRAKE_FOR_PAUSE


func pause() -> void:
	# Der Knopf im Fahrbild liegt auch in der Pause noch da.
	if paused or not activity.exit.is_valid():
		return
	paused = true
	_braked_for = 0.0
	var go := {"resume": resume, "camera": _toggle_camera, "exit": activity.exit}
	if activity.restart.is_valid():
		go.restart = activity.restart
	if activity.demo.is_valid():
		go.demo = activity.demo
	screen = Screens.pause_screen(go)
	_overlay.add_child(screen)
	_nav.reset()
	audio.stop_engine()
	_focus("")


func resume() -> void:
	if screen:
		screen.queue_free()
	screen = null
	paused = false
	_hold_throttle = true


## Anzeige und Sollmarke zeigen das Lenkrad in der Hand, auch wenn Expo und EPA den Einschlag verändern.
func _show_wheel(hud: Hud, dt: float, input: DriverInput, guide: float, car: Car) -> void:
	var own := gamepad.setup()
	var wheel := own.epa.undo_steering(input.steer, own.expo) if is_nan(input.wheel) else input.wheel
	hud.update(dt, wheel, input.lever(), own.epa.undo_steering(guide, own.expo), car.speed())


func _input(event: InputEvent) -> void:
	var e := event as InputEventKey
	if e and e.pressed and on_key(e.physical_keycode if e.physical_keycode else e.keycode, e.echo):
		get_viewport().set_input_as_handled()


## Liefert true, wenn die Taste hier verarbeitet ist.
func on_key(code: Key, repeated: bool = false) -> bool:
	var field := get_viewport().gui_get_focus_owner()
	var typing := field is LineEdit
	# Beim Tippen eines Namens sind Buchstaben keine Befehle.
	if typing and code not in [KEY_ESCAPE, KEY_ENTER, KEY_KP_ENTER, KEY_UP, KEY_DOWN]:
		return false
	if code == KEY_M and not repeated:
		_toggle_muted()
		if screen and screen.get_meta("kind") == "sound":
			sound_menu((field as NavItem).key if field is NavItem else "sound/all")
		return true
	if screen:
		return _on_menu_key(code, field)
	match code:
		KEY_ESCAPE:
			pause()
		KEY_R:
			if activity.restart.is_valid():
				activity.restart.call()
		KEY_SPACE:
			# Gedrückt halten soll das Auto nicht festhalten.
			if not repeated and activity.marshal.is_valid():
				activity.marshal.call()
		KEY_C:
			_toggle_camera()
		_:
			return code in [KEY_LEFT, KEY_RIGHT, KEY_UP, KEY_DOWN]
	return true


func _on_menu_key(code: Key, field: Control) -> bool:
	match code:
		KEY_SPACE:
			# Die Leertaste ist nur für den Helfer da und drückt keine Knöpfe.
			return true
		KEY_ENTER, KEY_KP_ENTER:
			if field is LineEdit:
				for c: Control in RadioNav.nav_items(screen):
					if c is NavItem and (c as NavItem).primary:
						(c as NavItem).press()
						return true
			elif field is NavItem:
				(field as NavItem).press()
			return true
		KEY_ESCAPE:
			RadioNav.go_back(screen)
			return true
		KEY_LEFT, KEY_RIGHT, KEY_UP, KEY_DOWN:
			var direction := 1 if code in [KEY_RIGHT, KEY_DOWN] else -1
			if code in [KEY_LEFT, KEY_RIGHT] and field is NavItem and (field as NavItem).editable:
				(field as NavItem).adjusted.emit(direction)
			else:
				if field is NavItem:
					(field as NavItem).set_editing(false)
				RadioNav.step(screen, direction)
			return true
	if paused and code == KEY_R and activity.restart.is_valid():
		activity.restart.call()
		return true
	if paused and code == KEY_C:
		_toggle_camera()
		return true
	return false


func _toggle_muted() -> void:
	_save_setting("muted", not store.data.settings.muted)
	audio.set_muted(store.data.settings.muted)


func _toggle_camera() -> void:
	_save_setting("camera", "chase" if store.data.settings.camera == "stand" else "stand")
	_use_saved_camera()


func _use_saved_camera() -> void:
	stage.pilot.mode = store.data.settings.camera
	stage.pilot.snap()


func _save_setting(name: String, value: Variant) -> void:
	store.update(func(d: Dictionary) -> void: d.settings[name] = value)


func _clear() -> void:
	for c: Node in _overlay.get_children():
		_overlay.remove_child(c)
		if c is Hud:
			# Hinter dem Ergebnis rollt das Auto noch aus. So lange braucht das Training seine Anzeige.
			_drop_hud()
			_old_hud = c
		else:
			c.queue_free()


func _drop_hud() -> void:
	if is_instance_valid(_old_hud):
		_old_hud.queue_free()
	_old_hud = null


func _exit_tree() -> void:
	_drop_hud()


## Zeigt ein Menü. `focus_key` hält die Auswahl beim Neuzeichnen fest.
func _show(next: Control, focus_key: String = "") -> void:
	_clear()
	screen = next
	paused = false
	_overlay.add_child(next)
	_nav.reset()
	audio.stop_engine()
	_focus(focus_key)


func _focus(key: String) -> void:
	var items := RadioNav.nav_items(screen)
	var first: Control = null
	var main: Control = null
	for c: Control in items:
		var item := c as NavItem
		if key and (item.key if item else str(c.get_meta("key", ""))) == key:
			_reveal(c)
			return
		if item and item.primary and not main:
			main = c
		if not first and not (item and item.is_back):
			first = c
	var target := main if main else first if first else items[0] if items else null
	if target:
		_reveal(target)


## In langen Listen und kleinen Fenstern kann die Auswahl sonst außerhalb liegen. Die Größen stehen erst im nächsten Bild fest.
func _reveal(c: Control) -> void:
	c.grab_focus()
	await get_tree().process_frame
	if not is_instance_valid(c) or not c.is_inside_tree():
		return
	var holder := c.get_parent()
	while holder and not holder is ScrollContainer:
		holder = holder.get_parent()
	if holder:
		(holder as ScrollContainer).ensure_control_visible(c)


func _show_hud(hud: Hud) -> void:
	_clear()
	screen = null
	paused = false
	_hold_throttle = true
	hud.pause_wanted.connect(pause)
	_overlay.add_child(hud)


func _view_of(circuit: Circuit) -> float:
	return HALL_VIEW if circuit.barriers or circuit.land else TRACK_VIEW


## Das für diese Strecke gewählte Auto, sonst das zuletzt gefahrene, wenn es hier fährt, sonst das zahmste
func _race_car(track: String = store.data.settings.raceTrack) -> String:
	var s: Dictionary = store.data.settings
	return Garage.pick_car(Tracks.TRACKS[track].cars, s.raceCars.get(track), s.raceCar)


func _free_car() -> String:
	var place: String = store.data.settings.freePlace
	return Garage.pick_car(Garage.free_cars(place), store.data.settings.freeCars.get(place))


func _epa_of(car: String) -> Epa:
	return store.setup(gamepad.id(), car).epa if gamepad.ready() else Epa.new()


func _circuit(track: String = store.data.settings.raceTrack, car: String = _race_car(track)) -> Circuit:
	var epa := _epa_of(car)
	var key := "%s/%s/%s/%s" % [track, car, epa.gas, epa.brake]
	if not _circuits.has(key):
		_circuits[key] = Circuit.build_circuit(Tracks.TRACKS[track], CarSpec.CARS[car], epa)
	return _circuits[key]


# ---------- Menüs ----------


func home(focus_key: String = "parking") -> void:
	_demo_race()
	var track: String = store.data.settings.raceTrack
	var best := _best(track, _race_car())
	var race := Pickers.place_name(track)
	if not is_nan(best):
		race += ", " + I18n.format_text(I18n.t.pick.best, [Texts.lap_time(best)])
	_show(HomeScreen.new(store.profile(), store.stars_of(store.current), race, {
		"driver": func() -> void: profile_menu(),
		"parking": func() -> void: parking_menu(),
		"race": func() -> void: race_menu(),
		"calibrate": func() -> void: _calibrate(home.bind("calibrate")),
		"expo": func() -> void: expo_menu("", home.bind("expo")),
		"sound": func() -> void: sound_menu(),
		"controls": func() -> void: _show(Screens.controls_screen(home.bind("controls"))),
		"language": func() -> void: _show(Screens.language_screen(_choose_language, home.bind("language")), "language/" + I18n.language),
		"update": _press_update,
	}), focus_key)
	show_update(update)


func _best(track: String, car: String) -> float:
	return store.data.bestLaps.get(Tracks.lap_key(track, car), NAN)


## Nur eine gefundene Version öffnet den Browser, sonst beginnt die Suche.
func _press_update() -> void:
	if update.state == "found":
		OS.shell_open(UpdateCheck.download_page(update.version))
	elif update.state != "searching":
		show_update({"state": "searching"})
		update_wanted.emit()


## Der Knopf steht nur auf der Startseite.
func show_update(state: Dictionary) -> void:
	update = state
	if screen is HomeScreen:
		(screen as HomeScreen).show_update(update, version_name())


static func version_name() -> String:
	return str(ProjectSettings.get_setting("application/config/version", "0.0.0"))


func profile_menu(focus_key: String = "profile/" + store.current) -> void:
	_show(Screens.profiles_screen(store.profiles, store.current, store.stars_of, {
		"pick": func(id: String) -> void:
			store.select_profile(id)
			_use_profile()
			home(),
		"add": func() -> void:
			store.add_profile(I18n.language)
			_use_profile()
			_edit_profile(),
		"rename": _edit_profile,
		"back": home.bind("driver"),
	}), focus_key)


func _edit_profile() -> void:
	var go := {"name": store.rename_profile, "done": func() -> void: profile_menu()}
	if store.removable():
		go.remove = func() -> void:
			_show(Screens.remove_profile_screen(store.profile(), func() -> void:
				store.remove_profile()
				_use_profile()
				profile_menu(), _edit_profile))
	# Mit dem Sender lässt sich nichts tippen, da liegt „Fertig“ näher.
	_show(Screens.profile_screen(store.profile(), go), "" if gamepad.ready() else "name")


## Wer nie eine Sprache gewählt hat, bekommt die des Systems.
func _own_language() -> String:
	var own: Variant = store.data.settings.language
	return own if own in I18n.LANGUAGE_IDS else I18n.preferred_language([OS.get_locale()])


## Nach einem Wechsel gelten Sprache und Ton des neuen Fahrers.
func _use_profile() -> void:
	audio.hush()
	I18n.set_language(_own_language())
	audio.set_muted(store.data.settings.muted)
	audio.set_sounds(store.data.settings.sounds)


func _choose_language(id: String) -> void:
	_save_setting("language", id)
	audio.hush()
	I18n.set_language(id)
	home("language")


## Vorführfahrt im Hintergrund der Startseite, aus der Pilotensicht.
func _demo_race() -> void:
	var circuit := _circuit()
	var drive := FreeDrive.new(circuit, CarSpec.CARS[_race_car()])
	var at := {"s": 0.0}
	stage.show_place(circuit.track.id, drive.car, Aids.new(circuit, "none"), circuit.track.stand, _view_of(circuit) * 0.7, null, null, drive.ground())
	stage.pilot.mode = "stand"
	activity = Activity.new()
	activity.update = func(dt: float, _input: DriverInput) -> void:
		drive.update(dt, Autopilot.race_driver(drive.car, circuit.line, circuit.profile, at.s, 0.85))
		at.s = circuit.line.project(drive.car, at.s).s
		if drive.crashed():
			drive.marshal()
			at.s = circuit.line.project(drive.car).s
		var start := screen as HomeScreen
		stage.pilot.cover(start.covered() if start else 0.0)
		if start:
			start.show_radio(_radio_status())


func _radio_status() -> String:
	var t: Dictionary = I18n.t.home
	var id := gamepad.id()
	if id == "":
		return t.noRadio
	return I18n.format_text(t.ready if gamepad.ready() else t.notSetUp, [GamepadInput.pad_name(id)])


func parking_menu(focus_key: String = "") -> void:
	activity = Activity.new()
	var s: Dictionary = store.data.settings
	var help: String = s.parkingHelp
	var first := Parking.LESSONS[0].id
	for l: Lesson in Parking.LESSONS:
		if store.data.stars.get(l.id + "/" + help, 0) < 3:
			first = l.id
			break
	_show(Screens.parking_screen(store.profile(), store.data, _lesson_paths, s.freePlace, _free_car(), {
		"start": func(id: String) -> void: _with_radio(drive_lesson.bind(id)),
		"free": func() -> void: _with_radio(drive_free),
		"places": _pick_place,
		"setup": func() -> void: expo_menu(_free_car(), parking_menu.bind("setup")),
		"cars": _pick_free_car,
		"help": func(level: String) -> void:
			_save_setting("parkingHelp", level)
			parking_menu("help/" + level),
		"back": home,
	}), focus_key if focus_key else first)


func race_menu(focus_key: String = "") -> void:
	activity = Activity.new()
	var car := _race_car()
	_show(Screens.race_screen(store.profile(), store.data, _circuit(), car, _best(store.data.settings.raceTrack, car), {
		"start": func(corner: int) -> void: _with_radio(drive_race.bind(corner)),
		"help": func(level: String) -> void:
			_save_setting("raceHelp", level)
			race_menu("help/" + level),
		"tracks": _pick_track,
		"setup": func() -> void: expo_menu(_race_car(), race_menu.bind("setup")),
		"cars": _pick_race_car,
		"back": home.bind("race"),
	}), focus_key)


func _pick_place() -> void:
	var place: String = store.data.settings.freePlace
	_show(Pickers.place_picker(place, func(id: String) -> void:
		_save_setting("freePlace", id)
		parking_menu("free"), parking_menu.bind("place")), place)


func _pick_free_car() -> void:
	var place: String = store.data.settings.freePlace
	_show(Pickers.car_picker(Garage.free_cars(place), _free_car(), func(id: String) -> void:
		store.update(func(d: Dictionary) -> void: d.settings.freeCars[place] = id)
		parking_menu("free"), parking_menu.bind("car")), _free_car())


func _pick_track() -> void:
	var track: String = store.data.settings.raceTrack
	_show(Pickers.track_picker(track, func(id: String) -> void:
		_save_setting("raceTrack", id)
		race_menu(), race_menu.bind("track"), func(id: String) -> float: return _best(id, _race_car(id))), track)


func _pick_race_car() -> void:
	var track: String = store.data.settings.raceTrack
	_show(Pickers.car_picker(Tracks.TRACKS[track].cars, _race_car(), func(id: String) -> void:
		store.update(func(d: Dictionary) -> void:
			d.settings.raceCar = id
			d.settings.raceCars[track] = id)
		race_menu(), race_menu.bind("car"), func(id: String) -> float: return _best(track, id)), _race_car())


## Eine neue Fernsteuerung wird vor der ersten Fahrt eingerichtet.
func _with_radio(go: Callable) -> void:
	if gamepad.needs_calibration():
		_calibrate(go)
	else:
		go.call()


func _calibrate(then: Callable, back: Callable = home) -> void:
	var view := CalibrationScreen.new(back)
	_show(view)
	var now := {"wizard": CalibrationWizard.new(), "pad": "", "done": 0.0}
	activity = Activity.new()
	activity.update = func(dt: float, _input: DriverInput) -> void:
		var id := gamepad.id()
		if id != now.pad:
			now.pad = id
			now.wizard = CalibrationWizard.new()
		var wizard: CalibrationWizard = now.wizard
		# Sonst würde Vollbremsung beim Einrichten als „Zurück“ gelten.
		_nav.reset()
		var axes := gamepad.axes()
		if id:
			wizard.feed(axes, dt)
		view.update(GamepadInput.pad_name(id) if id else "", wizard, axes)
		if id and wizard.step == "done":
			if now.done == 0.0:
				store.update(func(d: Dictionary) -> void: d.calibrations[id] = wizard.result.to_data())
			now.done += dt
			if now.done > 1.0:
				then.call()


func sound_menu(focus_key: String = "sound/all") -> void:
	var s: Dictionary = store.data.settings
	_show(Screens.sound_screen(s.muted, s.sounds, {
		"toggle_all": func() -> void:
			_toggle_muted()
			sound_menu("sound/all"),
		"toggle": func(id: String) -> void:
			store.update(func(d: Dictionary) -> void: d.settings.sounds[id] = not d.settings.sounds[id])
			audio.set_sounds(store.data.settings.sounds)
			sound_menu("sound/" + id),
		"back": home.bind("sound"),
	}), focus_key)


## Expo und EPA gehören zum Sender: Jede Fernsteuerung merkt sich ihre eigenen Werte, auf Wunsch je Auto.
## `car`: leer = alle Autos ohne eigene Werte
func expo_menu(car: String, back: Callable, focus_key: String = "expo") -> void:
	if not gamepad.ready():
		_calibrate(expo_menu.bind(car, back), back)
		return
	var pad := gamepad.id()
	var own := func(id: String) -> bool: return store.has_own_setup(pad, id)
	var view := ExpoScreen.new(GamepadInput.pad_name(pad), car, car != "" and store.has_own_setup(pad, car), store.setup(pad, car), {
		"change": func(setup: Setup) -> void: store.save_setup(pad, car, setup),
		"scope": func() -> void:
			_show(Pickers.setup_picker(Garage.free_cars("lot"), car, own, func(id: String) -> void:
				expo_menu("" if id == "all" else id, back, "scope"), expo_menu.bind(car, back, "scope")), car if car else "all"),
		"reset": func() -> void:
			if car:
				store.clear_setup(pad, car)
			expo_menu(car, back, "scope"),
		"back": back,
	})
	_show(view.root, focus_key)
	activity = Activity.new()
	activity.update = func(_dt: float, input: DriverInput) -> void: view.update(input.wheel)


# ---------- Freies Fahren ----------


## Kurven-Hinweise, die Übungen und Rundkurse gemeinsam haben. Liefert true, wenn das Ereignis dazugehört.
func _steer_cue(e: Dictionary, help: String, hud: Hud, with_voice: bool) -> bool:
	var t: Dictionary = I18n.t
	if e.type == "turnIn":
		if help == "full":
			var left: bool = e.dir > 0
			audio.turn_in()
			if with_voice:
				audio.say(t.spoken.left if left else t.spoken.right, 1.2)
			hud.show_direction("left" if left else "right", t.parking.steerLeft if left else t.parking.steerRight)
		return true
	if e.type == "unwind":
		if help != "none":
			audio.unwind_glide()
			if help == "full" and with_voice:
				audio.say(t.spoken.unwind, 1.2)
			hud.show_direction("straight", t.parking.unwind)
		return true
	return false


## Nur mit weniger Hilfe als jetzt, sonst leer
func _less_help(again: Callable) -> Dictionary:
	var less: String = {"full": "some", "some": "none"}.get(store.data.settings.parkingHelp, "")
	if less == "":
		return {}
	return {"less_help": func() -> void:
		_save_setting("parkingHelp", less)
		again.call()}


func drive_lesson(id: String) -> void:
	if id == "bremsen":
		drive_brake()
	elif id in Parking.LOOP_IDS:
		drive_loop(id)
	else:
		drive_park(id)


## `demo`: Der Autopilot macht die Übung vor; Ergebnisse werden dann nicht gespeichert.
func drive_park(id: String, demo: bool = false) -> void:
	var t: Dictionary = I18n.t
	var index := 0
	while Parking.LESSONS[index].id != id:
		index += 1
	var course := Parking.build_lesson(Parking.LESSONS[index])
	_car = ParkingSession.PARKING_CAR
	var help: String = store.data.settings.parkingHelp
	var session := ParkingSession.new(course, help)
	var world := ParkingAids.new(session.cones, course, help)
	var again := drive_park.bind(id)
	var name: String = t.parking.lessons[id]
	var hud := Hud.new(I18n.format_text(t.common.demo, [name]) if demo else name, "parking", help == "full")
	stage.show_place("lot", session.car, world, PARKING_STAND, PARKING_VIEW, course.path)
	_use_saved_camera()
	_show_hud(hud)
	if demo:
		hud.say(t.parking.demo, 5)
	else:
		audio.say(t.spoken.intros[id])
		hud.say("%s %s" % [t.spoken.intros[id], t.parking.pullToStart], 60)

	var handle := func(e: Dictionary) -> void:
		if _steer_cue(e, help, hud, true):
			return
		match e.type:
			"start":
				if not demo:
					hud.say(t.common.go, 1)
			"score":
				if not session.coach.done():
					hud.say(t.spoken.verdicts[e.score.verdict], 2)
			"cone":
				audio.cone()
			"finish":
				if demo:
					again.call()
					return
				var stars: int = e.result.stars
				store.record_stars(id, help, stars)
				world.show_trace(session.trace)
				stage.pilot.mode = "top"
				var go := {"again": again, "back": parking_menu.bind(id)}
				if index + 1 < Parking.LESSONS.size():
					go.next = drive_park.bind(Parking.LESSONS[index + 1].id)
				go.merge(_less_help(again))
				_show(Screens.parking_result_screen(e.result, go))
				for i: int in stars:
					audio.star(i)
				audio.say(Texts.parking_advice(e.result))

	activity = Activity.new()
	activity.update = func(dt: float, own: DriverInput) -> void:
		var input := own
		if demo:
			input = DriverInput.new(Autopilot.ideal_steer(session.car, course.path, session.s), 1.0 if session.state == "ready" else Autopilot.hold_speed(session.car, DEMO_SPEED))
		for e: Dictionary in session.update(dt, input):
			handle.call(e)
		if screen:
			return
		_show_wheel(hud, dt, input, session.guide, session.car)
		_sound_of(session.car, dt, session.state != "ready")
	activity.restart = again
	activity.marshal = drive_park.bind(id, demo)
	if not demo:
		activity.demo = drive_park.bind(id, true)
	activity.car = func() -> Car: return session.car
	activity.exit = parking_menu.bind(id)


func drive_loop(id: String) -> void:
	var t: Dictionary = I18n.t
	var help: String = store.data.settings.parkingHelp
	_car = _free_car()
	var session := LoopSession.new(id, CarSpec.CARS[_car], help)
	var car := session.car
	var upright := Upright.new(car)
	var world := ParkingAids.new(session.cones)
	world.add_loop(session.paths, help)
	var hud := Hud.new("%s, %s" % [t.parking.lessons[id], Pickers.car_name(_car)], "parking", help == "full")
	stage.show_place("lot", car, world, PARKING_STAND, PARKING_VIEW)
	_use_saved_camera()
	_show_hud(hud)
	audio.say(t.spoken.intros[id])
	hud.say("%s %s" % [t.spoken.intros[id], t.parking.loopStart], 60)
	var last := {"text": ""}
	activity = Activity.new()
	activity.update = func(dt: float, input: DriverInput) -> void:
		upright.update(dt)
		for e: Dictionary in session.update(dt, input):
			if _steer_cue(e, help, hud, false):
				continue
			match e.type:
				"start":
					hud.say(t.common.go, 1)
				"cone":
					audio.cone()
				"lap":
					last.text = ", " + Texts.lap_time(e.seconds)
					audio.lap()
				"direction":
					world.show_direction(e.dir)
		hud.set_status("%s %d, %s%s" % [t.race.lap, session.laps + 1, t.parking.around.left if session.dir > 0 else t.parking.around.right, last.text])
		_show_wheel(hud, dt, input, session.guide, car)
		_sound_of(car, dt, session.state == "driving")
	activity.restart = drive_loop.bind(id)
	activity.marshal = session.marshal
	activity.car = func() -> Car: return car
	activity.exit = parking_menu.bind(id)


func drive_brake(demo: bool = false) -> void:
	var t: Dictionary = I18n.t
	var help: String = store.data.settings.parkingHelp
	_car = _free_car()
	var session := BrakeSession.new(CarSpec.CARS[_car], Epa.new() if demo else _epa_of(_car))
	var car := session.car
	var plan := session.plan
	var lane := Parking.BRAKE_LANE
	# Pylonen an Linie und Box sieht man auch von weitem.
	var posts: Array[float] = [plan.box - lane.box_half, plan.box + lane.box_half]
	if help != "none":
		posts.push_front(plan.line)
	var places: Array[Vec2] = []
	for x: float in posts:
		for side: int in [-1, 1]:
			places.append(Vec2.new(x, lane.y + side * (lane.half_width + 0.25)))
	var world := ParkingAids.new(Cone.make_cones(places))
	world.add_brake_lane(plan, help)
	var again := drive_brake.bind(false)
	var title := "%s, %s" % [t.parking.lessons.bremsen, Pickers.car_name(_car)]
	var hud := Hud.new(I18n.format_text(t.common.demo, [title]) if demo else title, "brake", false)
	stage.show_place("lot", car, world, BRAKE_STAND, BRAKE_VIEW, null, Vec2.new(plan.box, lane.y))
	_use_saved_camera()
	_show_hud(hud)
	var intro: String = t.spoken.intros.bremsen
	if not demo:
		audio.say(intro)
	hud.say(intro if demo else "%s %s" % [intro, t.parking.pullToStart], 60)

	var handle := func(e: Dictionary) -> void:
		match e.type:
			"start":
				hud.say(t.common.go, 0.8)
			"count":
				_brake_cue(e.n, help, hud)
			"try":
				var verdict: String = t.spoken.brakeLane[e.result.verdict]
				hud.say("%s %s" % [verdict, I18n.format_text(t.parking.brakeMiss, [Texts.number(absf(e.result.miss), 2)])], 3)
				if not demo:
					audio.say(verdict, 1.2)
			"again":
				stage.pilot.snap()
				hud.say(t.parking.pullToStart, 60)
			"finish":
				if demo:
					again.call()
					return
				store.record_stars("bremsen", help, session.stars())
				var go := {"again": again, "back": parking_menu.bind("bremsen")}
				go.merge(_less_help(again))
				_show(Screens.brake_result_screen(session, go))
				for i: int in session.stars():
					audio.star(i)
				audio.say(t.spoken.brakeLane[session.advice()])

	activity = Activity.new()
	activity.update = func(dt: float, own: DriverInput) -> void:
		var input := BrakeSession.brake_driver(session) if demo else own
		for e: Dictionary in session.update(dt, input):
			handle.call(e)
		if screen:
			return
		if session.waits_for_release():
			hud.say(t.parking.release, 0.3)
		var number := mini(session.tries.size() + (0 if session.state == "stopped" else 1), BrakeSession.BRAKE_TRIES)
		hud.set_status(I18n.format_text(t.race.tryOf, [number, BrakeSession.BRAKE_TRIES]))
		_show_wheel(hud, dt, input, 0, car)
		_sound_of(car, dt, session.state == "driving")
	activity.restart = again
	activity.marshal = func() -> void:
		session.marshal()
		if session.state == "ready":
			stage.pilot.snap()
			hud.say(t.parking.pullToStart, 60)
	if not demo:
		activity.demo = drive_brake.bind(true)
	# Beim Anhalten bleibt die Bremse oft gezogen, das ist kein Ruf nach der Pause.
	activity.car = func() -> Car: return null if session.state == "stopped" else car
	activity.exit = parking_menu.bind("bremsen")


func _brake_cue(count: int, help: String, hud: Hud) -> void:
	if help == "none" or (help == "some" and count != 0):
		return
	audio.brake_count(count)
	hud.show_brake(count)


func drive_free() -> void:
	var place: String = store.data.settings.freePlace
	if place == "lot":
		_drive_free_on_lot()
	else:
		_drive_free_on(place)


func _drive_free_on_lot() -> void:
	_car = _free_car()
	var car := Car.new(CarSpec.CARS[_car])
	car.reset(0, 1.5, PI / 2)
	var upright := Upright.new(car)
	var places: Array[Vec2] = []
	for p: Vector2 in [Vector2(-4, 4), Vector2(-4, 9), Vector2(4, 4), Vector2(4, 9), Vector2(0, 6.5), Vector2(-7.5, 6.5), Vector2(7.5, 6.5)]:
		places.append(Vec2.new(p.x, p.y))
	var cones := Cone.make_cones(places)
	var hud := Hud.new(I18n.t.parking.free, "race", false)
	stage.show_place("lot", car, ParkingAids.new(cones), PARKING_STAND, PARKING_VIEW)
	_use_saved_camera()
	_show_hud(hud)
	activity = Activity.new()
	activity.update = func(dt: float, input: DriverInput) -> void:
		upright.update(dt)
		car.update(dt, input)
		if Cone.update_cones(cones, car, dt):
			audio.cone()
		var x := clampf(car.x, Parking.LOT_SPACE.min_x, Parking.LOT_SPACE.max_x)
		var y := clampf(car.y, Parking.LOT_SPACE.min_y, Parking.LOT_SPACE.max_y)
		if x != car.x or y != car.y:
			car.x = x
			car.y = y
			car.vx *= 0.5
			car.vy = 0.0
		_show_wheel(hud, dt, input, 0, car)
		_sound_of(car, dt)
	activity.restart = drive_free
	activity.marshal = func() -> void: car.reset(car.x, car.y, car.heading)
	activity.car = func() -> Car: return car
	activity.exit = parking_menu.bind("free")


## Rennstrecke ohne Runden, Hilfen und Bewertung; nur Banden und Gelände sind da.
func _drive_free_on(track: String) -> void:
	_car = _free_car()
	var circuit := _circuit(track, _car)
	var drive := FreeDrive.new(circuit, CarSpec.CARS[_car])
	var hud := Hud.new(I18n.t.race.tracks[track], "race", false)
	stage.show_place(track, drive.car, Aids.new(circuit, "none"), circuit.track.stand, _view_of(circuit), null, null, drive.ground())
	_use_saved_camera()
	_show_hud(hud)
	var offer_help := _marshal_hint(hud, drive.crashed)
	var indoor := circuit.barriers != null
	activity = Activity.new()
	activity.update = func(dt: float, input: DriverInput) -> void:
		drive.update(dt, input)
		offer_help.call()
		_show_wheel(hud, dt, input, 0, drive.car)
		_sound_of(drive.car, dt, true, not drive.on_track, indoor)
	activity.restart = _drive_free_on.bind(track)
	activity.marshal = drive.marshal
	activity.crashed = drive.crashed
	activity.car = func() -> Car: return drive.car
	activity.exit = parking_menu.bind("free")


## Im Üben-Modus steht das Auto vor dem Start mit Tempo bereit und muss still sein.
func _sound_of(car: Car, dt: float, running: bool = true, on_grass: bool = false, indoor: bool = false) -> void:
	if not running:
		audio.stop_engine()
		return
	var landing := car.take_landing()
	if landing > 0.9:
		audio.land(landing)
	var c := EngineSound.CarSound.new()
	c.vx = car.wheel_speed
	c.motor_load = car.motor_load
	c.slide = car.slide
	c.airborne = car.airborne
	c.on_grass = on_grass
	c.indoor = indoor
	c.gear_ratio = car.spec.gear_ratio
	c.wheel_radius = car.spec.wheel_radius
	var at := stage.pilot.global_position
	var right := stage.pilot.global_basis.x
	var ear := EngineSound.Ear.new(at.x, -at.z)
	ear.height = at.y
	ear.right = Vec2.new(right.x, -right.z)
	audio.drive(c, car, ear, dt)


## Sagt einmal je Unfall, wie man den Streckenposten ruft.
func _marshal_hint(hud: Hud, crashed: Callable) -> Callable:
	var told := [false]
	return func() -> void:
		var now: bool = crashed.call()
		if now and not told[0]:
			hud.say(I18n.t.race.callMarshal, 4)
		told[0] = now


# ---------- Rennstrecke ----------


## `corner`: einzelne Kurve üben, -1 = fünf Runden
func drive_race(corner: int = -1, demo: bool = false) -> void:
	var t: Dictionary = I18n.t
	var help: String = store.data.settings.raceHelp
	_car = _race_car()
	var id := _car
	var circuit := _circuit()
	var session := RaceSession.new(circuit, CarSpec.CARS[id], corner)
	var title: String = t.race.tracks[circuit.track.id] if corner < 0 else I18n.format_text(t.race.drill, [Texts.corner_name(circuit.corners[corner].id)])
	var record := [false]
	var finish := func() -> void:
		if demo:
			drive_race(corner)
			return
		activity = Activity.new()
		_show(Screens.race_result_screen(store.profile(), session, record[0], {
			"again": drive_race.bind(corner), "drill": func(c: int) -> void: drive_race(c), "back": race_menu}))
	var hud := Hud.new(I18n.format_text(t.common.demo, [title]) if demo else title, "race", help == "full")
	stage.show_place(circuit.track.id, session.car, Aids.new(circuit, help), circuit.track.stand, _view_of(circuit), null, null, session.ground())
	_use_saved_camera()
	_show_hud(hud)
	var ready_text: String = t.race.readyLap if corner < 0 else t.race.readyDrill
	hud.say(ready_text, 60)

	var handle := func(e: Dictionary) -> void:
		match e.type:
			"start":
				hud.say(t.common.go, 0.8)
			"reset":
				hud.say(ready_text if corner >= 0 else str(t.race.reset), 60 if corner >= 0 else 2)
			"announce":
				if help == "full" and corner < 0:
					audio.say(Texts.corner_name(e.corner), 1.35)
			"count":
				_brake_cue(e.n, help, hud)
			"corner":
				if help == "none" and corner < 0:
					return
				hud.show_last("%s: %s" % [Texts.corner_name(e.result.corner), Texts.tip_text(e.result)])
				if corner >= 0 or (help == "full" and e.result.tip != "clean"):
					audio.say(t.spoken.tips[e.result.tip], 1.35)
			"lap":
				audio.lap()
				if not demo and e.lap.valid and store.record_lap(Tracks.lap_key(circuit.track.id, id), e.lap.seconds):
					record[0] = true
				hud.say(I18n.format_text(t.race.lapDone if e.lap.valid else t.race.lapInvalid, [Texts.lap_time(e.lap.seconds)]), 3)
			"finish":
				finish.call()

	var offer_help := _marshal_hint(hud, session.crashed)
	activity = Activity.new()
	activity.update = func(dt: float, own: DriverInput) -> void:
		var input := own
		if demo:
			input = Autopilot.race_driver(session.car, circuit.line, circuit.profile, session.s)
			if session.state == "ready":
				input.throttle = 1.0
		for e: Dictionary in session.update(dt, input):
			handle.call(e)
		if screen:
			return
		offer_help.call()
		var total := RaceSession.TRIES_PER_DRILL if corner >= 0 else RaceSession.LAPS_PER_STINT
		hud.set_status(I18n.format_text(t.race.tryOf if corner >= 0 else t.race.lapOf, [mini(session.completed() + 1, total), total]))
		if corner < 0:
			hud.set_time(Texts.lap_time(session.lap_time))
		_show_wheel(hud, dt, input, session.guide, session.car)
		_sound_of(session.car, dt, session.state == "driving", not session.on_track and not circuit.barriers, circuit.barriers != null)
	activity.restart = drive_race.bind(corner)
	if not demo:
		activity.demo = drive_race.bind(corner, true)
	activity.car = func() -> Car: return session.car
	activity.marshal = func() -> void:
		for e: Dictionary in session.marshal():
			handle.call(e)
	activity.crashed = session.crashed
	activity.exit = race_menu if demo else finish
