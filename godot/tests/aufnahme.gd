## Zeichnet Strecken und Fahrten auf. An diesen Werten fällt später jede ungewollte Änderung auf.
## Aufruf über tools/godot/aufnehmen.sh.
class_name Aufnahme
extends RefCounted

const FRAME := 1.0 / 60.0
## Jedes sechste Bild wird festgehalten, zehnmal in der Sekunde.
const JEDES := 6
## So viel wird das Auto zur Probe verschoben, m: mehr als jeder Rundungsunterschied zwischen zwei Rechnern.
const STOSS := 1e-12
const SPALTEN := ["bild", "x", "y", "heading", "vx", "vy", "yawRate", "steerAngle", "z", "pitch", "roll", "airborne", "rolledOver"]
const BELAEGE := ["ASPHALT", "GRASS", "CARPET", "CLAY", "CLAY_GRASS"]


## Dateiname ohne Endung -> wie der Inhalt entsteht. Die übrigen Dateien im Ordner sind feste Werte.
static func alle() -> Dictionary[String, Callable]:
	var out: Dictionary[String, Callable] = {"autos": autos, "parkplatz": parkplatz, "auto": fahrten, "banden": banden, "uebungen": uebungen, "saetze": saetze}
	for id: String in Tracks.TRACK_IDS:
		var track := Tracks.TRACKS[id]
		out["strecke-" + id] = strecke.bind(id)
		if track.terrain:
			out["gelaende-" + id] = gelaende.bind(id)
		for car: String in track.cars:
			out["rennen-%s-%s" % [id, car]] = rennen.bind(id, car, "sauber")
			out["wild-%s-%s" % [id, car]] = rennen.bind(id, car, "wild")
		out["helfer-" + id] = rennen.bind(id, track.cars[0], "helfer")
		out["kurve-" + id] = rennen.bind(id, track.cars[0], "kurve")
		out["frei-" + id] = frei.bind(id, track.cars[-1])
	return out


# ---------------------------------------------------------------- Zahlen

## Neun Stellen: weit genauer als jede erlaubte Abweichung. Unendlich und fehlende Zahlen werden zu `null`.
static func r(v: float) -> Variant:
	return String.num(v, 9).to_float() + 0.0 if is_finite(v) else null


static func reihe(v: Variant) -> Array:
	var out := []
	for x: float in v:
		out.append(r(x))
	return out


static func stellen(punkte: Array) -> Array:
	return punkte.map(func(p: Vec2) -> Array: return [r(p.x), r(p.y)])


static func schlicht(v: Variant) -> Variant:
	if v is float:
		return r(v)
	if v is Array or v is PackedFloat64Array:
		var liste := []
		for x: Variant in v:
			liste.append(schlicht(x))
		return liste
	if v is Dictionary:
		var out := {}
		for k: Variant in v:
			out[k] = schlicht(v[k])
		return out
	if v is Object:
		return felder(v)
	return v


## Alle Felder eines Datenobjekts mit den Namen in den Dateien: `yaw_rate` heißt dort `yawRate`.
static func felder(o: Object) -> Dictionary:
	var out := {}
	for p: Dictionary in o.get_property_list():
		if p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE and o.get(p.name) != null:
			out[String(p.name).to_camel_case()] = schlicht(o.get(p.name))
	return out


static func spanne(b: Span) -> Variant:
	return {"from": r(b.from), "to": r(b.to)} if b else null


static func weg(p: Path) -> Dictionary:
	var punkte := []
	for q: PathPoint in p.points:
		punkte.append([r(q.x), r(q.y), r(q.s), r(q.heading), r(q.curvature)])
	return {"length": r(p.length), "closed": p.closed, "step": r(p.step()), "points": punkte}


static func kurven(p: Path) -> Array:
	return p.corners().map(func(c: PathCorner) -> Dictionary: return {"sEntry": r(c.s_entry), "sExit": r(c.s_exit), "dir": c.dir, "entryHeading": r(c.entry_heading), "exitHeading": r(c.exit_heading)})


static func rennkurven(c: Circuit) -> Array:
	return c.corners.map(func(k: RaceCorner) -> Dictionary: return {"id": k.id, "dir": k.dir, "sBrake": r(k.s_brake), "sEntry": r(k.s_entry), "sApex": r(k.s_apex), "sExit": r(k.s_exit),
		"needsBrake": k.needs_brake, "idealSpeed": r(k.ideal_speed), "idealMinimum": r(k.ideal_minimum), "from": r(k.from), "to": r(k.to), "idealTime": r(k.ideal_time)})


