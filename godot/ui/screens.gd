## Alle übrigen Menüseiten. `go` enthält je Knopf einen Aufruf.
class_name Screens
extends RefCounted

const LEVELS: Array[String] = ["full", "some", "none"]
## Tasten je Aktion; muss zu `App._on_key` und `KeyboardInput` passen. "space" heißt in jeder Sprache anders.
const DRIVING := {"steer": [["←", "→"], ["A", "D"]], "throttle": [["↑"], ["W"]], "brake": [["↓"], ["S"]], "pause": [["Esc"]],
	"marshal": [["space"]], "restart": [["R"]], "camera": [["C"]], "sound": [["M"]]}
const MENUS := {"select": [["←", "→"]], "confirm": [["Enter"]], "back": [["Esc"]]}


static func _levels(texts: Dictionary) -> Dictionary:
	var out := {}
	for id: String in LEVELS:
		out[id] = texts[id]
	return out


static func _note(text: String) -> Label:
	return Look.label(text, 1.0, Look.TEXT, Look.INK_2, true)


static func _cell(content: Control, ratio: float) -> Control:
	return Look.middle(Look.grow(content, ratio))


## Alles auf einer Seite ohne Rollen, denn mit dem Sender kann man nicht rollen.
static func controls_screen(back: Callable) -> Control:
	var c: Dictionary = I18n.t.controls
	var table := Look.column(0, [])
	var group := func(title: String, rows: Dictionary) -> void:
		table.add_child(Look.margin(Look.row(10, [_cell(Look.label(title, 1.3, Look.SIGN_600), 4), _cell(Look.label(c.radio, 1.0, Look.SIGN_600, Look.INK_2), 4), _cell(Look.label(c.keyboard, 1.0, Look.SIGN_600, Look.INK_2), 3)]), 0, 10, 0, 2))
		table.add_child(Look.hair(Look.EDGE))
		for id: String in rows:
			var keys := Look.row(4, [])
			var ways: Array = rows[id]
			for i: int in ways.size():
				if i:
					keys.add_child(Look.label(c.or, 1.0))
				for k: String in ways[i]:
					keys.add_child(MenuPage.key_cap(c.space if k == "space" else k))
			var row := Look.row(10, [_cell(Look.label(c.rows[id][0], 1.1, Look.SIGN_600, Look.INK, true), 4), _cell(Look.label(c.rows[id][1], 1.0, Look.TEXT, Look.INK, true), 4), _cell(keys, 3)])
			row.custom_minimum_size.y = 34
			table.add_child(row)
			table.add_child(Look.hair(Look.HAIR, 1))
	group.call(c.driving, DRIVING)
	group.call(c.menus, MENUS)
	return MenuPage.page("controls", MenuPage.header(c.title, back), [MenuPage.at_most(table, 900)], 12)


## Jede Sprache steht in ihrer eigenen Schreibweise da.
static func language_screen(pick: Callable, back: Callable) -> Control:
	var rows := Look.column(0, [])
	for id: String in I18n.LANGUAGE_IDS:
		var item := NavItem.new(Look.middle(Look.label(I18n.LANGUAGES[id].name, 1.4, Look.SIGN)), 12.8, 8, 72).with("language/" + id)
		item.line = true
		item.chosen = id == I18n.language
		item.pressed.connect(pick.bind(id))
		rows.add_child(item)
	rows.add_child(Look.hair())
	return MenuPage.page("language", MenuPage.header(I18n.t.common.language, back), [MenuPage.at_most(rows, 576)])


