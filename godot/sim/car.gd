## Einspurmodell mit gesättigten Reifen und Reibungskreis. Koordinaten: x nach
## rechts, y vom Fahrerstand weg, Winkel gegen den Uhrzeigersinn.
class_name Car
extends Vec2

const GRAVITY := CarSpec.GRAVITY
const STEP := 0.001
## Federung im Gelände: Eigenkreisfrequenz (1/s), Dämpfungsmaß, Federweg bis zum Anschlag (m)
const SPRING := 22.0
const DAMPING := 0.75
const TRAVEL := 0.03
const SAG := GRAVITY / (SPRING * SPRING)
## So weit hängen die Räder in der Luft herunter
const DROOP := 0.018
## Steiler als das (Steigung) ist eine Kante: Das Rad wird hinaufgeschoben, aber nicht hochgeschleudert.
const LEDGE := 1.0
## Steiler wird kein Hang gerechnet, sonst schleudert eine Kante das Auto weg.
const MAX_SLOPE := 0.9
## So stark pressen die Reifen das Auto höchstens an eine Schräge, in Gewichten
const MAX_PRESS := 2.0
## Querneigung (Steigung), ab der die Reifen das Auto an die Schräge drücken, bis voll
const LEANING_FROM := 0.1
const LEANING_TO := 0.3
## Drehimpuls der Räder: So viel Nicken (rad/s) je m/s, um das sie in der Luft schneller werden
const WHEEL_REACTION := 0.28
## Reifenkennlinie: höchste Seitenkraft bei rund 8 Grad Schräglauf.
const TYRE_B := 14.5
const TYRE_C := 1.4
## Schräglauf in rad, ab dem Reifen hörbar radieren bis voll rutschen
const SLIDING_FROM := 0.11
const SLIDING_TO := 0.32
## Ab dieser Schräglage (rad) richtet sich ein schwankendes Auto nicht mehr auf.
const TIPPED := 1.15
## Reibung von Karosserie und Reifenflanken, wenn das Auto auf der Seite rutscht
const SCRAPE := 0.55
## Karosserie auf Boden: So tief drückt das Gewicht sie ein (m), und wie stark der Boden dämpft (s)
const DENT := 0.006
const DENT_DAMPING := 0.03
const MAX_DENTS := 4.0
## Mehr Last als das (in Gewichten) treibt ein schwankendes Auto nicht seitwärts, sonst schießt eine fast senkrechte Wand es weg.
const MAX_SHOVE := 2.5
## Schneller überschlägt sich nichts, rad/s
const MAX_SPIN := 25.0
## Die Stützrollen federn, damit der Anschlag nicht hart zurückwirft, m
const BAR_DENT := 0.02
## Rundung der Reifenschulter im Verhältnis zur halben Reifenbreite
const SHOULDER := 0.66

var spec: CarSpec
## Fortlaufend gezählt, damit Drehungen über 180 Grad messbar bleiben.
var heading := 0.0
## Geschwindigkeit längs/quer zum Auto
var vx := 0.0
var vy := 0.0
var yaw_rate := 0.0
## Radeinschlag, positiv = links
var steer_angle := 0.0
## Weg, den die Räder gerollt sind (für die Darstellung)
var wheel_travel := 0.0
## Für Bremslicht und Nicken in der Darstellung
var braking := false
## Was der Motor gerade leistet: -1 = volle Bremse, 0 = rollt frei, 1 = volle Kraft
var motor_load := 0.0
## 0 = Reifen greifen, 1 = Auto rutscht deutlich
var slide := 0.0
## Nur im Gelände: Höhe über null, Nicken (positiv = Nase oben) und Wanken (positiv = links höher)
var z := 0.0
var pitch := 0.0
var roll := 0.0
## Boden unter dem Auto, z. B. für den Schatten
var ground_z := 0.0
var airborne := false
## Einfederung je Achse (vorn, hinten) in m, positiv = Rad steht höher als in Ruhe
var travel := PackedFloat64Array([0.0, 0.0])
## Dasselbe je Rad (vorn links, vorn rechts, hinten links, hinten rechts); nur bei Autos mit `sway`
var wheel_travels := PackedFloat64Array([0.0, 0.0, 0.0, 0.0])
## Liegt auf der Seite oder dem Dach und kommt allein nicht mehr hoch; nur bei Autos mit `sway`
var rolled_over := false
## Drehende Räder in m/s; in der Luft anders als das Tempo über Grund
var wheel_speed := 0.0
## Querneigung des Bodens unter den Rädern, nur bei Autos mit `sway`: So weit darf es schräg stehen, ohne zu kippen.
var ground_roll := 0.0

