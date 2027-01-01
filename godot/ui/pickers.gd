## Auswahlseiten für Strecken, Autos und Orte; sie füllen sich aus den Strecken- und Autodaten.
class_name Pickers
extends RefCounted


## Ein Eintrag der Liste
class Entry extends RefCounted:
	var id: String
	var name: String
	var hint: String
	## Statt `hint` in der Liste
	var note := ""
	## Zum Beispiel die Bestzeit
	var figure := NAN
	var offroad := false
	## Bekommt die Mindestgröße; wird zweimal gebraucht: klein in der Liste, groß in der Vorschau
	var picture: Callable


static func car_name(id: String) -> String:
	return I18n.t.race.cars[id].name


static func place_name(place: String) -> String:
	return I18n.t.parking.freeLot if place == "lot" else I18n.t.race.tracks[place]


static func place_hint(place: String) -> String:
	return I18n.t.parking.freeLotHint if place == "lot" else I18n.t.race.trackHints[place]


static func _car(id: String, best: float = NAN) -> Entry:
	var e := Entry.new()
	e.id = id
	e.name = car_name(id)
	e.hint = I18n.t.race.cars[id].hint
	e.figure = best
	e.offroad = CarSpec.CARS[id].body not in ["touring", "gt", "prototype"]
	e.picture = func(least: Vector2) -> Control: return CarPicture.new(id, least)
	return e


static func _place(id: String, best: float = NAN) -> Entry:
	var e := Entry.new()
	e.id = id
	e.name = place_name(id)
	e.hint = place_hint(id)
	e.figure = best
	e.offroad = id != "lot" and Tracks.TRACKS[id].terrain != null
	e.picture = func(least: Vector2) -> Control:
		if id == "lot":
			var p := Look.label("P", least.y / 20.0, Look.SIGN)
			p.custom_minimum_size = least
			p.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			p.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			return p
		var sketch := Graphics.track_sketch(Tracks.TRACKS[id])
		sketch.custom_minimum_size = least
		return sketch
	return e


static func _row(e: Entry, chosen: bool, pick: Callable) -> NavItem:
	var words := Look.grow(Look.column(1.6, [Look.label(e.name, 1.4, Look.SIGN), Look.label(e.note if e.note else e.hint, 1.0, Look.TEXT, Look.INK_2, true)]))
	var parts: Array = [Look.middle(words)]
	if e.picture.is_valid():
		parts.push_front(Look.middle(e.picture.call(Vector2(96, 62))))
	var item := NavItem.new(Look.row(16, parts), 12.8, 6, 72)
	item.line = true
	item.chosen = chosen
	item.key = e.id
	item.pressed.connect(pick.bind(e.id))
	return item


## Liste nach Onroad und Offroad, daneben groß, was gerade angewählt ist. Wählen führt sofort zurück.
static func _screen(title: String, entries: Array[Entry], selected: String, pick: Callable, back: Callable, lead: Entry = null) -> Control:
	var t: Dictionary = I18n.t.pick
	var preview := MenuPage.sheet(Look.column(6.4, []), 20.8)
	var content: VBoxContainer = preview.get_child(0)
	var show := func(e: Entry) -> void:
		if content.get_meta("id", "") == e.id:
			return
		content.set_meta("id", e.id)
		for c: Node in content.get_children():
			content.remove_child(c)
			c.queue_free()
		content.add_child(Look.tall(e.picture.call(Vector2(200, 160)) if e.picture.is_valid() else Look.spacer()))
		content.add_child(Look.label(e.name, 2.0, Look.SIGN))
		content.add_child(Look.label(e.hint, 1.0, Look.TEXT, Look.INK, true))
		if not is_nan(e.figure):
			content.add_child(Look.label(t.bestLabel, 1.0, Look.TEXT, Look.INK_2))
			content.add_child(Look.label(Texts.lap_time(e.figure), 1.9, Look.FIGURES))
	var list := Look.column(0, [])
	var add := func(e: Entry) -> void:
		var item := _row(e, e.id == selected, pick)
		item.shown.connect(show.bind(e))
		list.add_child(item)
	var first := entries[0]
	if lead:
		add.call(lead)
		first = lead if selected == lead.id else first
	for offroad: bool in [false, true]:
		var group := entries.filter(func(e: Entry) -> bool: return e.offroad == offroad)
		if group.is_empty():
			continue
		list.add_child(Look.margin(Look.label(t.offroad if offroad else t.onroad, 1.3, Look.SIGN_600), 0, 0 if list.get_child_count() == 0 else 14, 0, 6))
		for e: Entry in group:
			add.call(e)
			if e.id == selected:
				first = e
		list.add_child(Look.hair())
	show.call(first)
	Look.grow(list)
	return MenuPage.page("pick", MenuPage.header(title, back), [Look.tall(Look.row(40, [Look.grow(MenuPage.scroller(list)), Look.grow(preview)]))], 20.8, true)


## `best`: Bestzeit mit einem Auto oder NAN
static func car_picker(ids: Array[String], selected: String, pick: Callable, back: Callable, best: Callable = Callable()) -> Control:
	var list: Array[Entry] = []
	for id: String in ids:
		list.append(_car(id, best.call(id) if best.is_valid() else NAN))
	return _screen(I18n.t.pick.car, list, selected, pick, back)


## Für welches Auto Expo und EPA gelten; "all" = alle ohne eigene Werte
static func setup_picker(ids: Array[String], selected: String, has_own: Callable, pick: Callable, back: Callable) -> Control:
	var t: Dictionary = I18n.t.expo
	var all := Entry.new()
	all.id = "all"
	all.name = t.allCars
	all.hint = t.allCarsHint
	var list: Array[Entry] = []
	for id: String in ids:
		var e := _car(id)
		e.note = t.own if has_own.call(id) else t.shared
		list.append(e)
	return _screen(t.pickCar, list, selected if selected else "all", pick, back, all)


## `best`: Bestzeit mit dem Auto, das dort gewählt ist, oder NAN
static func track_picker(selected: String, pick: Callable, back: Callable, best: Callable) -> Control:
	var list: Array[Entry] = []
	for id: String in Tracks.TRACK_IDS:
		list.append(_place(id, best.call(id)))
	return _screen(I18n.t.pick.track, list, selected, pick, back)


static func place_picker(selected: String, pick: Callable, back: Callable) -> Control:
	var list: Array[Entry] = [_place("lot")]
	for id: String in Tracks.TRACK_IDS:
		list.append(_place(id))
	return _screen(I18n.t.pick.place, list, selected, pick, back)