# ---------------------------------------------------------------- Fahrten

static func lage(bild: int, c: Car, zusatz: Callable) -> Array:
	var out := [bild, r(c.x), r(c.y), r(c.heading), r(c.vx), r(c.vy), r(c.yaw_rate), r(c.steer_angle), r(c.z), r(c.pitch), r(c.roll), int(c.airborne), int(c.rolled_over)]
	if zusatz.is_valid():
		out.append_array(zusatz.call())
	return out


## Eingaben je Bild, Lage des Autos zehnmal in der Sekunde und alle Ereignisse mit ihrem Bild.
## `fahrer` liefert die Eingabe im Bild n, `schritt` die Ereignisse eines Schritts.
static func aufnehmen(car: Car, sekunden: float, fahrer: Callable, schritt: Callable, zusatz := Callable(), ende := Callable()) -> Dictionary:
	var eingaben := []
	var lagen := [lage(0, car, zusatz)]
	var ereignisse := []
	for n: int in range(1, int(sekunden * 60) + 1):
		if ende.is_valid() and ende.call():
			break
		# Vor dem Fahren gerundet, damit das Nachspielen genau dieselben Werte bekommt.
		var e: DriverInput = fahrer.call(n)
		e = DriverInput.new(snappedf(e.steer, 0.0001), snappedf(e.throttle, 0.0001))
		e = DriverInput.new(String.num(e.steer, 4).to_float(), String.num(e.throttle, 4).to_float())
		eingaben.append([e.steer, e.throttle])
		for x: Variant in schritt.call(e, n):
			ereignisse.append([n, schlicht(x)])
		if n % JEDES == 0:
			lagen.append(lage(n, car, zusatz))
	return {"eingaben": eingaben, "lagen": lagen, "ereignisse": ereignisse}


## Sprünge und Stöße verstärken winzige Unterschiede, bis es eine andere Fahrt ist. Fährt dieselben Eingaben
## mit minimal verschobenem Auto noch einmal und liefert das letzte Bild, bis zu dem beide übereinstimmen.
static func verlaesslich(a: Dictionary, car: Car, schritt: Callable) -> int:
	var anzahl: int = a.eingaben.size()
	for n: int in range(1, anzahl + 1):
		if n == 30:
			car.x += STOSS
		var e: Array = a.eingaben[n - 1]
		schritt.call(DriverInput.new(e[0], e[1]), n)
		if n % JEDES:
			continue
		@warning_ignore("integer_division")
		var soll: Array = a.lagen[n / JEDES]
		if MathUtil.hypot(car.x - soll[1], car.y - soll[2]) > 1e-5:
			return maxi(0, n - 60)
	return anzahl


# ------------------------------------------------------ Autos und Strecken

static func autos() -> Dictionary:
	var specs := {}
	var abgeleitet := {}
	for id: String in CarSpec.CARS:
		var spec := CarSpec.CARS[id]
		specs[id] = felder(spec)
		var antrieb := []
		for p: Array in [[0, 1], [0, 0.3], [3, 1], [3, 0.4], [6, 1], [9, 1], [-1, 0.5]]:
			antrieb.append([p[0], p[1], r(CarSpec.motor_force(spec, p[0], p[1]))])
		abgeleitet[id] = {"tipLimit": r(CarSpec.tip_limit(spec)), "liftForce": r(CarSpec.lift_force(spec)), "motorForce": antrieb}
	var keys := {}
	var cars := {"lot": Garage.free_cars("lot")}
	for id: String in Tracks.TRACK_IDS:
		cars[id] = Garage.free_cars(id)
		for car: String in Tracks.TRACKS[id].cars:
			keys[id + " " + car] = Tracks.lap_key(id, car)
	return {"specs": specs, "abgeleitet": abgeleitet, "lapKeys": keys, "freeCars": cars,
		"dragForce": [-5, -0.1, 0, 0.1, 2, 9].map(func(v: float) -> Array: return [v, r(CarSpec.drag_force(v))])}