## Härteste Landung seit dem letzten Abholen mit `take_landing`, m/s
var _landing := 0.0
var _vz := 0.0
var _pitch_rate := 0.0
var _roll_rate := 0.0
## Boden unter Vorder- und Hinterachse im letzten Schritt, NAN = noch keiner
var _last_front := NAN
var _last_rear := NAN
## Nur mit `sway`: Boden unter den vier Rädern im letzten Schritt und Kraft der Reifen auf das Auto
var _under_wheels := PackedFloat64Array([NAN, NAN, NAN, NAN])
var _ups := PackedFloat64Array([0.0, 0.0, 0.0, 0.0])
var _push_x := 0.0
var _push_y := 0.0
## Senkrechter Anteil der Reifenkräfte auf schrägem Boden, N; negativ = drückt das Auto an den Boden
var _tyre_press := 0.0
var _reverse_armed := false
var _ax := 0.0
var _rest := 0.0
# Ergebnis von `_suspend` und `_balance`: Last je Achse in N, dazu die der Karosserie, und
# Neigung des Bodens. Felder statt eines Objekts, weil das tausendmal in der Sekunde läuft.
var _load_f := 0.0
var _load_r := 0.0
var _hull := 0.0
var _along := 0.0
var _across := 0.0
# Ergebnis von `_motor`
var _drive := 0.0
var _brake := 0.0
# Zwischensummen von `_balance`
var _lift := 0.0
var _nod := 0.0
var _sideways := 0.0


func _init(car_spec: CarSpec) -> void:
	super(0.0, 0.0)
	spec = car_spec


## Längsbeschleunigung in m/s², geglättet
func acceleration() -> float:
	return _ax


func speed() -> float:
	return sqrt(vx * vx + vy * vy)


func reset(px: float, py: float, angle: float, tempo: float = 0.0, ground: Callable = Callable()) -> void:
	x = px
	y = py
	heading = angle
	vx = tempo
	vy = 0.0
	yaw_rate = 0.0
	steer_angle = 0.0
	braking = false
	motor_load = 0.0
	slide = 0.0
	_reverse_armed = false
	_ax = 0.0
	_rest = 0.0
	z = 0.0
	_vz = 0.0
	pitch = 0.0
	_pitch_rate = 0.0
	roll = 0.0
	ground_z = 0.0
	airborne = false
	wheel_speed = tempo
	_landing = 0.0
	travel.fill(0.0)
	_last_front = NAN
	_last_rear = NAN
	rolled_over = false
	_roll_rate = 0.0
	_push_x = 0.0
	_push_y = 0.0
	_tyre_press = 0.0
	wheel_travels.fill(0.0)
	_under_wheels.fill(NAN)
	ground_roll = 0.0
	if not ground.is_valid():
		return
	var c := cos(heading)
	var s := sin(heading)
	var back := spec.wheelbase - spec.cg_to_front
	var front: float = ground.call(x + c * spec.cg_to_front, y + s * spec.cg_to_front)
	var rear: float = ground.call(x - c * back, y - s * back)
	pitch = atan2(front - rear, spec.wheelbase)
	z = ground.call(x, y)
	ground_z = z
	_vz = tempo * tan(pitch)
	if spec.sway:
		roll = atan(_tilt(ground))