static func profiles_screen(profiles: Array[Dictionary], current: String, stars_of: Callable, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.profiles
	var rows := Look.column(0, [])
	for p: Dictionary in profiles:
		var item := NavItem.new(Look.row(16, [MenuPage.start_number(p), Look.middle(Look.label(MenuPage.profile_name(p), 1.4, Look.SIGN)), Look.spacer(),
			Look.middle(Look.label(I18n.format_text(t.stars, [stars_of.call(p.id)]), 1.0, Look.TEXT, Look.INK_2)), Look.margin(Control.new(), 24, 0, 0, 0)]), 12.8, 8, 72).with("profile/" + str(p.id))
		item.line = true
		item.chosen = p.id == current
		item.pressed.connect((go.pick as Callable).bind(p.id))
		rows.add_child(item)
	rows.add_child(Look.hair())
	var buttons: Array = [NavItem.button(t.rename, go.rename).with("rename")]
	if profiles.size() < Store.MAX_PROFILES:
		buttons.push_front(NavItem.button(t.add, go.add).with("add"))
	return MenuPage.page("profiles", MenuPage.header(t.title, go.back), [MenuPage.at_most(rows, 576), MenuPage.actions(buttons), MenuPage.at_most(_note(t.hint), 736)])


## Name des gewählten Fahrers. Er wird beim Tippen gespeichert; ohne Tastatur bleibt „Fahrer 2“ stehen.
## `go.remove` darf fehlen.
static func profile_screen(profile: Dictionary, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.profiles
	var input := LineEdit.new()
	input.text = profile.name
	input.placeholder_text = I18n.format_text(t.unnamed, [profile.id])
	input.max_length = Store.MAX_NAME
	input.set_meta("nav", true)
	input.set_meta("key", "name")
	input.add_theme_font_override("font", Look.SIGN)
	input.add_theme_font_size_override("font_size", 26)
	input.add_theme_color_override("font_color", Look.INK)
	input.add_theme_color_override("font_placeholder_color", Look.EDGE)
	input.add_theme_color_override("caret_color", Look.INK)
	for state: String in ["normal", "focus"]:
		var s := Look.flat(Color.WHITE, 4, 15, 10)
		s.border_color = Look.EDGE if state == "normal" else Look.IS_LIGHT
		s.set_border_width_all(2 if state == "normal" else 4)
		input.add_theme_stylebox_override(state, s)
	input.text_changed.connect(go.name)
	var buttons: Array = [NavItem.button(I18n.t.common.done, go.done).first()]
	if go.has("remove"):
		buttons.append(NavItem.button(t.remove, go.remove))
	return MenuPage.page("profile", MenuPage.header(t.rename, go.done), [MenuPage.at_most(Look.column(6.4, [Look.label(t.name, 1.1, Look.SIGN_600), input]), 416), MenuPage.actions(buttons)])


static func remove_profile_screen(profile: Dictionary, remove: Callable, keep: Callable) -> Control:
	var t: Dictionary = I18n.t.profiles
	return MenuPage.page("profile", MenuPage.header(I18n.format_text(t.removeTitle, [MenuPage.profile_name(profile)]), keep), [
		Look.label(t.removeHint, 1.0, Look.TEXT, Look.INK, true), MenuPage.actions([NavItem.button(t.removeNo, keep).first(), NavItem.button(t.removeYes, remove)])])


static func _lesson(id: String, path: Path, stars: int, start: Callable) -> NavItem:
	var arrow := Graphics.lesson_arrow(path) if path else Graphics.brake_arrow()
	var name := Look.label(I18n.t.parking.lessons[id], 1.1, Look.SIGN_600, Look.INK, true)
	name.custom_minimum_size.y = 40
	var state: Control = Look.label(I18n.t.parking.endless, 1.0, Look.SIGN_600) if id in Parking.LOOP_IDS else Graphics.stars(stars)
	state.custom_minimum_size.y = 22.4
	var item := NavItem.new(Look.column(6, [Look.tall(arrow), name, state]), 12.8, 10, 150).with(id)
	# Der Schnitt bleibt oben neben dem Pfeil, sonst läuft er durch den Text.
	item.cut_at = 9.6
	item.cut_height = 51
	item.pressed.connect(start.bind(id))
	return Look.tall(Look.grow(item))


static func parking_screen(driver: Dictionary, data: Dictionary, paths: Dictionary[String, Path], place: String, car: String, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.parking
	var help: String = data.settings.parkingHelp
	var grid := GridContainer.new()
	grid.columns = 3
	grid.mouse_filter = Control.MOUSE_FILTER_IGNORE
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	var ids: Array = Parking.LESSONS.map(func(l: Lesson) -> String: return l.id) + Parking.EXTRA_LESSONS
	for id: String in ids:
		grid.add_child(_lesson(id, paths.get(id), int(data.stars.get(id + "/" + help, 0)), go.start))
	var c: Dictionary = I18n.t.common
	var free := Look.column(16, [
		MenuPage.choice("help", c.help, _levels(t.help), help, go.help),
		Look.label(t.free, 1.3, Look.SIGN_600),
		Look.column(0, [
			MenuPage.selection("place", c.track, Pickers.place_name(place), Pickers.place_hint(place), go.places),
			MenuPage.selection("car", c.car, Pickers.car_name(car), I18n.t.race.cars[car].hint, go.cars, CarPicture.new(car, Vector2(104, 62))), Look.hair()]),
		MenuPage.actions([NavItem.button(t.freeGo, go.free, 1.5).with("free"), Look.middle(NavItem.button(I18n.t.expo.title, go.setup).with("setup"))]),
	])
	return MenuPage.page("parking", MenuPage.header(I18n.t.home.parking, go.back, driver), [Look.tall(Look.row(40, [Look.grow(grid, 1.1), Look.grow(free)]))])


static func _corner(i: int, id: String, map: Drawing, start: Callable) -> NavItem:
	var number := Look.label(str(i + 1), 1.1, Look.SIGN, Look.GOAL)
	number.custom_minimum_size.x = 26
	number.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	var item := NavItem.new(Look.row(9.6, [number, Look.label(Texts.corner_name(id), 1.1, Look.SIGN_600)]), 6.4, 3, 35).with("corner/%d" % i)
	item.line = true
	item.pressed.connect(start.bind(i))
	var mark := func(at: int) -> void:
		map.set_meta("marked", at)
		map.queue_redraw()
	item.shown.connect(mark.bind(i))
	item.focus_exited.connect(mark.bind(-1))
	item.mouse_exited.connect(mark.bind(-1))
	return item


## `best`: Bestzeit mit dieser Strecke und diesem Auto oder NAN
static func race_screen(driver: Dictionary, data: Dictionary, circuit: Circuit, car: String, best: float, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.race
	var c: Dictionary = I18n.t.common
	var track: String = data.settings.raceTrack
	var map := Graphics.track_map(circuit)
	map.custom_minimum_size = Vector2(200, 180)
	var halves := Look.row(19.2, [Look.grow(Look.column(0, [])), Look.grow(Look.column(0, []))])
	var per := ceili(circuit.corners.size() / 2.0)
	for i: int in circuit.corners.size():
		halves.get_child(0 if i < per else 1).add_child(_corner(i, circuit.corners[i].id, map, go.start))
	var figure := Look.column(0, [Look.label(t.ideal if is_nan(best) else t.best, 1.0, Look.TEXT, Look.INK_2), Look.label(Texts.lap_time(circuit.profile.lap_time if is_nan(best) else best), 1.9, Look.FIGURES)])
	var setup := Look.column(16, [
		Look.column(0, [
			MenuPage.selection("track", c.track, Pickers.place_name(track), Pickers.place_hint(track), go.tracks),
			MenuPage.selection("car", c.car, Pickers.car_name(car), t.cars[car].hint, go.cars, CarPicture.new(car, Vector2(104, 62))),
			MenuPage.choice("help", c.help, _levels(t.help), data.settings.raceHelp, go.help), Look.hair()]),
		MenuPage.actions([NavItem.button(t.fiveLaps, (go.start as Callable).bind(-1), 1.5).with("laps").first(), figure]),
		MenuPage.actions([NavItem.button(I18n.t.expo.title, go.setup).with("setup")]),
	])
	return MenuPage.page("race", MenuPage.header(I18n.t.home.race, go.back, driver), [Look.tall(Look.row(40, [
		Look.grow(setup), Look.grow(Look.column(12, [Look.tall(MenuPage.sheet(map)), Look.label(t.drillTitle, 1.3, Look.SIGN_600), halves]))]))])


static func sound_screen(muted: bool, sounds: Dictionary, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.sound
	var rows := Look.column(0, [])
	for key: String in ["all", "voice", "signals", "car"]:
		var on: bool = not muted if key == "all" else sounds[key]
		var state := Look.label(t.on if on else t.off, 1.1, Look.SIGN, Color.WHITE if on else Look.INK)
		state.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		state.custom_minimum_size.x = 44
		if on:
			state.set_meta("fest", true)
		var style := Look.flat(Look.GOAL if on else Color.TRANSPARENT, 4, 8, 3.5)
		style.border_color = Look.GOAL if on else Look.EDGE
		style.set_border_width_all(2)
		var words := Look.grow(Look.column(1.6, [Look.label(t[key], 1.4, Look.SIGN), Look.label(t.hints[key], 1.0, Look.TEXT, Look.INK_2, true)]))
		var content := Look.row(16, [Look.middle(words), Look.middle(Look.panel(style, state)), Look.margin(Control.new(), 14, 0, 0, 0)])
		content.modulate.a = 0.55 if muted and key != "all" else 1.0
		var item := NavItem.new(content, 12.8, 8, 72).with("sound/" + key)
		item.line = true
		if key == "all":
			item.pressed.connect(go.toggle_all)
		else:
			item.pressed.connect((go.toggle as Callable).bind(key))
		rows.add_child(item)
	rows.add_child(Look.hair())
	return MenuPage.page("sound", MenuPage.header(t.title, go.back), [MenuPage.at_most(rows, 640), MenuPage.actions([NavItem.button(I18n.t.common.done, go.back).first()])])


## Ergebnis einer Übung: Die Fahrspur bleibt oben sichtbar.
static func _result(stars: int, title: String, extra: Control, buttons: Array) -> Control:
	var root := MenuPage._root("result")
	var shade := TextureRect.new()
	var gradient := Gradient.new()
	gradient.offsets = [0.4, 0.68]
	gradient.colors = [Color(Look.INK, 0), Color(Look.INK, 0.95)]
	var texture := GradientTexture2D.new()
	texture.gradient = gradient
	texture.fill_to = Vector2(0, 1)
	shade.texture = texture
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(shade)
	var words := Look.label(Look.broken(title, 2.2, Look.SIGN, 560), 2.2, Look.SIGN, Color.WHITE)
	words.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var row := Look.row(19.2, buttons)
	var all := Look.column(14.4, [Graphics.stars(stars, 73.6, true), words, extra, row])
	for c: Control in all.get_children():
		c.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	all.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	all.grow_horizontal = Control.GROW_DIRECTION_BOTH
	all.grow_vertical = Control.GROW_DIRECTION_BEGIN
	all.offset_top = -32
	all.offset_bottom = -32
	root.add_child(all)
	return root


## `go`: again, back und wahlweise next und less_help
static func _result_buttons(stars: int, go: Dictionary) -> Array:
	var less := stars == 3 and go.has("less_help")
	var out: Array = [NavItem.button(I18n.t.common.again, go.again).on_dark()]
	if go.has("next"):
		out.append(NavItem.button(I18n.t.parking.next, go.next).on_dark())
	if less:
		out.append(NavItem.button(I18n.t.parking.lessHelp, go.less_help).on_dark())
	var best := out.size() - 1 if stars == 3 else 0
	(out[best] as NavItem).first()
	out.append(NavItem.button(I18n.t.parking.choose, go.back).on_dark().back())
	return out


static func brake_result_screen(session: BrakeSession, go: Dictionary) -> Control:
	var hits := Look.label(I18n.format_text(I18n.t.parking.brakeHits, [session.in_box(), BrakeSession.BRAKE_TRIES]), 1.0, Look.TEXT, Color("d5dfe3"))
	return _result(session.stars(), I18n.t.spoken.brakeLane[session.advice()], hits, _result_buttons(session.stars(), go))


static func parking_result_screen(result: Dictionary, go: Dictionary) -> Control:
	var legend: Control = null
	if result.scores.any(func(s: Dictionary) -> bool: return s.overshootDeg > 13.0):
		var mark := Look.hair(Look.IS_LIGHT, 9)
		mark.custom_minimum_size.x = 35
		legend = Look.row(9.6, [Look.middle(mark), Look.label(I18n.t.parking.traceLegend, 1.0, Look.TEXT, Color.WHITE)])
	return _result(int(result.stars), Texts.parking_advice(result), legend, _result_buttons(int(result.stars), go))


## Balken ab einer Nulllinie: Die Länge sagt mehr als eine Farbe und geht auch mit Rot-Grün-Schwäche.
static func _loss_bar(loss: float, most: float, strong: bool) -> Drawing:
	var share := maxf(-0.2, loss / most) * 0.8
	var d := Drawing.new(Rect2(0, 0, 96, 34), func(d: Drawing) -> void:
		d.draw_rect(Rect2(16.2, 0, 3, 34), Look.GOAL)
		d.draw_rect(Rect2(19.2 + minf(0.0, share) * 96.0, 9.5, absf(share) * 96.0, 15), Look.IS if strong else Look.EDGE), Vector2(96, 34))
	return d


static func _fixed(c: Label, width: float) -> Label:
	c.custom_minimum_size.x = width
	return Look.middle(c)


## Eine Zeile der Auswertung: Nummer, Name (leer beim Üben), Verlust, Tempo und Tipp
static func _result_row(no: int, name: String, loss: float, speed: float, ideal: float, tip: String, most: float, strong: bool) -> Control:
	var shown := roundf(loss * 100.0) / 100.0
	var lost := ("+" if shown > 0.0 else "−" if shown < 0.0 else "") + Texts.number(absf(shown), 2) + " s"
	var parts: Array = [_fixed(Look.label(str(no), 1.2, Look.SIGN, Look.GOAL), 24)]
	if name:
		parts.append(_cell(Look.label(name, 1.1, Look.SIGN_600, Look.INK, true), 1.0))
	parts.append_array([_loss_bar(loss, most, strong), _fixed(Look.label(lost, 1.1, Look.FIGURES_600), 66),
		_fixed(Look.label("%s (%s)" % [Texts.number(speed * 3.6, 0), Texts.number(ideal * 3.6, 0)], 1.1, Look.FIGURES_600), 66), _cell(Look.label(tip, 1.0, Look.TEXT, Look.INK, true), 1.5)])
	return Look.column(0, [Look.hair(Look.HAIR, 1), Look.row(9.6, parts)])


static func race_result_screen(driver: Dictionary, session: RaceSession, is_record: bool, go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.race
	var circuit := session.circuit
	var results := session.results
	var drilling := session.is_drill()
	var corner := circuit.corners[session.drill] if drilling else null
	var title: String = I18n.format_text(t.drill, [Texts.corner_name(corner.id)]) if drilling else t.tracks[circuit.track.id]
	var header := MenuPage.header(title, go.back, driver)
	if results.is_empty():
		return MenuPage.page("race-result", header, [Look.label(t.empty, 1.9, Look.SIGN, Look.INK, true), MenuPage.actions([NavItem.button(t.driveAgain, go.again, 1.5).first()])])

	var index_of := func(id: String) -> int:
		for i: int in circuit.corners.size():
			if circuit.corners[i].id == id:
				return i
		return -1
	var summary := RaceSession.summarize(results, circuit.corners)
	var worst := RaceSession.recommend(summary)
	# Beim Üben zählt auch ein Hinweis ohne Zeitverlust, es geht ja nur um diese Kurve.
	var advice := worst if worst else summary[0] if drilling else {}
	var most := 0.15
	for r: Dictionary in results if drilling else summary:
		most = maxf(most, r.loss if drilling else r.meanLoss)

	var table := Look.column(0, [])
	var col: Dictionary = t.columns
	var heads: Array = [_fixed(Look.label("", 1.0), 24)]
	if drilling:
		heads = [_fixed(Look.label(col.attempt, 1.0, Look.SIGN_600, Look.INK_2), 24)]
	else:
		heads.append(_cell(Look.label(col.corner, 1.0, Look.SIGN_600, Look.INK_2), 1.0))
	heads.append_array([_fixed(Look.label(col.loss, 1.0, Look.SIGN_600, Look.INK_2), 172), _fixed(Look.label(col.speed, 1.0, Look.SIGN_600, Look.INK_2), 66), _cell(Look.label(col.result if drilling else col.mostly, 1.0, Look.SIGN_600, Look.INK_2), 1.5)])
	table.add_child(Look.hair(Look.EDGE))
	table.add_child(Look.row(9.6, heads))
	if drilling:
		for i: int in results.size():
			var r := results[i]
			table.add_child(_result_row(i + 1, "", r.loss, r.minSpeed, corner.ideal_minimum, Texts.tip_text(r), most, false))
	else:
		for s: Dictionary in summary:
			var i: int = index_of.call(s.corner)
			var delta: Variant = null if is_nan(s.meanBrakeDelta) else s.meanBrakeDelta
			table.add_child(_result_row(i + 1, Texts.corner_name(s.corner), s.meanLoss, s.minSpeed, circuit.corners[i].ideal_minimum,
				Texts.tip_text({"tip": s.tip, "brakeDelta": delta, "apexMiss": s.meanApexMiss}), most, worst and s.corner == worst.corner))

	var left := Look.column(16, [])
	var best := INF
	for lap: Dictionary in session.laps:
		if lap.valid:
			best = minf(best, lap.seconds)
	if not drilling:
		left.add_child(Look.label(t.bestLap if is_finite(best) else t.noCleanLap, 1.3, Look.SIGN_600))
		if is_finite(best):
			left.add_child(Look.row(0, [Look.label(Texts.number(best, 2), 4.6, Look.FIGURES), Look.label(" s", 2.0, Look.SIGN_600)]))
		if is_record:
			left.add_child(Look.label(t.record, 1.2, Look.SIGN_600, Look.GOAL))
	if session.laps:
		left.add_child(_laps(session.laps, best))
		if session.laps.any(func(l: Dictionary) -> bool: return not l.valid):
			left.add_child(_note(t.crossedOut))
	var map := Graphics.track_map(circuit, index_of.call(worst.corner) if worst else session.drill)
	map.custom_minimum_size = Vector2(200, 184)
	left.add_child(MenuPage.sheet(map))

	var say: String = t.keepGoing
	if advice and (advice.tip != "clean" or worst):
		say = Texts.corner_name(corner.id) if drilling else I18n.format_text(t.nextUp, [Texts.corner_name(advice.corner)])
	var buttons: Array = [NavItem.button(t.driveAgain, go.again)]
	if worst and not drilling:
		buttons.push_front(NavItem.button(I18n.format_text(t.drill, [Texts.corner_name(worst.corner)]), (go.drill as Callable).bind(index_of.call(worst.corner))))
	(buttons[0] as NavItem).first()
	var right := Look.column(16, [Look.column(4.8, [Look.label(say, 1.7, Look.SIGN), Look.label(t.advice[advice.tip if advice else "clean"], 1.1, Look.TEXT, Look.INK, true)]),
		MenuPage.actions(buttons), table, _note(t.legend)])
	return MenuPage.page("race-result", header, [Look.row(32, [Look.grow(left, 0.6), Look.grow(right)])])


static func _laps(laps: Array[Dictionary], best: float) -> Control:
	var row := Look.row(0, [])
	for i: int in laps.size():
		var lap := laps[i]
		var fastest: bool = lap.valid and lap.seconds == best
		var time := Look.label(Texts.number(lap.seconds, 2), 1.2, Look.FIGURES_600, Look.INK if lap.valid else Look.INK_2)
		if not lap.valid:
			time.draw.connect(func() -> void: time.draw_line(Vector2(0, time.size.y * 0.55), Vector2(time.get_minimum_size().x, time.size.y * 0.55), Look.INK_2, 2))
		# Der dickere Strich der schnellsten Runde soll die Zahlen darunter nicht verschieben.
		var mark := Look.column(0, [Look.hair(Look.GOAL if fastest else Look.HAIR, 4 if fastest else 2)])
		mark.custom_minimum_size.y = 4
		row.add_child(Look.grow(Look.column(0, [mark, Look.label(str(i + 1), 1.0, Look.TEXT, Look.INK_2), time])))
	return row


## Liegt schmal am Rand über der angehaltenen Fahrt, damit man das Auto noch sieht.
## `go`: resume, camera, exit und wahlweise restart und demo
static func pause_screen(go: Dictionary) -> Control:
	var t: Dictionary = I18n.t.hud
	var root := MenuPage._root("pause")
	# Knopf, der auch zeigt, mit welcher Taste es schneller geht
	var button := func(text: String, press: Callable, key: String = "") -> NavItem:
		var parts: Array = [Look.middle(Look.label(text, 1.3, Look.SIGN_600, Color.WHITE)), Look.spacer()]
		if key:
			parts.append(MenuPage.key_cap(key, true))
		parts.append(Look.margin(Control.new(), 14, 0, 0, 0))
		var item := NavItem.new(Look.row(6, parts), 16, 5, 51.2).on_dark()
		item.pressed.connect(press)
		return item
	var list: Array = [Look.label(t.pause, 2.2, Look.SIGN, Color.WHITE), (button.call(t.resume, go.resume) as NavItem).first().back()]
	if go.has("restart"):
		list.append(button.call(t.restart, go.restart, "R"))
	if go.has("demo"):
		list.append(button.call(t.demo, go.demo))
	list.append(button.call(t.camera, go.camera, "C"))
	list.append(button.call(t.exit, go.exit))
	var column := Look.column(11.2, list)
	column.alignment = BoxContainer.ALIGNMENT_CENTER
	var box := Look.panel(Look.flat(Color(Look.INK, 0.95), 0, Look.PAGE, Look.PAGE), column)
	box.custom_minimum_size.x = 304
	box.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	box.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(box)
	return root