## Strecke samt Ideallinie; Tempo und Kurven hängen vom Auto ab.
static func strecke(id: String) -> Dictionary:
	var track := Tracks.TRACKS[id]
	var erste: Circuit
	var je_auto := {}
	for car: String in track.cars:
		var c := Circuit.build_circuit(track, CarSpec.CARS[car])
		if not erste:
			erste = c
		# Mit begrenztem Gas und begrenzter Bremse rücken die Bremspunkte.
		var sanft := Circuit.build_circuit(track, CarSpec.CARS[car], PedalLimits.new(0.6, 0.5))
		je_auto[car] = {"target": reihe(c.profile.target), "brakeLimit": reihe(c.profile.brake_limit), "lapTime": r(c.profile.lap_time), "corners": rennkurven(c),
			"sanft": {"lapTime": r(sanft.profile.lap_time), "corners": rennkurven(sanft)}}
	return {"center": weg(erste.center), "centerCorners": kurven(erste.center), "room": {"left": reihe(erste.room.left), "right": reihe(erste.room.right)},
		"line": weg(erste.line), "bridge": spanne(erste.bridge), "autos": je_auto}


static func parkplatz() -> Dictionary:
	var lessons := []
	for l: Lesson in Parking.LESSONS:
		var b := Parking.build_lesson(l)
		lessons.append({"id": l.id, "path": weg(b.path), "corners": kurven(b.path), "cones": stellen(b.cones), "finish": stellen(b.finish)})
	var loops := {}
	for id: String in Parking.LOOP_IDS:
		var loop: Loop = Parking.LOOPS[id]
		loops[id] = {"links": weg(Parking.loop_path(loop)), "rechts": weg(Parking.loop_path(loop, -1)), "cones": stellen(Parking.loop_cones(loop))}
	return {"lessons": lessons, "loops": loops}


static func gelaende(id: String) -> Dictionary:
	var track := Tracks.TRACKS[id]
	var c := Circuit.build_circuit(track, CarSpec.CARS[track.cars[0]])
	var relief := c.land.relief
	var proben := []
	var y := relief.min_y + 0.23
	while y < relief.min_y + relief.ny * Relief.CELL:
		var x := relief.min_x + 0.31
		while x < relief.min_x + relief.nx * Relief.CELL:
			var p := Vec2.new(x, y)
			proben.append([r(x), r(y), r(relief.height(x, y)), r(relief.height(x, y, true)), r(relief.edge_at(p)), int(relief.on_bank(p))])
			x += 0.7
		y += 0.7
	var abstand := []
	for i: int in range(0, c.line.points.size(), 25):
		var p := c.line.points[i]
		abstand.append(r(c.land.boards.clearance(p, p.heading + PI / 2, 5)))
	return {"minX": r(relief.min_x), "minY": r(relief.min_y), "nx": relief.nx, "ny": relief.ny, "bridge": spanne(relief.bridge),
		"spalten": ["x", "y", "height", "heightDeck", "edgeAt", "onBank"], "proben": proben,
		"laneHeight": relief.center.points.map(func(p: PathPoint) -> Variant: return r(relief.lane_height(p.s))),
		"rails": relief.rails().map(stellen), "bankBoards": relief.bank_boards().map(stellen), "boardsClearance": abstand}


# ------------------------------------------------------------ Auto, Banden

static func belag(name: String) -> Surface:
	return [Surface.ASPHALT, Surface.GRASS, Surface.CARPET, Surface.CLAY, Surface.CLAY_GRASS][BELAEGE.find(name)]


## Gas, Kurven beider Richtungen, Vollbremsung, Stillstand, Rückwärtsgang
static func programm(n: int) -> DriverInput:
	var t := n / 60.0
	if t < 1.5:
		return DriverInput.new(0, 0.5)
	if t < 6:
		return DriverInput.new(0.55 * sin((t - 1.5) * 1.9), 0.45 + 0.3 * sin(t * 2.3))
	if t < 7.5:
		return DriverInput.new(0.1, -0.8)
	if t < 8.2:
		return DriverInput.new(0, 0)
	return DriverInput.new(-0.4, -0.6) if t < 10 else DriverInput.new(0.9, 1)


static func geradeaus(n: int) -> DriverInput:
	return DriverInput.new(0.02, 0.9 if n < 50 else 0.6 if n < 130 else -0.3)


static func _fahrt(id: String, flaeche: String, boden: Variant, fahrer: Callable, sekunden: float, tempo := 0.0) -> Dictionary:
	var car := Car.new(CarSpec.CARS[id])
	var ground := Callable() if boden == null else Boeden.nach_name(boden)
	car.reset(0, 0, 0, tempo, ground)
	var landungen := []
	var a := aufnehmen(car, sekunden, fahrer, func(e: DriverInput, n: int) -> Array:
		car.update(FRAME, e, belag(flaeche), ground)
		var hart := car.take_landing()
		if hart:
			landungen.append([n, r(hart)])
		return [])
	return {"auto": id, "belag": flaeche, "boden": boden, "tempo": tempo, "eingaben": a.eingaben, "lagen": a.lagen, "landungen": landungen}


