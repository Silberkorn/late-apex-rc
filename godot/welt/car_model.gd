## Ein Auto zum Ansehen. Bewegt Räder, Karosserie und Fahrwerk nach der Simulation.
class_name CarModel
extends ModelScene

const STRUT := 0.074
## So weit federt ein sichtbares Rad über die Rechnung hinaus ein oder aus, m
const MORE_TRAVEL := 0.012
## Über den Fahrhilfen (20 und 21)
const SHADE_PRIORITY := 30

## Höhe des Bodens an einer Stelle; leer auf ebenen Strecken
var ground := Callable()
var _spec: CarSpec
var _shell: Node3D
## Nur im Gelände: das ganze Auto ohne den Schatten am Boden
var _frame: Node3D
var _shade: Node3D
var _shade_look: ShaderMaterial
var _spin: Array[Node3D] = []
var _steer: Array[Node3D] = []
var _hubs: Array[Node3D] = []
var _arms: Array[Node3D] = []
var _springs: Array[Node3D] = []
var _rear_axle: Node3D
var _brake_light: StandardMaterial3D


func _init(spec: CarSpec) -> void:
	super("auto-" + spec.id)
	_spec = spec
	_shell = part("karosserie")
	_frame = part("fahrwerk")
	_shade = part("schatten")
	_rear_axle = part("hinterachse")
	for i: int in 4:
		_spin.append(part("dreh%d" % i))
		if i < 2:
			_steer.append(part("lenk%d" % i))
		if _frame and not _rear_axle:
			_hubs.append(part(("lenk%d" if i < 2 else "nabe%d") % i))
	if _rear_axle:
		for i: int in 2:
			_arms.append(part("arm%d" % i))
		for s: Dictionary in info.struts:
			_springs.append(part("feder%d" % int(s.wheel)))
	_own_brake_light()
	_lift_shade()
	if _shade:
		var mesh := _shade as MeshInstance3D
		_shade_look = mesh.mesh.surface_get_material(0).duplicate()
		mesh.material_override = _shade_look


## Der Fleck unter dem Auto muss auch auf der gemalten Ideallinie liegen, sonst schwebt das Auto darüber.
func _lift_shade() -> void:
	for mi: MeshInstance3D in find_children("*", "MeshInstance3D", true, false):
		for k: int in mi.mesh.get_surface_count():
			var m := mi.mesh.surface_get_material(k) as ShaderMaterial
			if m:
				m.render_priority = SHADE_PRIORITY


## Jedes Auto bremst für sich, deshalb bekommt es sein eigenes Licht.
func _own_brake_light() -> void:
	for mi: MeshInstance3D in find_children("*", "MeshInstance3D", true, false):
		for k: int in mi.mesh.get_surface_count():
			var m := mi.mesh.surface_get_material(k)
			if m and m.resource_name == "bremslicht":
				if not _brake_light:
					_brake_light = m.duplicate()
				mi.set_surface_override_material(k, _brake_light)


func update(car: Car) -> void:
	position = Vector3(car.x, 0, -car.y)
	for w: Node3D in _spin:
		w.rotation.z = -car.wheel_travel / _spec.wheel_radius
	for w: Node3D in _steer:
		w.rotation.y = car.steer_angle
	if _brake_light:
		_brake_light.emission_energy_multiplier = 3.5 if car.braking else 0.3
	if not _frame:
		rotation.y = car.heading
		_lean(car, 0.0035, 0.06, 0.0018, 0.022, 0.016)
	elif _rear_axle:
		_update_van(car)
	else:
		_update_buggy(car)


## Leichtes Wanken nach außen und Nicken beim Bremsen macht die Kräfte sichtbar.
func _lean(car: Car, roll: float, most_roll: float, pitch: float, down: float, up: float) -> void:
	_shell.rotation.x = clampf(car.vx * car.yaw_rate * roll, -most_roll, most_roll)
	_shell.rotation.z = clampf(car.acceleration() * pitch, -down, up)


func _pose(car: Car, height: float) -> void:
	_frame.position.y = height
	_frame.basis = tilted(car.roll, car.heading, car.pitch)


## Gleiche Drehfolge wie im Original (dort „YZX“): Rollen und Nicken um die Achsen des Autos, danach Gieren.
## Andersherum kippt das Auto auf schrägem Boden je nach Fahrtrichtung zur falschen Seite.
static func tilted(roll: float, heading: float, pitch: float) -> Basis:
	return Basis(Vector3.UP, heading) * Basis(Vector3.BACK, pitch) * Basis(Vector3.RIGHT, roll)