## Stärke der letzten harten Landung (m/s, 0 = keine) und setzt sie zurück.
func take_landing() -> float:
	var hit := _landing
	_landing = 0.0
	return hit


func update(dt: float, input: DriverInput, surface: Surface = Surface.ASPHALT, ground: Callable = Callable()) -> void:
	_rest += dt
	while _rest >= STEP:
		_rest -= STEP
		_step(STEP, input, surface, ground)


## Nach einem Stoß auf schrägem Boden: Wer waagerecht gebremst wird, steigt auch nicht
## weiter. Sonst schleudert das Brett am Rand einer Steilwand das Auto in die Luft.
func keep_to_ground(old_vx: float, old_vy: float, ground: Callable) -> void:
	if airborne:
		_vz = minf(_vz, 0.0)
		return
	var c := cos(heading)
	var s := sin(heading)
	var ahead := spec.cg_to_front
	var behind := spec.wheelbase - ahead
	var front: float = ground.call(x + c * ahead, y + s * ahead)
	var rear: float = ground.call(x - c * behind, y - s * behind)
	_vz += (vx - old_vx) * (front - rear) / spec.wheelbase + (vy - old_vy) * _tilt(ground)


## Neigung des Bodens quer zum Auto, positiv = links höher
func _tilt(ground: Callable) -> float:
	var c := cos(heading)
	var s := sin(heading)
	const SIDE := 0.1
	var left: float = ground.call(x - s * SIDE, y + c * SIDE)
	var right: float = ground.call(x + s * SIDE, y - c * SIDE)
	return (left - right) / (2.0 * SIDE)


## Wie weit eine Kante ein Rad in diesem Schritt anhebt; 0, solange der Boden nur schräg ist oder das Rad ihn nicht berührt
func _ledge(rise: float, depth: float, dt: float) -> float:
	return clampf(rise - maxf(0.5, speed()) * LEDGE * dt, 0.0, maxf(0.0, depth))


## Das Hinaufschieben kostet so viel Tempo, wie das Auto an Höhe gewinnt.
func _climb(height: float) -> void:
	if height <= 0.0:
		return
	z += height
	var v := speed()
	var left := sqrt(maxf(0.0, v * v - 2.0 * GRAVITY * height)) / v if v > 0.0 else 0.0
	vx *= left
	vy *= left


## Federn und Boden heben das Auto, aber nie schneller, als es selbst unterwegs ist: Eine Kante gibt keinen Schwung dazu.
func _rise(push: float, dt: float) -> void:
	var most := maxf(maxf(2.0, minf(speed(), spec.top_speed)), _vz)
	_vz = minf(_vz + (push + _tyre_press / spec.mass - GRAVITY) * dt, most)


## Antriebsräder: am Boden so schnell wie das Auto, sonst drehen sie frei. Rückgabe: Beschleunigung in der Luft, m/s²
func _spin_wheels(dt: float, throttle: float, grounded: bool) -> float:
	if grounded:
		wheel_speed = vx
		return 0.0
	var before := wheel_speed
	if throttle > 0.02:
		wheel_speed = MathUtil.approach(before, throttle * spec.top_speed * 1.05, 45.0 * throttle * dt)
	elif throttle < -0.05:
		wheel_speed = MathUtil.approach(before, 0.0, -90.0 * throttle * dt)
	else:
		wheel_speed = MathUtil.approach(before, 0.0, 3.0 * dt)
	return (wheel_speed - before) / dt


## Last einer Achse; `arm` zeigt vom Schwerpunkt nach vorn.
func _axle(now: float, last: float, up: float, load_at_rest: float, arm: float, turning: float, dt: float) -> float:
	var squeeze := SAG + now - (z + pitch * arm)
	if squeeze <= 0.0:
		return 0.0
	var closing := clampf((now - last - up) / dt, -8.0, 8.0) - (_vz + (_pitch_rate + turning) * arm)
	var stop := maxf(0.0, squeeze - SAG - TRAVEL) * 6.0
	return maxf(0.0, load_at_rest * (squeeze + stop + 2.0 * DAMPING * closing / SPRING) / SAG)


