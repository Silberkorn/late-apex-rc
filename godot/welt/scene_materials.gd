## Macht aus den exportierten Materialien solche, die in Godot aussehen wie im Original.
class_name SceneMaterials
extends RefCounted

const FOLDER := "res://welt/modelle/"
const SHADERS := "res://welt/schattierer/"
## So nennt der Export die Grashalme: niedrig und im Wind
const GRASS_HEIGHT := 0.06

var _info: Dictionary
var _signs: Dictionary
var _done: Dictionary[String, Material] = {}


func _init(info: Dictionary, signs: Dictionary = {}) -> void:
	_info = info
	_signs = signs


static func shader(name: String) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load(SHADERS + name + ".gdshader")
	return m


func is_grass(material: Material) -> bool:
	return material != null and _info.get(material.resource_name, {}).get("tall", 1.0) < GRASS_HEIGHT


func convert(old: Material) -> Material:
	if old == null:
		return old
	var name := old.resource_name
	if not _done.has(name):
		var made := _make(old, _info.get(name, {}))
		made.resource_name = name
		_done[name] = made
	return _done[name]


func _make(old: Material, i: Dictionary) -> Material:
	var b := old as BaseMaterial3D
	if b == null:
		return old
	if _signs.has(old.resource_name):
		var picture := Image.new()
		picture.load_png_from_buffer(Marshalls.base64_to_raw(_signs[old.resource_name]))
		# glTF legt Bilder andersherum ab als die Zeichenfläche im Original.
		picture.flip_y()
		picture.generate_mipmaps()
		b.albedo_texture = ImageTexture.create_from_image(picture)
	if i.has("surface"):
		return _ground(b, i)
	if i.has("sway"):
		var plant := shader("pflanze")
		plant.set_shader_parameter("karte", b.albedo_texture != null)
		plant.set_shader_parameter("blatt", b.albedo_texture)
		plant.set_shader_parameter("ausschlag", i.sway)
		plant.set_shader_parameter("hoehe", i.tall)
		var tone := b.albedo_color.srgb_to_linear()
		plant.set_shader_parameter("ton", Vector3(tone.r, tone.g, tone.b))
		return plant
	if i.has("flag"):
		var cloth := shader("fahne")
		cloth.set_shader_parameter("bild", b.albedo_texture)
		cloth.set_shader_parameter("farbe", b.albedo_color)
		return cloth
	if i.has("order") and b.shading_mode == BaseMaterial3D.SHADING_MODE_UNSHADED:
		var over := shader("auflage")
		over.set_shader_parameter("bild", b.albedo_texture)
		over.set_shader_parameter("farbe", b.albedo_color)
		over.set_shader_parameter("kacheln", Vector2(b.uv1_scale.x, b.uv1_scale.y))
		over.set_shader_parameter("versatz", Vector2(b.uv1_offset.x, b.uv1_offset.y))
		over.render_priority = clampi(int(i.order), -100, 100)
		return over
	_refine(b, i)
	return b


func _refine(b: BaseMaterial3D, i: Dictionary) -> void:
	# Farbige Exemplare (Blumen, Randpunkte) bringen ihre Farbe je Stück mit.
	b.vertex_color_use_as_albedo = true
	b.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if i.get("clearcoat", 0.0) > 0.0:
		b.clearcoat_enabled = true
		b.clearcoat = i.clearcoat
		b.clearcoat_roughness = i.clearcoatRoughness
	if i.has("order"):
		b.render_priority = clampi(int(i.order), -100, 100)
		b.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		b.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		b.disable_fog = i.get("fog") == false
	elif b.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR:
		b.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE
	# Waldrand und Hügel sieht man von innen; glTF kennt dafür keine Angabe.
	if i.get("backSide", false):
		b.cull_mode = BaseMaterial3D.CULL_DISABLED


func _ground(b: BaseMaterial3D, i: Dictionary) -> ShaderMaterial:
	var o: Dictionary = i.options
	var m := shader("lehm" if i.surface == "lehm" else "boden")
	m.set_shader_parameter("groesse", 1.0 / i.repeat[0])
	m.set_shader_parameter("ton", Vector3(o.tint[0], o.tint[1], o.tint[2]))
	m.set_shader_parameter("relief", o.bump)
	m.set_shader_parameter("flecken", o.patches)
	m.set_shader_parameter("buntheit", o.get("chroma", 1.0))
	if i.surface == "lehm":
		m.set_shader_parameter("farbe", b.albedo_texture)
		m.render_priority = clampi(int(i.order), -100, 100)
	else:
		for pair: Array in [["farbe", "color"], ["normale", "normal"], ["rauheit", "rough"]]:
			m.set_shader_parameter(pair[0], load("%s%s-%s.jpg" % [FOLDER, i.surface, pair[1]]))
	return m