## Die Simulation kennt nur zwei Achsen und rechnet Steigungen als Winkel. An Steilwänden und Kanten stünden
## die vier gezeichneten Räder deshalb bis zu 3 cm in oder über dem Boden. Hier wird nur das Bild angepasst:
## erst das ganze Auto, dann jedes Rad für sich.
func _settle(car: Car) -> void:
	if not ground.is_valid():
		return
	var roll := car.roll
	var pitch := car.pitch
	var side := absf(_hubs[0].position.z)
	for turn: int in 2:
		var g := _gaps(car)
		_frame.position.y += (g[0] + g[1] + g[2] + g[3]) / 4.0
		pitch += (g[0] + g[1] - g[2] - g[3]) / 2.0 / _spec.wheelbase
		for i: int in 4:
			roll -= signf(_hubs[i].position.z) * g[i] / 4.0 / side
		_frame.basis = tilted(roll, car.heading, pitch)
	var rest := _gaps(car)
	var missing := 0.0
	for i: int in 4:
		var give := clampf(rest[i], -MORE_TRAVEL, MORE_TRAVEL)
		_hubs[i].position.y += give
		missing = maxf(missing, rest[i] - give)
	_frame.position.y += missing


## Wie weit jedes Rad im Boden steckt (positiv) oder darüber schwebt. Ganz ausgefederte Räder dürfen schweben.
func _gaps(car: Car) -> PackedFloat64Array:
	var out := PackedFloat64Array()
	for i: int in 4:
		var foot := position + _frame.transform * (_hubs[i].position + Vector3.DOWN * _spec.wheel_radius)
		var gap: float = ground.call(foot.x, -foot.z) - foot.y
		if gap < 0.0:
			gap *= clampf((car.travel[0 if i < 2 else 1] + Car.DROOP) / 0.006, 0.0, 1.0)
		out.append(gap)
	return out


func _update_buggy(car: Car) -> void:
	_pose(car, car.z)
	if car.airborne:
		_shell.rotation = Vector3.ZERO
	else:
		_lean(car, 0.005, 0.09, 0.004, 0.05, 0.04)
	for i: int in 4:
		_hubs[i].position.y = _spec.wheel_radius + car.travel[0 if i < 2 else 1]
	_settle(car)
	_shade.position.y = car.ground_z + 0.018
	if not car.airborne:
		_shade.basis = _frame.basis
	_shade_strength(1.0 - (car.z - car.ground_z) * 4.0)


## Der Schattenfleck ist im Modell schon hingelegt.
static func _flat(x: float, y: float, z: float) -> Basis:
	return tilted(x, y, z)


func _shade_strength(share: float) -> void:
	_shade_look.set_shader_parameter("staerke", clampf(share, 0.0, 1.0))


func _update_van(car: Car) -> void:
	var travels := car.wheel_travels
	var sway := _spec.sway
	_pose(car, car.z + _spec.cg_height)
	_rear_axle.position.y = _spec.wheel_radius + (travels[2] + travels[3]) / 2.0
	_rear_axle.rotation.x = atan((travels[2] - travels[3]) / sway.track)
	for i: int in 2:
		var side := -1.0 if i == 0 else 1.0
		_arms[i].rotation.x = -side * atan(travels[i] / (sway.track / 2.0 - 0.018))
	for i: int in _springs.size():
		var s: Dictionary = info.struts[i]
		var top := Vector3(s.top[0], s.top[1], s.top[2])
		var foot := Vector3(s.foot[0], s.foot[1] + travels[int(s.wheel)] * 0.6, s.foot[2])
		var d := top - foot
		_springs[i].transform = Transform3D(Basis(Quaternion(Vector3.UP, d.normalized())).scaled_local(Vector3(1, d.length() / STRUT, 1)), (top + foot) / 2.0)
	_shade.position.y = car.ground_z + 0.018
	# Der Fleck liegt auf dem Boden. Dessen Neigung verraten die Räder, solange alle vier aufstehen.
	var hanging := -0.95 * CarSpec.GRAVITY / (sway.spring * sway.spring)
	var x := _shade.rotation.x
	var z := _shade.rotation.z
	if travels[0] > hanging and travels[1] > hanging and travels[2] > hanging and travels[3] > hanging:
		z = car.pitch + (car.travel[0] - car.travel[1]) / _spec.wheelbase
		x = car.roll + (travels[2] - travels[3]) / sway.track
	_shade.basis = _flat(x, car.heading, z)
	_shade_strength(1.0 - maxf(0.0, car.z - car.ground_z - 0.05) * 4.0)
