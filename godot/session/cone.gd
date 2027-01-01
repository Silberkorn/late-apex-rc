## Pylone, die umfallen und wegrutschen kann.
class_name Cone
extends Vec2

const RADIUS := 0.1
const CAR_HALF_LENGTH := 0.21
const CAR_HALF_WIDTH := 0.1

var hit := false
var vx := 0.0
var vy := 0.0
## 0 = steht, 1 = liegt
var tilt := 0.0
var fall_direction := 0.0


static func make_cones(places: Array[Vec2]) -> Array[Cone]:
	var cones: Array[Cone] = []
	for p: Vec2 in places:
		cones.append(Cone.new(p.x, p.y))
	return cones


## Stellt die Pylone wieder an ihren Platz.
func stand_up(at: Vec2) -> void:
	x = at.x
	y = at.y
	hit = false
	vx = 0.0
	vy = 0.0
	tilt = 0.0
	fall_direction = 0.0


## Bewegt umgefahrene Pylonen und liefert die Zahl neuer Treffer.
static func update_cones(cones: Array[Cone], car: Car, dt: float) -> int:
	var hits := 0
	var cos_h := cos(car.heading)
	var sin_h := sin(car.heading)
	var slow := exp(-4.0 * dt)
	for c: Cone in cones:
		if c.hit:
			c.x += c.vx * dt
			c.y += c.vy * dt
			c.vx *= slow
			c.vy *= slow
			c.tilt = minf(1.0, c.tilt + dt * 6.0)
			continue
		var dx := c.x - car.x
		var dy := c.y - car.y
		if absf(dx * cos_h + dy * sin_h) < CAR_HALF_LENGTH + RADIUS and absf(-dx * sin_h + dy * cos_h) < CAR_HALF_WIDTH + RADIUS:
			var away := atan2(dy, dx)
			var push := car.speed() * 0.9 + 0.3
			c.hit = true
			c.vx = cos(away) * push
			c.vy = sin(away) * push
			c.fall_direction = away
			car.vx *= 0.93
			hits += 1
	return hits
