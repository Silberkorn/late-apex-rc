## Fahren ohne Runden: Niemand weiß, wo auf der Strecke das Auto ist, auch rückwärts oder quer ist erlaubt.
class_name FreeDrive
extends RefCounted

## Halbe Autobreite: Erst wenn das ganze Auto daneben ist, gilt es als neben der Bahn.
const HALF_CAR := 0.1
## In diesem Umkreis wird zwischen Banden nach einer erreichbaren Fahrbahn gesucht, m
const LANE_REACH := 3.0
## So weit muss ein Auto falsch herum fahren, damit das als neue Fahrtrichtung gilt, m
const TURNED := 3.0

var car: Car
var on_track := true
var _circuit: Circuit
var _upright: Upright
var _watch: CrashWatch
var _spot: HelpSpot
## Wo das Auto zuletzt auf Rädern und auf der Strecke war
var _last := Vec2.new()
var _last_on_deck := false
## Fahrtrichtung auf der Strecke, und wo das Auto zuletzt so herum stand
var _direction := 1
var _faced_at := Vec2.new()
## Nur im Gelände
var _level: Level
var _ground := Callable()


func _init(circuit: Circuit, spec: CarSpec) -> void:
	_circuit = circuit
	car = Car.new(spec)
	var start := circuit.line.at(0.0)
	if circuit.land:
		_level = Level.new(circuit.land.relief, car)
		_ground = _level.ground
	car.reset(start.x, start.y, start.heading, 0.0, _ground)
	_upright = Upright.new(car, _ground)
	_watch = CrashWatch.new(car)
	_spot = HelpSpot.new(circuit.line)
	_remember()


func _remember() -> void:
	_last.x = car.x
	_last.y = car.y
	_last_on_deck = _level != null and _level.on_deck
	var line := _circuit.line
	var faces := -1 if cos(car.heading - line.at(line.project(car).s).heading) < 0.0 else 1
	# Wer hängen bleibt oder einen Hang hinunterrutscht, dreht sich leicht um. Erst wer so herum weiterfährt, will das auch.
	if faces != _direction and MathUtil.dist(car.x, car.y, _faced_at.x, _faced_at.y) < TURNED:
		return
	_direction = faces
	_faced_at.x = car.x
	_faced_at.y = car.y


## Hinter einer Bande kommt das Auto nicht allein zurück.
func crashed() -> bool:
	return _watch.crashed() or (_circuit.barriers != null and not on_track)


func _on_bridge(s: float) -> bool:
	return _circuit.bridge != null and s > _circuit.bridge.from and s < _circuit.bridge.to


## Der Streckenposten stellt das Auto dort auf die Strecke, wo es gerade fährt oder abgeflogen ist, in Fahrtrichtung.
func marshal() -> void:
	var line := _circuit.line
	# Auf und unter der Brücke liegen zwei Fahrbahnen übereinander: die nehmen, auf der das Auto war.
	var left: PathPoint
	var least := INF
	for q: PathPoint in line.points:
		if _on_bridge(q.s) != _last_on_deck:
			continue
		var d := MathUtil.dist(q.x, q.y, _last.x, _last.y)
		if d < least:
			least = d
			left = q
	var crash := crashed()
	var at := _spot.next(left.s, _direction) if crash else left.s
	if not (crash and _spot.moving()):
		at = Marshal.before_wall(line, _circuit.land.relief if _circuit.land else null, at, _direction)
	var p := line.at(at)
	if _level:
		_level.place(_on_bridge(p.s))
	car.reset(p.x, p.y, p.heading + (PI if _direction < 0 else 0.0), 0.0, _ground)
	_watch.reset()
	on_track = true


func update(dt: float, input: DriverInput) -> void:
	_upright.update(dt)
	_move(dt, input)
	_watch.update(dt, input)
	if on_track and not crashed() and not car.airborne:
		_remember()
	_spot.update(_circuit.line.project(car).s)


func _move(dt: float, input: DriverInput) -> void:
	var track := _circuit.track
	var barriers := _circuit.barriers
	var land := _circuit.land
	if not _level:
		if barriers:
			barriers.drive(car, dt, input, track.surface)
			on_track = _reachable()
			return
		on_track = absf(_circuit.center.project(car).offset) < track.width / 2.0 + HALF_CAR
		car.update(dt, input, track.surface if on_track else track.outside)
		_circuit.keep_inside(car)
		return
	_level.update()
	on_track = _level.on_deck or (_reachable() if barriers else land.relief.edge_at(car) < HALF_CAR)
	var boards := barriers if barriers else land.boards
	if _level.on_deck:
		boards = land.rails
	boards.drive(car, dt, input, track.surface if on_track else track.outside, _ground)
	if not barriers:
		_circuit.keep_inside(car)


## Zwischen Banden: Steht zwischen dem Auto und jeder Fahrbahn in der Nähe etwas, ist es draußen.
func _reachable() -> bool:
	var center := _circuit.center
	var barriers := _circuit.barriers
	if barriers.open(car, center.at(center.project(car).s)):
		return true
	for p: PathPoint in center.points:
		if MathUtil.dist(p.x, p.y, car.x, car.y) < LANE_REACH and barriers.open(car, p):
			return true
	return false


## Boden unter dem Auto, auf oder unter der Brücke; leer auf ebenen Strecken
func ground() -> Callable:
	return _ground