static func fahrten() -> Dictionary:
	var ruhig: Array[String] = []
	var schwankend: Array[String] = []
	for id: String in CarSpec.CARS:
		(schwankend if CarSpec.CARS[id].sway else ruhig).append(id)
	var out := []
	for id: String in CarSpec.CARS:
		out.append(_fahrt(id, "ASPHALT", null, programm, 12))
	for f: String in ["GRASS", "CARPET", "CLAY", "CLAY_GRASS"]:
		out.append(_fahrt(ruhig[1], f, null, programm, 12))
	for boden: String in ["huegel", "sprung", "kissen", "hang"]:
		var kurz := boden in ["sprung", "kissen"]
		for id: String in ruhig.slice(-2) + schwankend:
			out.append(_fahrt(id, "CLAY", boden, geradeaus if kurz else programm, 4 if kurz else 10, 3 if boden == "sprung" else 0))
	var flaechen := {}
	for f: String in BELAEGE:
		flaechen[f] = felder(belag(f))
	return {"spalten": SPALTEN, "flaechen": flaechen, "fahrten": out}


static func banden() -> Dictionary:
	var linien: Array[Array] = [
		[Vec2.new(-2, -2), Vec2.new(8, -2), Vec2.new(8, 3), Vec2.new(-2, 3), Vec2.new(-2, -2)],
		[Vec2.new(3, 0.4), Vec2.new(5, 0.9)],
	]
	var b := Barriers.new(linien)
	var car := Car.new(CarSpec.CARS.stock)
	car.reset(0, 0, 0)
	var stoesse := []
	var a := aufnehmen(car, 15, func(n: int) -> DriverInput: return DriverInput.new(0.5 * sin(n / 37.0), 0.45 if n % 240 < 180 else -0.5), func(e: DriverInput, n: int) -> Array:
		var hart := b.drive(car, FRAME, e, Surface.CARPET)
		if hart > 0.05:
			stoesse.append([n, r(hart)])
		return [])
	var abstand := []
	for k: int in 24:
		abstand.append([k, r(b.clearance(Vec2.new(1, 0), k * PI / 12, 12))])
	return {"linien": linien.map(stellen), "auto": "stock", "belag": "CARPET", "clearance": {"von": [1, 0], "max": 12, "werte": abstand},
		"eingaben": a.eingaben, "lagen": a.lagen, "stoesse": stoesse}


# ------------------------------------------------------------- Rennstrecke

## Zu schnell und mit zitternder Hand: fliegt ab, stößt an, kippt um.
static func schlecht(gut: DriverInput, n: int) -> DriverInput:
	return DriverInput.new(clampf(gut.steer + 0.35 * sin(n / 23.0) + 0.2 * sin(n / 7.0), -1, 1), clampf(gut.throttle * 1.3 + 0.12, -1, 1))


static func rennen(id: String, auto: String, art: String) -> Dictionary:
	var spec := CarSpec.CARS[auto]
	var circuit := Circuit.build_circuit(Tracks.TRACKS[id], spec)
	var kurve := 1 if art == "kurve" else -1
	## In diesen Bildern wird der Streckenposten gerufen, egal was das Auto macht.
	var rufe := [300, 700, 720, 1500] if art == "helfer" else []
	var schritt := func(x: RaceSession, e: DriverInput, n: int) -> Array:
		var neu: Array = x.marshal() if n in rufe else []
		return neu + x.update(FRAME, e)
	var s := RaceSession.new(circuit, spec, kurve)
	var ergebnisse := []
	var a := aufnehmen(s.car, 60 if art == "sauber" else 45, func(n: int) -> DriverInput:
		if s.state == "ready":
			return DriverInput.new(0, 1)
		var gut := Autopilot.race_driver(s.car, circuit.line, circuit.profile, s.s)
		return schlecht(gut, n) if art == "wild" else gut, func(e: DriverInput, n: int) -> Array:
		var events: Array = schritt.call(s, e, n)
		for x: Dictionary in events:
			if x.type == "corner":
				ergebnisse.append([n, x.result])
		return events, func() -> Array: return [r(s.s), int(s.on_track), r(s.guide), r(s.lap_time), int(s.crashed())], func() -> bool: return s.state == "finished")
	var probe := RaceSession.new(circuit, spec, kurve)
	var bis := verlaesslich(a, probe.car, func(e: DriverInput, n: int) -> void: schritt.call(probe, e, n))
	## Die Auswertung nutzt nur Kurven aus dem vergleichbaren Teil der Fahrt.
	var sicher: Array[Dictionary] = []
	for x: Array in ergebnisse:
		if x[0] <= bis:
			sicher.append(x[1])
	var out := {"strecke": id, "auto": auto, "options": {"corner": 1} if art == "kurve" else {}, "rufe": rufe, "sicherBis": bis, "spalten": SPALTEN + ["s", "onTrack", "guide", "lapTime", "crashed"]}
	out.merge(a)
	out.merge({"summaryAus": sicher.size(), "summary": schlicht(RaceSession.summarize(sicher, circuit.corners))})
	return out


