## Strecke, fertig gerechnet für ein Auto.
class_name Circuit
extends RefCounted

const EDGE_MARGIN := 0.35
const BORDER := 4.0

var track: Track
var center: Path
## Befahrbarer Platz links und rechts der Mitte
var room: Room
## Nur bei Strecken mit festen Banden
var barriers: Barriers
## Nur im Gelände: Höhen, Bretter, Brückengeländer
var land: Landscape
## Wo die Ideallinie über die Brücke führt, sonst null
var bridge: Span
var line: Path
var profile: SpeedProfile
var corners: Array[RaceCorner]
## Bande rund um das Gelände
var min_x := INF
var max_x := -INF
var min_y := INF
var max_y := -INF


## Mit `pedals` rücken Bremspunkte und Solltempo dorthin, wo sie bei begrenztem Gas und begrenzter Bremse liegen.
static func build_circuit(course: Track, spec: CarSpec, pedals: PedalLimits = PedalLimits.new()) -> Circuit:
	var c := Circuit.new()
	c.track = course
	c.center = Track.build_track_center(course)
	c._measure_bounds()
	var limits: Barriers
	if course.barriers:
		c.barriers = Barriers.new(course.barriers, course.high_barriers)
		# Kissen halten niemanden auf, die Ideallinie soll sie trotzdem meiden.
		var lines := course.barriers.duplicate()
		if course.terrain:
			for b: Terrain.Bump in course.terrain.bumps:
				lines.append(_ring(b.at, b.radius * 0.9))
		limits = Barriers.new(lines)
	if course.terrain:
		c.land = Landscape.landscape(course.terrain, c.center)
	if limits:
		c.room = _room_between(limits, c.center, course.width / 2.0)
	elif c.land:
		c.room = c.land.room
	else:
		c.room = RacingLine.even_room(c.center, course.width / 2.0)
	var inner := Room.new(c.room.left.duplicate(), c.room.right.duplicate())
	for i: int in inner.left.size():
		inner.left[i] -= EDGE_MARGIN
		inner.right[i] -= EDGE_MARGIN
	c.line = RacingLine.compute_racing_line(c.center, inner)
	var heights := PackedFloat64Array()
	var on_wall: Array[bool] = []
	if c.land:
		var hills := c.land.relief.heights_along(c.line)
		heights = hills.heights
		c.bridge = hills.bridge
		if c.land.relief.has_banks():
			for p: PathPoint in c.line.points:
				on_wall.append(c.land.relief.on_bank(p))
	var gripping := CarSpec.new(spec)
	gripping.grip *= course.surface.grip
	c.profile = RacingLine.compute_speed_profile(c.line, gripping, pedals, heights, on_wall)
	c.corners = Braking.build_race_corners(c.center, c.line, c.profile, course.corner_ids)
	return c


static func _ring(at: Vec2, r: float) -> Array[Vec2]:
	var out: Array[Vec2] = []
	for i: int in 9:
		out.append(Vec2.new(at.x + r * cos(i * PI / 4.0), at.y + r * sin(i * PI / 4.0)))
	return out


## Misst den Platz bis zu den Banden; das Umfeld zählt mit, damit einzelne Enden nicht durchrutschen.
static func _room_between(limits: Barriers, middle: Path, most: float) -> Room:
	return Room.new(_side(limits, middle, most, 1), _side(limits, middle, most, -1))


static func _side(limits: Barriers, middle: Path, most: float, side: int) -> PackedFloat64Array:
	var n := middle.points.size()
	var reach := MathUtil.round_js(0.45 / middle.step())
	var free := PackedFloat64Array()
	for p: PathPoint in middle.points:
		var inside := 0.85 / maxf(1e-6, absf(p.curvature)) if signf(p.curvature) == side else most
		free.append(minf(inside, limits.clearance(p, p.heading + side * PI / 2.0, most)))
	var out := PackedFloat64Array()
	for i: int in n:
		var least := most
		for k: int in range(-reach, reach + 1):
			least = minf(least, free[(i + k + n) % n])
		out.append(least)
	return out


func _measure_bounds() -> void:
	for p: PathPoint in center.points:
		min_x = minf(min_x, p.x)
		max_x = maxf(max_x, p.x)
		min_y = minf(min_y, p.y)
		max_y = maxf(max_y, p.y)
	min_x -= BORDER
	max_x += BORDER
	min_y += 0.5 - BORDER
	max_y += BORDER


func keep_inside(car: Car) -> void:
	var x := clampf(car.x, min_x, max_x)
	var y := clampf(car.y, min_y, max_y)
	if x != car.x or y != car.y:
		car.x = x
		car.y = y
		car.vx *= 0.6
		car.vy *= 0.6
