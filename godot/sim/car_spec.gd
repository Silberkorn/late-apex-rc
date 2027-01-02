## Fahrzeugdaten in SI-Einheiten. Antrieb und Bremsverteilung über drive_front und brake_front.
class_name CarSpec
extends RefCounted

const GRAVITY := 9.81
const ROLLING_DRAG := 0.7
const AIR_DRAG := 0.012

var id: String
var body: String
var wheel_radius: float
var mass: float
var wheelbase: float
var cg_to_front: float
var cg_height: float
var yaw_inertia: float
var max_steer: float
var steer_rate: float
var grip: float
var rear_grip_factor: float
var drive_force: float
var brake_force: float
var top_speed: float
var gear_ratio: float
var drive_front: float
var brake_front: float
var body_color: int
var sway: Sway

static var CARS: Dictionary[String, CarSpec] = {
	"trainer": _trainer(),
	"stock": _stock(),
	"club": _club(),
	"buggyClassic": _buggy_classic(),
	"buggy4wd": _buggy4wd(),
	"monsterVan": _monster_van(),
}


## Flache Kopie wie beim Anpassen des Grips an den Streckenbelag.
func _init(source: CarSpec = null) -> void:
	if source:
		id = source.id
		body = source.body
		wheel_radius = source.wheel_radius
		mass = source.mass
		wheelbase = source.wheelbase
		cg_to_front = source.cg_to_front
		cg_height = source.cg_height
		yaw_inertia = source.yaw_inertia
		max_steer = source.max_steer
		steer_rate = source.steer_rate
		grip = source.grip
		rear_grip_factor = source.rear_grip_factor
		drive_force = source.drive_force
		brake_force = source.brake_force
		top_speed = source.top_speed
		gear_ratio = source.gear_ratio
		drive_front = source.drive_front
		brake_front = source.brake_front
		body_color = source.body_color
		sway = source.sway


static func _touring_car_chassis() -> CarSpec:
	var car := CarSpec.new()
	car.body = "touring"
	car.wheel_radius = 0.032
	car.mass = 1.35
	car.wheelbase = 0.257
	car.cg_to_front = 0.132
	car.cg_height = 0.022
	car.yaw_inertia = 0.018
	car.steer_rate = 7
	car.rear_grip_factor = 1.08
	car.drive_front = 0.5
	car.brake_front = 0.52
	return car


## Heckmotor, gebremst wird nur hinten. Außer Länge und Breite sind die Werte geschätzt.
static func _classic_buggy_chassis() -> CarSpec:
	var car := CarSpec.new()
	car.body = "classicBuggy"
	car.wheel_radius = 0.042
	car.mass = 1.45
	car.wheelbase = 0.257
	car.cg_to_front = 0.16
	car.cg_height = 0.04
	car.yaw_inertia = 0.02
	car.steer_rate = 6
	car.rear_grip_factor = 1.14
	car.drive_front = 0
	car.brake_front = 0
	return car


## Radstand, Breite und fahrfertiges Gewicht nach Händlerangaben, Schwerpunkt und Trägheit geschätzt.
static func _buggy4wd_chassis() -> CarSpec:
	var car := CarSpec.new()
	car.body = "buggy"
	car.wheel_radius = 0.042
	car.mass = 1.65
	car.wheelbase = 0.28
	car.cg_to_front = 0.15
	car.cg_height = 0.034
	car.yaw_inertia = 0.022
	car.steer_rate = 5.5
	car.rear_grip_factor = 1.1
	car.drive_front = 0.5
	car.brake_front = 0.5
	return car


## Heckantrieb mit Starrachse. Schwerpunkt, Trägheit, Federung und Stützrollen geschätzt.
static func _monster_van_chassis() -> CarSpec:
	var car := CarSpec.new()
	car.body = "van"
	car.wheel_radius = 0.0575
	car.mass = 2.05
	car.wheelbase = 0.207
	car.cg_to_front = 0.12
	car.cg_height = 0.085
	car.yaw_inertia = 0.024
	car.steer_rate = 4
	car.rear_grip_factor = 1.3
	car.drive_front = 0
	car.brake_front = 0
	car.sway = Sway.new()
	car.sway.spring = 23
	car.sway.travel = 0.024
	car.sway.track = 0.214
	car.sway.tyre_width = 0.071
	car.sway.bite = 0.6
	car.sway.pitch_inertia = 0.02
	car.sway.roll_inertia = 0.018
	car.sway.wheel_reaction = 0.45
	car.sway.damping.bounce = 0.24
	car.sway.damping.roll = 0.4
	car.sway.bar.behind = 0.13
	car.sway.bar.height = 0.05
	car.sway.roof.front = 0.1
	car.sway.roof.rear = 0.175
	car.sway.roof.half = 0.075
	car.sway.roof.height = 0.222
	return car


