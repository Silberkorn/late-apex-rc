class_name RacingLine
extends RefCounted

const GRAVITY := CarSpec.GRAVITY
const GRIP_USE := 0.86
const BRAKE_USE := 0.72
# Hohe Autos kippen, statt zu rutschen. Im Gelände schaukeln sie sich zusätzlich auf.
const TIP_USE := 0.7
const ROUGH_TIP_USE := 0.55
const ROUGH_SPEED := 0.78
const RAMP := { "slope": 0.25, "speed": 2.4, "margin": 3 }
const WALL_HELP := 2.0
## Flache Autos fliegen schneller als so über steile Rampen hinaus und verlieren in der Luft die Richtung, m/s
const JUMP_SPEED := 7.6
const WALL_EXIT := { "speed": 3.4, "margin": 6 }


static func even_room(center: Path, width: float) -> Room:
	var side := PackedFloat64Array()
	side.resize(center.points.size())
	side.fill(width)
	return Room.new(side, side.duplicate())


## Verschiebt die Punkte quer zur Fahrbahn, bis die Biegung insgesamt minimal ist.
static func compute_racing_line(center: Path, room: Room, sweeps: int = 5000) -> Path:
	var coarse := Path.from_points(center.points, true, 0.4)
	var n := coarse.points.size()
	var left := PackedFloat64Array()
	var right := PackedFloat64Array()
	var nx := PackedFloat64Array()
	var ny := PackedFloat64Array()
	var offset := PackedFloat64Array()
	offset.resize(n)
	var base_x := PackedFloat64Array()
	var base_y := PackedFloat64Array()
	for p: PathPoint in coarse.points:
		var j := center.index_at(p.s)
		left.append(room.left[j])
		right.append(room.right[j])
		nx.append(-sin(p.heading))
		ny.append(cos(p.heading))
		base_x.append(p.x)
		base_y.append(p.y)
	var x := base_x.duplicate()
	var y := base_y.duplicate()
	for sweep: int in sweeps:
		for i: int in n:
			# Die drei zweiten Differenzen direkt ausrechnen, um Funktionsaufrufe
			# in der inneren Schleife zu sparen. Reihenfolge wie im Original.
			var a := (i - 2 + n) % n
			var b := (i - 1 + n) % n
			var c := (i + 1) % n
			var d := (i + 2) % n
			var gx := (x[a] - 2.0 * x[b] + x[i]) - 2.0 * (x[b] - 2.0 * x[i] + x[c]) + (x[i] - 2.0 * x[c] + x[d])
			var gy := (y[a] - 2.0 * y[b] + y[i]) - 2.0 * (y[b] - 2.0 * y[i] + y[c]) + (y[i] - 2.0 * y[c] + y[d])
			var gradient := gx * nx[i] + gy * ny[i]
			# 6 = Diagonale der Steifigkeit, 1,6 = Überrelaxation für schnellere Konvergenz.
			var next := minf(left[i], maxf(-right[i], offset[i] - 1.6 * gradient / 6.0))
			offset[i] = next
			x[i] = base_x[i] + nx[i] * next
			y[i] = base_y[i] + ny[i] * next
	return Path.from_points(_refine(x, y, 4), true, 0.1)


static func _cr(a: float, b: float, c: float, d: float, t: float) -> float:
	return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)


## Catmull-Rom zwischen den groben Punkten, damit die Krümmung nicht springt.
static func _refine(x: PackedFloat64Array, y: PackedFloat64Array, parts: int) -> Array[Vec2]:
	var n := x.size()
	var out: Array[Vec2] = []
	for i: int in n:
		var i0 := (i - 1 + n) % n
		var i2 := (i + 1) % n
		var i3 := (i + 2) % n
		for k: int in parts:
			var t := float(k) / parts
			out.append(Vec2.new(_cr(x[i0], x[i], x[i2], x[i3], t), _cr(y[i0], y[i], y[i2], y[i3], t)))
	return out


## Mit Höhen je Punkt zählen Steigung, Kuppen und Sprünge mit.
static func compute_speed_profile(line: Path, spec: CarSpec, pedals: PedalLimits = PedalLimits.new(),
		heights: PackedFloat64Array = [], on_wall: Array[bool] = []) -> SpeedProfile:
	if heights.is_empty():
		return _profile_with(line, spec, pedals)
	var n := line.points.size()
	var slope := PackedFloat64Array()
	var wheel := PackedFloat64Array()
	for i: int in n:
		slope.append((heights[(i + 1) % n] - heights[i]) / line.step())
		wheel.append(1.0)
	var profile := _profile_with(line, spec, pedals, wheel, slope, on_wall)
	# Wo das Auto abhebt, hängt vom Tempo ab und umgekehrt.
	for iteration: int in 6:
		var next := wheel_load(line, heights, profile.target)
		for i: int in n:
			wheel[i] = (wheel[i] + next[i]) / 2.0
		profile = _profile_with(line, spec, pedals, wheel, slope, on_wall)
	return profile