## Hebt, senkt und nickt das Auto auf zwei gefederten Achsen. Ergebnis: Last je Achse
## und Neigung des Bodens längs und quer. In der Luft sind beide Lasten null.
func _suspend(dt: float, throttle: float, ground: Callable) -> void:
	var wheelbase := spec.wheelbase
	var cg_to_front := spec.cg_to_front
	var cg_to_rear := wheelbase - cg_to_front
	var c := cos(heading)
	var s := sin(heading)
	var front: float = ground.call(x + c * cg_to_front, y + s * cg_to_front)
	var rear: float = ground.call(x - c * cg_to_rear, y - s * cg_to_rear)
	var last_front := front if is_nan(_last_front) else _last_front
	var last_rear := rear if is_nan(_last_rear) else _last_rear
	_last_front = front
	_last_rear = rear
	ground_z = lerpf(rear, front, cg_to_rear / wheelbase)
	var weight := spec.mass * GRAVITY
	var up_front := _ledge(front - last_front, front - z - pitch * cg_to_front, dt)
	var up_rear := _ledge(rear - last_rear, rear - z + pitch * cg_to_rear, dt)
	_climb((up_front * cg_to_rear + up_rear * cg_to_front) / wheelbase)
	pitch += (up_front - up_rear) / wheelbase
	var across := _tilt(ground)
	# Dreht sich das Auto auf einer Schräge, wird aus Querneigung Längsneigung, ohne dass die Federn es kippen müssen.
	var turning := 0.0 if airborne else yaw_rate * clampf(across, -MAX_SLOPE, MAX_SLOPE)
	_load_f = _axle(front, last_front, up_front, weight * (cg_to_rear / wheelbase), cg_to_front, turning, dt)
	_load_r = _axle(rear, last_rear, up_rear, weight * (cg_to_front / wheelbase), -cg_to_rear, turning, dt)
	_hull = 0.0

	travel[0] = clampf(front - z - pitch * cg_to_front, -DROOP, TRAVEL)
	travel[1] = clampf(rear - z + pitch * cg_to_rear, -DROOP, TRAVEL)
	var flying := _load_f + _load_r == 0.0
	if airborne and not flying:
		_landing = maxf(_landing, -_vz)
	airborne = flying
	var reaction := _spin_wheels(dt, throttle, _load_r > 0.0) * WHEEL_REACTION
	_rise((_load_f + _load_r) / spec.mass, dt)
	z += _vz * dt
	_pitch_rate += ((_load_f * cg_to_front - _load_r * cg_to_rear) / spec.yaw_inertia + reaction - _pitch_rate * 0.5) * dt
	pitch = clampf(pitch + (_pitch_rate + turning) * dt, -1.2, 1.2)

	if not airborne:
		roll = lerpf(roll, atan(across), 0.025)
	_along = clampf((front - rear) / wheelbase, -MAX_SLOPE, MAX_SLOPE)
	_across = clampf(across, -MAX_SLOPE, MAX_SLOPE)


## Kraft an einem Punkt am Boden; `fwd` und `lat` zeigen vom Schwerpunkt nach vorn und links.
func _bear(force: float, fwd: float, lat: float) -> void:
	_lift += force
	_nod += force * fwd
	_sideways += force * lat


