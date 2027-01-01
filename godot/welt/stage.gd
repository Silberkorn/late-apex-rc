## Bühne: hält genau eine Welt und ein Auto und zeigt sie.
class_name Stage
extends Node3D

var pilot := PilotCamera.new()
var light := Daylight.new()
var quality := Quality.new()
var model: CarModel
var world: ModelScene
## Fahrhilfen und alles, was sich außer dem Auto bewegt
var aids: Node3D
var _name := ""
var _car: Car


func _ready() -> void:
	add_child(light)
	add_child(pilot)
	pilot.make_current()


## `place`: Strecke oder "lot". Was schon da ist, bleibt stehen, damit ein Neustart nicht ruckelt.
func show_place(place: String, car: Car, extra: Node3D, stand: Track.Stand, view: float, top_target: Path = null, goal: Vec2 = null, ground: Callable = Callable()) -> void:
	# Mit der Sprache wechseln auch die Schilder.
	var key := place + "/" + I18n.language
	if key != _name:
		if world:
			world.queue_free()
		world = ModelScene.new("welt-" + place)
		add_child(world)
		var built_in := world.part("hilfen")
		if built_in:
			built_in.visible = false
		light.show_light(world.info.light)
		_name = key
	if aids:
		aids.queue_free()
	aids = extra
	if aids:
		add_child(aids)
	if not model or not _car or _car.spec.id != car.spec.id:
		if model:
			model.queue_free()
		model = CarModel.new(car.spec)
		add_child(model)
	_car = car
	model.ground = ground
	quality.reset()
	quality.apply(get_viewport(), light.environment, world)
	pilot.configure(stand, view, top_target, goal)


func render(dt: float, real_dt: float) -> void:
	if not _car:
		return
	model.update(_car)
	pilot.update(_car, dt)
	if aids and aids.has_method("update"):
		aids.call("update", pilot.global_position, model.position + Vector3.UP * _car.z)
	if quality.tick(real_dt):
		quality.apply(get_viewport(), light.environment, world)