static func frei(id: String, auto: String) -> Dictionary:
	var spec := CarSpec.CARS[auto]
	var circuit := Circuit.build_circuit(Tracks.TRACKS[id], spec)
	var rufe := [500, 900, 1300]
	var schritt := func(x: FreeDrive, e: DriverInput, n: int) -> Array:
		var ruf := n in rufe or x.crashed()
		if ruf:
			x.marshal()
		x.update(FRAME, e)
		return [{"type": "marshal"}] if ruf else []
	var f := FreeDrive.new(circuit, spec)
	var ort := [0.0]
	var a := aufnehmen(f.car, 40, func(n: int) -> DriverInput:
		ort[0] = circuit.line.project(f.car, ort[0], 5).s
		return schlecht(Autopilot.race_driver(f.car, circuit.line, circuit.profile, ort[0]), n), func(e: DriverInput, n: int) -> Array: return schritt.call(f, e, n),
		func() -> Array: return [int(f.on_track), int(f.crashed())])
	var probe := FreeDrive.new(circuit, spec)
	var bis := verlaesslich(a, probe.car, func(e: DriverInput, n: int) -> void: schritt.call(probe, e, n))
	var out := {"strecke": id, "auto": auto, "rufe": rufe, "rufNachUnfall": true, "sicherBis": bis, "spalten": SPALTEN + ["onTrack", "crashed"]}
	out.merge(a)
	return out


# --------------------------------------------------------------- Parkplatz

## Lenkt mit Verspätung: So entstehen die Hinweise zum Zurücklenken.
static func verzoegert(bilder: int) -> Callable:
	var warten := []
	return func(steer: float) -> float:
		warten.append(steer)
		return warten.pop_front() if warten.size() > bilder else 0.0


static func uebungen() -> Dictionary:
	var lessons := []
	for l: Lesson in Parking.LESSONS:
		for bilder: int in [0, 14, 30]:
			lessons.append(_uebung(l, bilder))
	var loops := []
	for id: String in Parking.LOOP_IDS:
		for bilder: int in [0, 25]:
			loops.append(_rundkurs(id, bilder))
	var bremsen := []
	for id: String in CarSpec.CARS:
		for p: Array in [[1.0, 1.0], [0.6, 0.5]]:
			bremsen.append(_bremsen(id, p[0], p[1]))
	return {"lessons": lessons, "loops": loops, "bremsen": bremsen}


static func _uebung(l: Lesson, bilder: int) -> Dictionary:
	var s := ParkingSession.new(Parking.build_lesson(l), "full")
	var spaet := verzoegert(bilder)
	var a := aufnehmen(s.car, 90, func(_n: int) -> DriverInput:
		return DriverInput.new(0, 1) if s.state == "ready" else DriverInput.new(spaet.call(Autopilot.ideal_steer(s.car, s.course.path, s.s)), 0.28),
		func(e: DriverInput, _n: int) -> Array: return s.update(FRAME, e), func() -> Array: return [r(s.s), r(s.guide)], func() -> bool: return s.state == "finished")
	var out := {"id": l.id, "help": "full", "verzoegerung": bilder, "spalten": SPALTEN + ["s", "guide"]}
	out.merge(a)
	out.umgefallen = range(s.cones.size()).filter(func(i: int) -> bool: return s.cones[i].hit)
	return out