## Karosseriekante oder Stützrolle am Boden
func _touch(px: float, py: float, height: float, floor_z: float, middle: float, dent: float = DENT) -> void:
	var cos_p := cos(pitch)
	var sin_p := sin(pitch)
	var cos_r := cos(roll)
	var sin_r := sin(roll)
	var pz := height - spec.cg_height
	var up := py * sin_r + pz * cos_r
	var squeeze := floor_z - (middle + px * sin_p + up * cos_p)
	if squeeze <= 0.0:
		return
	var fwd := px * cos_p - up * sin_p
	var lat := py * cos_r - pz * sin_r
	var sinking := -(_vz + _pitch_rate * fwd + _roll_rate * lat * cos_p)
	# Rutscht es gegen eine Kante, steckt das Blech plötzlich tief im Boden; das darf es nicht wegschleudern.
	var force := maxf(0.0, spec.mass * GRAVITY / dent * (minf(squeeze, MAX_DENTS * dent) + DENT_DAMPING * sinking))
	_hull += force
	_bear(force, fwd, lat)


## Hohes, weich gefedertes Auto: Aufbau auf vier einzeln gefederten Rädern, der um den
## Schwerpunkt nickt und wankt. Die Reifenkräfte greifen am Boden an und drehen ihn deshalb:
## Gas hebt die Vorderräder, Kurven heben die inneren. Dazu kommen Stützrollen und Karosseriekanten.
func _balance(dt: float, throttle: float, ground: Callable) -> void:
	var sway := spec.sway
	var flat := not ground.is_valid()
	var wheelbase := spec.wheelbase
	var cg_to_front := spec.cg_to_front
	var cg_to_rear := wheelbase - cg_to_front
	var wheel_radius := spec.wheel_radius
	var track := sway.track
	var cos_h := cos(heading)
	var sin_h := sin(heading)
	var cos_p := cos(pitch)
	var sin_p := sin(pitch)
	var cos_r := cos(roll)
	var sin_r := sin(roll)
	var weight := spec.mass * GRAVITY
	var sag := GRAVITY / (sway.spring * sway.spring)
	var middle := z + spec.cg_height
	_lift = 0.0
	_nod = 0.0
	_sideways = 0.0
	_hull = 0.0

	# Räder: Gekippt steht das Auto auf der runden Reifenschulter und der steifen Reifenflanke.
	var round_part := sway.tyre_width / 2.0 * SHOULDER
	var edge := sway.tyre_width / 2.0 - round_part
	var lean := sqrt(sin_r * sin_r + 0.1 * 0.1)
	var drop := (wheel_radius - round_part) * absf(cos_r) + round_part + edge * (lean - 0.1)
	var shift := (wheel_radius - round_part) * sin_r * signf(cos_r) - edge * cos_r * sin_r / lean
	var stiff := 1.0 / (1.0 - 0.9 * sin_r * sin_r)
	var damping := 2.0 * (sway.damping.bounce + 0.6 * sin_r * sin_r * sin_r * sin_r) / sway.spring
	var rolling := _roll_rate * cos_p * sway.damping.roll / sway.damping.bounce
	var hub := wheel_radius - spec.cg_height - sag
	var load_front := 0.0
	var load_rear := 0.0
	for i: int in 4:
		var is_rear := i >= 2
		var wy := (-0.5 if i % 2 else 0.5) * track
		var up := wy * sin_r + hub * cos_r
		var wx := -cg_to_rear if is_rear else cg_to_front
		var fwd := wx * cos_p - up * sin_p
		var lat := wy * cos_r - hub * sin_r + shift
		var floor_z: float = 0.0 if flat else ground.call(x + cos_h * fwd - sin_h * lat, y + sin_h * fwd + cos_h * lat)
		var rise := 0.0 if is_nan(_under_wheels[i]) else floor_z - _under_wheels[i]
		_under_wheels[i] = floor_z
		var depth := floor_z - (middle + wx * sin_p + up * cos_p - drop)
		var lifted := _ledge(rise, depth - sag, dt)
		_ups[i] = lifted
		var rising := clampf((rise - lifted) / dt, -8.0, 8.0)
		var squeeze := depth - lifted
		wheel_travels[i] = clampf(squeeze - sag, -sag, sway.travel)
		if squeeze <= 0.0:
			continue
		var closing := rising - _vz - _pitch_rate * fwd - rolling * lat
		# Am Anschlag gibt der weiche Reifen beim Ausfedern nur einen Teil zurück, sonst springt das Auto wie ein Ball.
		var stop := maxf(0.0, squeeze - sag - sway.travel) * lerpf(2.0, 6.0, clampf(0.5 + closing * 2.5, 0.0, 1.0))
		var share := (cg_to_front if is_rear else cg_to_rear) / wheelbase / 2.0
		var force := maxf(0.0, weight * share / sag * stiff * (squeeze + stop + damping * closing))
		_bear(force, fwd, lat)
		if is_rear:
			load_rear += force
		else:
			load_front += force
	var front := (_under_wheels[0] + _under_wheels[1]) / 2.0
	var rear := (_under_wheels[2] + _under_wheels[3]) / 2.0
	var sides := _under_wheels[0] + _under_wheels[2] - _under_wheels[1] - _under_wheels[3]
	ground_z = lerpf(rear, front, cg_to_rear / wheelbase)
	ground_roll = atan2(sides / 2.0, track)
	travel[0] = (wheel_travels[0] + wheel_travels[1]) / 2.0
	travel[1] = (wheel_travels[2] + wheel_travels[3]) / 2.0

	if pitch > 0.05:
		_touch(-cg_to_rear - sway.bar.behind, 0.0, sway.bar.height, rear, middle, BAR_DENT)
	if absf(roll) > 0.5 or absf(pitch) > 0.4:
		var roof := sway.roof
		for side: float in [-roof.half, roof.half]:
			_touch(roof.front, side, roof.height, front, middle)
			_touch(-roof.rear, side, roof.height, rear, middle)
			_touch(cg_to_front + wheel_radius, side, wheel_radius, front, middle)

	var flying := _lift == 0.0
	if airborne and not flying:
		_landing = maxf(_landing, -_vz)
	airborne = flying
	var reaction := _spin_wheels(dt, throttle, load_rear > 0.0 and not rolled_over) * sway.wheel_reaction
	var arm := middle - ground_z
	var fl := _ups[0]
	var fr := _ups[1]
	var rl := _ups[2]
	var rr := _ups[3]
	_climb(((fl + fr) * cg_to_rear + (rl + rr) * cg_to_front) / wheelbase / 2.0)
	pitch += (fl + fr - rl - rr) / 2.0 / wheelbase
	roll += (fl + rl - fr - rr) / 2.0 / track
	_rise(_lift / spec.mass, dt)
	z += _vz * dt
	_pitch_rate += ((_nod + _push_x * arm) / sway.pitch_inertia + reaction - _pitch_rate * 0.5) * dt
	_pitch_rate = clampf(_pitch_rate, -MAX_SPIN, MAX_SPIN)
	pitch = clampf(pitch + _pitch_rate * dt, -1.2, 1.2)
	# Beim Umfallen schlucken Blech und Reifenflanken den Schwung, sonst kugelt es über das Dach weiter.
	var lying := rolled_over and _lift > 0.0
	var trip := 0.3 if lying else 1.0
	var soak := 12.0 if lying else 0.5
	_roll_rate += ((_sideways + _push_y * arm * trip) / sway.roll_inertia - _roll_rate * soak) * dt
	_roll_rate = clampf(_roll_rate, -MAX_SPIN, MAX_SPIN)
	roll = clampf(roll + _roll_rate * dt, -PI, PI)
	if absf(roll) > TIPPED:
		rolled_over = true
	_load_f = load_front
	_load_r = load_rear
	_along = clampf((front - rear) / wheelbase, -MAX_SLOPE, MAX_SLOPE)
	_across = clampf(sides / (2.0 * track), -MAX_SLOPE, MAX_SLOPE)