## Radlast im Verhältnis zum Gewicht, im Flug 0 und auf Kuppen unter 1.
static func wheel_load(line: Path, heights: PackedFloat64Array, speed: PackedFloat64Array) -> PackedFloat64Array:
	var n := heights.size()
	var ds := line.step()
	var out := PackedFloat64Array()
	out.resize(n)
	out.fill(1.0)
	var z := heights[0]
	var vz := 0.0
	var flying := false
	for k: int in 2 * n:
		var i := k % n
		var j := (k + 1) % n
		var dt := ds / speed[i]
		var rise := (heights[j] - heights[i]) / dt
		var fall := vz - GRAVITY * dt
		# Kleine Absätze gleicht die Federung aus.
		if not flying and rise < fall - 0.02:
			flying = true
			z = heights[i]
		if flying:
			vz = fall
			z += vz * dt
			if z <= heights[j]:
				flying = false
			out[i] = 0.0 if z - heights[j] > 0.012 else 0.5
		else:
			out[i] = clampf(1.0 + (rise - vz) / dt / GRAVITY, 0.4, 1.0)
			vz = rise
	return out


static func _lateral_share(v: float, curvature: float, grip: float) -> float:
	return sqrt(maxf(0.0, 1.0 - (v * v * absf(curvature) / grip) ** 2))


static func _profile_with(line: Path, spec: CarSpec, pedals: PedalLimits, wheel: PackedFloat64Array = [],
		slope: PackedFloat64Array = [], on_wall: Array[bool] = []) -> SpeedProfile:
	var n := line.points.size()
	var ds := line.step()
	var hills := not slope.is_empty()
	var a_lat := minf(spec.grip * GRAVITY * GRIP_USE, CarSpec.tip_limit(spec) * (ROUGH_TIP_USE if hills else TIP_USE))
	var top := spec.top_speed * ROUGH_SPEED if spec.sway and hills else spec.top_speed
	var a_brake := minf(spec.brake_force * pedals.brake / spec.mass, spec.grip * GRAVITY) * BRAKE_USE
	var smooth := _smooth_curvature(line, 4)
	var grip := PackedFloat64Array()
	var corner := PackedFloat64Array()
	var pull := PackedFloat64Array()
	for i: int in n:
		grip.append(a_lat + (WALL_HELP if spec.sway and not on_wall.is_empty() and on_wall[i] else 0.0))
		corner.append(minf(top, sqrt(grip[i] / maxf(1e-4, absf(smooth[i])))))
		# Hangabtrieb in Fahrtrichtung.
		pull.append(-GRAVITY * clampf(slope[i], -0.5, 0.5) * wheel[i] if hills else 0.0)
	if spec.sway and hills:
		for i: int in n:
			var wall := not on_wall.is_empty() and on_wall[i]
			if wall and slope[i] < -RAMP.slope:
				for k: int in WALL_EXIT.margin + 1:
					var j := (i + k) % n
					corner[j] = minf(corner[j], WALL_EXIT.speed)
			if slope[i] < RAMP.slope or wall:
				continue
			for k: int in range(-RAMP.margin, RAMP.margin + 1):
				var j := (i + k + n) % n
				corner[j] = minf(corner[j], RAMP.speed)
	elif hills:
		for i: int in n:
			if slope[i] >= RAMP.slope and not (not on_wall.is_empty() and on_wall[i]):
				corner[i] = minf(corner[i], JUMP_SPEED)

	# Zwei Umläufe, damit der Übergang über Start/Ziel stimmt.
	var brake_limit := corner.duplicate()
	for k: int in range(2 * n - 1, -1, -1):
		var i := k % n
		var next := brake_limit[(i + 1) % n]
		var share := _lateral_share(next, smooth[i], grip[i])
		var a := maxf(0.0, a_brake * share * (wheel[i] if hills else 1.0) - pull[i])
		brake_limit[i] = minf(corner[i], sqrt(next * next + 2 * a * ds))
	var target := brake_limit.duplicate()
	for k: int in 2 * n:
		var i := k % n
		var prev := target[(i - 1 + n) % n]
		var force := minf(CarSpec.motor_force(spec, prev, pedals.gas), CarSpec.lift_force(spec))
		var drive := (force - CarSpec.drag_force(prev)) / spec.mass
		var share := _lateral_share(prev, smooth[i], grip[i])
		var a := minf(drive, a_lat) * share * (wheel[i] if hills else 1.0) + pull[i]
		target[i] = minf(brake_limit[i], sqrt(maxf(1.0, prev * prev + 2 * a * ds)))
	var profile := SpeedProfile.new()
	profile.target = target
	profile.brake_limit = brake_limit
	for i: int in n:
		profile.lap_time += ds / target[i]
	return profile


static func _smooth_curvature(line: Path, radius: int) -> PackedFloat64Array:
	var n := line.points.size()
	var out := PackedFloat64Array()
	for i: int in n:
		var sum := 0.0
		for k: int in range(-radius, radius + 1):
			sum += line.points[(i + k + n) % n].curvature
		out.append(sum / (2 * radius + 1))
	return out