static func _rundkurs(id: String, bilder: int) -> Dictionary:
	var s := LoopSession.new(id, CarSpec.CARS.trainer, "some")
	var spaet := verzoegert(bilder)
	var rufe := [900] if bilder else []
	var a := aufnehmen(s.car, 75, func(n: int) -> DriverInput:
		if s.state == "ready":
			return DriverInput.new(0, 1)
		# Zwischendurch voll einlenken, bis das Auto andersherum fährt
		if bilder and n > 2400 and n < 2475:
			return DriverInput.new(1, 0.5)
		return DriverInput.new(spaet.call(Autopilot.ideal_steer(s.car, s.path(), s.s)), 0.5), func(e: DriverInput, n: int) -> Array:
		if n in rufe:
			s.marshal()
		return s.update(FRAME, e), func() -> Array: return [r(s.s), s.dir, s.laps])
	var out := {"id": id, "auto": "trainer", "help": "some", "verzoegerung": bilder, "rufe": rufe, "spalten": SPALTEN + ["s", "dir", "laps"]}
	out.merge(a)
	return out


static func _bremsen(id: String, gas: float, brake: float) -> Dictionary:
	var s := BrakeSession.new(CarSpec.CARS[id], PedalLimits.new(gas, brake))
	var stand := {"versuch": 0, "vorher": s.state}
	# Jeder Versuch anders: genau, zu früh, zu spät, zu langsam, genau
	var a := aufnehmen(s.car, 60, func(_n: int) -> DriverInput:
		if stand.vorher == "stopped" and s.state == "ready":
			stand.versuch += 1
		stand.vorher = s.state
		var gut := BrakeSession.brake_driver(s).throttle
		if s.state == "driving":
			match stand.versuch:
				1: return DriverInput.new(0, gas if s.car.x < s.plan.line - 1.5 else -brake)
				2: return DriverInput.new(0, gas if s.car.x < s.plan.box else -brake)
				3: return DriverInput.new(0, 0.4 * gas if s.car.x < s.plan.line else -brake)
		return DriverInput.new(0, gut * (gas if gut > 0 else brake)), func(e: DriverInput, _n: int) -> Array: return s.update(FRAME, e), Callable(), func() -> bool: return s.state == "finished")
	return {"auto": id, "pedals": {"gas": gas, "brake": brake}, "plan": {"line": r(s.plan.line), "box": r(s.plan.box), "speed": r(s.plan.speed), "distance": r(s.plan.distance)},
		"eingaben": a.eingaben, "ereignisse": a.ereignisse, "stars": s.stars(), "advice": s.advice()}


# ------------------------------------------------------------------ Texte

static func _ergebnis(verdicts: Array, cones: int, lost: bool, gate: bool) -> Dictionary:
	return {"stars": 1, "scores": verdicts.map(func(v: String) -> Dictionary: return {"verdict": v}), "conesHit": cones, "lost": lost, "throughGate": gate}


## Sätze und Zahlen, die sich aus Ergebnissen zusammensetzen
static func saetze() -> Dictionary:
	var fahrten_ := [_ergebnis(["clean"], 0, false, true), _ergebnis(["clean", "ok"], 0, false, true), _ergebnis(["ok", "late", "missed"], 2, false, true),
		_ergebnis(["snapped", "short"], 0, true, false), _ergebnis(["clean"], 0, true, true), _ergebnis(["clean"], 1, false, true),
		_ergebnis(["clean"], 3, false, true), _ergebnis(["ok"], 0, false, false), _ergebnis([], 0, false, true)]
	var vorher := I18n.language
	var out := {}
	for id: String in I18n.LANGUAGE_IDS:
		I18n.set_language(id)
		var tipps := []
		for tip: String in I18n.t.race.tips:
			for delta: Variant in [1.26, -2.04, null]:
				var x := {"tip": tip, "apexMiss": 0.34}
				if delta != null:
					x.brakeDelta = delta
				tipps.append([x, Texts.tip_text(x)])
		out[id] = {
			"number": [[0, 1], [0.25, 1], [-0.04, 1], [1234.5, 1], [12345.678, 2], [7.005, 2], [3, 0]].map(func(p: Array) -> Array: return [p[0], p[1], Texts.number(p[0], p[1])]),
			"lapTime": [0, 9.999, 15.42, 61.3].map(func(v: float) -> Array: return [v, Texts.lap_time(v)]),
			"tipText": tipps,
			"parkingAdvice": fahrten_.map(func(f: Dictionary) -> Array: return [f, Texts.parking_advice(f)]),
		}
	I18n.set_language(vorher)
	return out