## Auf der Seite: Niemand lenkt oder treibt an, das Auto rutscht auf Blech und Reifenflanken aus.
func _scrape(dt: float, surface: Surface) -> void:
	var total := minf(_load_f + _load_r + _hull, MAX_SHOVE * spec.mass * GRAVITY)
	var rub := SCRAPE * total * maxf(1.0, surface.drag) / maxf(0.15, speed())
	_push_x = -rub * vx - total * _along
	_push_y = -rub * vy - total * _across
	var old_vx := vx
	var old_vy := vy
	vx += (_push_x / spec.mass + old_vy * yaw_rate) * dt
	vy += (_push_y / spec.mass - old_vx * yaw_rate) * dt
	yaw_rate -= SCRAPE * total * 0.1 * yaw_rate / maxf(0.5, absf(yaw_rate)) / spec.yaw_inertia * dt
	_ax = lerpf(_ax, _push_x / spec.mass, 0.02)
	slide = 0.0
	_move(dt)


func _step(dt: float, input: DriverInput, surface: Surface, ground: Callable) -> void:
	var c := spec
	var mass := c.mass
	var wheelbase := c.wheelbase
	var cg_to_front := c.cg_to_front
	var steer := clampf(input.steer, -1.0, 1.0)
	var throttle := clampf(input.throttle, -1.0, 1.0)
	steer_angle = MathUtil.approach(steer_angle, -steer * c.max_steer, c.steer_rate * dt)

	_motor(throttle)
	motor_load = -_brake / c.brake_force if _brake > 0.0 else absf(_drive) / c.drive_force
	braking = _brake > 0.0 and absf(vx) > 0.1
	var cg_to_rear := wheelbase - cg_to_front
	# Ein schwankendes Auto verlagert sein Gewicht schon über die Federn.
	var transfer := 0.0 if c.sway else mass * _ax * c.cg_height / wheelbase
	var weight := mass * GRAVITY
	var terrain := true
	if c.sway:
		_balance(dt, throttle, ground)
	elif ground.is_valid():
		_suspend(dt, throttle, ground)
	else:
		terrain = false
	if terrain and rolled_over:
		_scrape(dt, surface)
		return
	var load_f: float
	var load_r: float
	var push := 0.0
	var side_push := 0.0
	if terrain:
		# Ohne Bodenkontakt greift nichts; der kleine Rest vermeidet nur eine Teilung durch null.
		load_f = maxf(0.001, _load_f - transfer) if _load_f else 0.001
		load_r = maxf(0.001, _load_r + transfer) if _load_r else 0.001
		var shove := minf(_load_f + _load_r, MAX_SHOVE * weight if c.sway else INF)
		push = shove * _along
		side_push = shove * _across
	else:
		load_f = maxf(0.5, weight * cg_to_rear / wheelbase - transfer)
		load_r = maxf(0.5, weight * cg_to_front / wheelbase + transfer)
		wheel_speed = vx
	# Je weiter ein hohes Auto kippt, desto weniger Lauffläche liegt noch auf; Laststöße nutzen weichen Reifen nichts.
	var tread := maxf(0.1, cos(roll) ** 4) * minf(1.0, weight / (load_f + load_r)) if c.sway else 1.0
	var limit_f := load_f * c.grip * surface.grip * tread
	var limit_r := load_r * c.grip * c.rear_grip_factor * surface.grip * surface.rear * tread

	# Unter Schrittgeschwindigkeit sanft auslaufen lassen, sonst zittert das Auto im Stand.
	var rolling := tanh(vx * 8.0)
	var long_f := clampf(_drive * c.drive_front - _brake * c.brake_front * rolling, -limit_f, limit_f)
	var long_r := clampf(_drive * (1.0 - c.drive_front) - _brake * (1.0 - c.brake_front) * rolling, -limit_r, limit_r)
	var rolls := 0.15 if terrain and airborne else 1.0
	var drag := (CarSpec.drag_force(vx) + surface.drag * vx) * rolls

	var along := maxf(0.05, absf(vx))
	var bite := surface.bite * (c.sway.bite if c.sway else 1.0)
	var slip_f := atan2(vy + cg_to_front * yaw_rate, along) - steer_angle * (signf(vx) if vx else 1.0)
	var slip_r := atan2(vy - cg_to_rear * yaw_rate, along)
	slide = 0.0 if airborne else MathUtil.smooth(SLIDING_FROM, SLIDING_TO, maxf(absf(slip_f), absf(slip_r)) * bite) * MathUtil.smooth(0.5, 1.5, absf(vx))
	var lat_f := _tyre(slip_f * bite, limit_f, long_f)
	var lat_r := _tyre(slip_r * bite, limit_r, long_r)

	var cos_s := cos(steer_angle)
	var sin_s := sin(steer_angle)
	var grip_y := lat_f * cos_s + long_f * sin_s + lat_r
	# Die Reifen ziehen entlang der Schräge: In einer Steilwandkurve drücken sie das Auto an die Wand.
	# Der hohe Van stützt sich über seine vier Federn ab und bleibt, wie er ist.
	# Nur nach unten, damit nie etwas hochfliegt. Kleine Kanten und Stöße beim Landen zählen nicht, deshalb erst ab etwas Neigung und geglättet.
	if terrain and not c.sway:
		var press := grip_y * _across * MathUtil.smooth(LEANING_FROM, LEANING_TO, absf(_across))
		_tyre_press = lerpf(_tyre_press, clampf(press, -MAX_PRESS * weight, 0.0), 0.02)
	var force_x := long_f * cos_s - lat_f * sin_s + long_r - drag - push
	var force_y := grip_y - side_push
	_ax = lerpf(_ax, force_x / mass, 0.02)
	var new_vx := vx + (force_x / mass + vy * yaw_rate) * dt
	var new_vy := vy + (force_y / mass - vx * yaw_rate) * dt
	var new_yaw := yaw_rate + (cg_to_front * (lat_f * cos_s + long_f * sin_s) - cg_to_rear * lat_r) / c.yaw_inertia * dt

	# Schräglaufwinkel sind im Stand nicht definiert: dort rollt das Auto rein geometrisch.
	var dynamic := MathUtil.smooth(0.3, 1.0, sqrt(new_vx * new_vx + new_vy * new_vy))
	var rolled := new_vx * tan(steer_angle) / wheelbase
	# Mit den Vorderrädern in der Luft lenkt auch im Schritttempo nichts.
	var roll_yaw := lerpf(yaw_rate, rolled, MathUtil.smooth(0.0, 0.1 * weight, load_f)) if c.sway else rolled
	vx = new_vx
	vy = lerpf(roll_yaw * cg_to_rear, new_vy, dynamic)
	yaw_rate = lerpf(roll_yaw, new_yaw, dynamic)
	if c.sway:
		_push_x = force_x + drag
		_push_y = force_y * dynamic
	_move(dt)