static func _trainer() -> CarSpec:
	var car := _touring_car_chassis()
	car.id = "trainer"
	car.grip = 1.65
	car.drive_force = 4.5
	car.brake_force = 6
	car.top_speed = 3.6
	car.gear_ratio = 13
	car.max_steer = 0.25
	car.body_color = 0xf6c21c
	return car


static func _stock() -> CarSpec:
	var car := _touring_car_chassis()
	car.body = "gt"
	car.id = "stock"
	car.wheel_radius = 0.031
	car.mass = 1.45
	car.wheelbase = 0.251
	car.cg_to_front = 0.13
	car.cg_height = 0.025
	car.yaw_inertia = 0.019
	car.grip = 1.95
	car.drive_force = 9
	car.brake_force = 11.8
	car.top_speed = 8
	car.gear_ratio = 8.66
	car.max_steer = 0.38
	car.body_color = 0xd81b7e
	return car


static func _club() -> CarSpec:
	var car := _touring_car_chassis()
	car.body = "prototype"
	car.id = "club"
	car.mass = 1.33
	car.grip = 2.2
	car.drive_force = 11
	car.brake_force = 15
	car.top_speed = 13.1
	car.gear_ratio = 4.75
	car.max_steer = 0.4
	car.body_color = 0xff6a13
	return car


static func _buggy_classic() -> CarSpec:
	var car := _classic_buggy_chassis()
	car.id = "buggyClassic"
	car.grip = 1.4
	car.drive_force = 6.5
	car.brake_force = 7
	car.top_speed = 7.8
	car.gear_ratio = 10
	car.max_steer = 0.4
	car.body_color = 0x1b6fc4
	return car


static func _buggy4wd() -> CarSpec:
	var car := _buggy4wd_chassis()
	car.id = "buggy4wd"
	car.grip = 1.7
	car.drive_force = 18.5
	car.brake_force = 14
	car.top_speed = 13
	car.gear_ratio = 7.5
	# Mehr Einschlag lässt ihn auf Teppich schon bei halber Lenkung ausbrechen.
	car.max_steer = 0.36
	car.body_color = 0xe8641b
	return car


static func _monster_van() -> CarSpec:
	var car := _monster_van_chassis()
	car.id = "monsterVan"
	car.grip = 1.23
	car.drive_force = 21.5
	car.brake_force = 8
	car.top_speed = 6.6
	car.gear_ratio = 14.7
	car.max_steer = 0.36
	car.body_color = 0xf2c21a
	return car


## Der Motor zieht, bis die zur Hebelstellung passende Drehzahl erreicht ist.
static func motor_force(spec: CarSpec, speed: float, throttle: float) -> float:
	return spec.drive_force * minf(throttle, maxf(0.0, (throttle * 1.04 - speed / spec.top_speed) * 2.0))


## Querbeschleunigung, ab der die inneren Räder abheben.
static func tip_limit(spec: CarSpec) -> float:
	if not spec.sway:
		return INF
	# Der weiche Aufbau neigt sich nach außen, bis die inneren Federn ganz entlastet sind.
	var lean := 2.0 * GRAVITY / (spec.sway.spring ** 2) / spec.sway.track
	return GRAVITY * (spec.sway.track / 2.0 / spec.cg_height - lean)


## Vortrieb in N, ab dem die Vorderräder abheben.
static func lift_force(spec: CarSpec) -> float:
	return spec.mass * GRAVITY * (spec.wheelbase - spec.cg_to_front) / spec.cg_height if spec.sway else INF


static func drag_force(speed: float) -> float:
	return ROLLING_DRAG * tanh(speed * 8.0) + AIR_DRAG * speed * absf(speed)
