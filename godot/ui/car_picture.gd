## Bild eines Autos mit durchsichtigem Hintergrund, aus dem Modell gerechnet; neue Autos brauchen keine Bilddatei.
## Das Menü erscheint sofort, die Bilder folgen nacheinander.
class_name CarPicture
extends TextureRect

const PIXELS := Vector2i(840, 510)

static var _taken: Dictionary[String, Texture2D] = {}
static var _busy := false

var _id: String


func _init(id: String, least: Vector2) -> void:
	_id = id
	custom_minimum_size = least
	expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _ready() -> void:
	if not _taken.has(_id):
		var tree := get_tree()
		while _busy:
			await tree.process_frame
		if not _taken.has(_id):
			await _shoot(_id, tree)
	if is_instance_valid(self):
		texture = _taken[_id]


## Hängt am Fenster statt an diesem Bild und meldet sich selbst frei: Nach einem Seitenwechsel gibt es
## das Bild nicht mehr, die Aufnahme soll trotzdem fertig werden und die nächsten durchlassen.
static func _shoot(id: String, tree: SceneTree) -> void:
	_busy = true
	var room := SubViewport.new()
	room.size = PIXELS
	room.own_world_3d = true
	room.transparent_bg = true
	room.msaa_3d = Viewport.MSAA_8X
	room.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var env := Environment.new()
	var sky := Sky.new()
	sky.sky_material = SceneMaterials.shader("halle")
	env.sky = sky
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color.TRANSPARENT
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_white = 4.0
	var holder := WorldEnvironment.new()
	holder.environment = env
	room.add_child(holder)
	var light := DirectionalLight3D.new()
	light.light_color = Color("fff4e2")
	light.light_energy = 1.0
	light.look_at_from_position(Vector3(1.5, 4, 3), Vector3.ZERO)
	room.add_child(light)
	# Immer derselbe Abstand, damit man sieht, welches Auto größer ist.
	var camera := Camera3D.new()
	camera.fov = 14.5
	camera.look_at_from_position(Vector3(0.95, 0.62, 1.05), Vector3(0, 0.07, 0))
	room.add_child(camera)
	var car := Car.new(CarSpec.CARS[id])
	var ground := func(_x: float, _y: float) -> float: return 0.0
	car.reset(0, 0, 0, 0, ground)
	# Kurz stehen lassen, damit die Federung einsinkt
	for i: int in 60:
		car.update(1.0 / 60.0, DriverInput.new(), Surface.ASPHALT, ground)
	car.steer_angle = 0.25
	var model := CarModel.new(car.spec)
	room.add_child(model)
	model.update(car)
	tree.root.add_child(room)
	for i: int in 4:
		await tree.process_frame
	await RenderingServer.frame_post_draw
	var image := room.get_texture().get_image()
	image.generate_mipmaps()
	_taken[id] = ImageTexture.create_from_image(image)
	room.queue_free()
	_busy = false