func _move(dt: float) -> void:
	heading += yaw_rate * dt
	var c := cos(heading)
	var s := sin(heading)
	x += (vx * c - vy * s) * dt
	y += (vx * s + vy * c) * dt
	wheel_travel += wheel_speed * dt


## Regler wie im RC-Auto: erst bremsen, rückwärts erst nach Hebel in Neutralstellung.
func _motor(throttle: float) -> void:
	_drive = 0.0
	_brake = 0.0
	if throttle > 0.02:
		_reverse_armed = false
		_drive = CarSpec.motor_force(spec, vx, throttle)
	elif throttle < -0.05:
		if _reverse_armed:
			var limit := minf(1.5, spec.top_speed * 0.3)
			_drive = -spec.drive_force * 0.5 * clampf(1.0 + vx / limit, 0.0, 1.0) * -throttle
		else:
			_brake = spec.brake_force * -throttle
	elif absf(vx) < 0.15:
		_reverse_armed = true


## Seitenkraft; wer gleichzeitig bremst oder beschleunigt, hat weniger davon.
static func _tyre(slip: float, limit: float, longitudinal: float) -> float:
	var used := longitudinal / limit
	return -limit * sqrt(maxf(0.08, 1.0 - used * used)) * sin(TYRE_C * atan(TYRE_B * slip))
