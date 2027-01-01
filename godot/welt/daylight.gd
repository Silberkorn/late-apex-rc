## Licht, Himmel und Nachbearbeitung für draußen und für die Halle
class_name Daylight
extends Node3D

const ELEVATION := 47.9
## Von links, etwas hinter dem Fahrer: Schatten fallen seitlich und zeigen die Formen.
const AZIMUTH := 158.0
## In der Halle leuchten Röhren von oben. So weit geneigt, dass auch flache Rohre und das Auto einen Schatten zeigen.
const HALL := Vector3(-0.5, 1.0, 0.3)

var environment := Environment.new()
var sun := DirectionalLight3D.new()
var _skies: Dictionary[String, Sky] = {}


func _init() -> void:
	sun.shadow_enabled = true
	sun.directional_shadow_blend_splits = true
	sun.shadow_bias = 0.015
	sun.shadow_normal_bias = 0.25
	add_child(sun)
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	environment.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	environment.tonemap_white = 4.0
	environment.ssao_radius = 0.6
	environment.ssao_intensity = 2.0
	environment.ssil_radius = 2.0
	environment.glow_enabled = true
	environment.glow_intensity = 0.35
	environment.glow_bloom = 0.02
	environment.fog_mode = Environment.FOG_MODE_DEPTH
	environment.fog_light_color = Color("b4bfd0")
	environment.fog_density = 1.0
	environment.fog_depth_begin = 45.0
	environment.fog_depth_end = 330.0
	environment.fog_sky_affect = 0.0
	environment.adjustment_enabled = true
	environment.adjustment_contrast = 1.12
	environment.adjustment_saturation = 1.12
	var holder := WorldEnvironment.new()
	holder.environment = environment
	add_child(holder)


func _sky(kind: String) -> Sky:
	if not _skies.has(kind):
		var m := SceneMaterials.shader("himmel" if kind == "sun" else "halle")
		if kind == "sun":
			m.set_shader_parameter("foto", load(SceneMaterials.FOLDER + "sky.jpg"))
			m.set_shader_parameter("licht", load(SceneMaterials.FOLDER + "sky-light.hdr"))
		_skies[kind] = Sky.new()
		_skies[kind].sky_material = m
	return _skies[kind]


## `kind`: "sun" oder "hall"
func show_light(kind: String) -> void:
	var out := kind == "sun"
	environment.sky = _sky(kind)
	environment.fog_enabled = out
	environment.tonemap_exposure = 1.0
	# In der Halle kommt viel Licht von überall. Ganz so gleichmäßig wie im Original stünde alles ohne Schatten da:
	# weniger Rundumlicht, mehr von den Röhren, dazu kräftigere Abschattung, wo Dinge den Boden berühren.
	environment.background_energy_multiplier = 1.0 if out else 0.62
	environment.ssao_intensity = 2.0 if out else 3.5
	environment.ssao_radius = 0.6 if out else 0.45
	environment.ssao_light_affect = 0.0 if out else 0.35
	var el := deg_to_rad(ELEVATION)
	var az := deg_to_rad(AZIMUTH)
	sun.look_at_from_position(Vector3(cos(el) * cos(az), sin(el), cos(el) * sin(az)) if out else HALL.normalized(), Vector3.ZERO)
	sun.light_color = Color("fff0d8") if out else Color("f4f7ff")
	sun.light_energy = (3.6 if out else 3.1) / PI
	sun.light_angular_distance = 0.3 if out else 2.5
	sun.directional_shadow_max_distance = 60.0 if out else 40.0
