## Ein exportiertes Modell (Auto, Welt oder Pylone), fertig aufbereitet zum Anzeigen
class_name ModelScene
extends Node3D

## Angaben aus der JSON-Datei neben dem Modell
var info: Dictionary
## Modellname -> Sprache, in der es zuerst geladen wurde
static var _languages: Dictionary[String, String] = {}
var _grass: Array[MultiMeshInstance3D] = []


func _init(name: String) -> void:
	info = JSON.parse_string(FileAccess.get_file_as_string(SceneMaterials.FOLDER + name + ".json"))
	# Das zwischengespeicherte Modell trägt schon fertige Schilder. In einer anderen Sprache braucht es ein frisches.
	var first: String = _languages.get_or_add(name, I18n.language)
	var mode := ResourceLoader.CACHE_MODE_REUSE if first == I18n.language else ResourceLoader.CACHE_MODE_IGNORE
	var root: Node3D = (ResourceLoader.load(SceneMaterials.FOLDER + name + ".glb", "", mode) as PackedScene).instantiate()
	add_child(root)
	var file := SceneMaterials.FOLDER + name + ".bin"
	var numbers := FileAccess.get_file_as_bytes(file).to_float32_array() if info.instances else PackedFloat32Array()
	var silent := {}
	for n: String in info.silent:
		silent[n] = true
	var many: Dictionary[String, Dictionary] = {}
	for i: Dictionary in info.instances:
		many[i.name] = i
	var materials := SceneMaterials.new(info.materials, _signs(name))
	for mi: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		# Geladene Netze teilen sich alle Exemplare, einmal umstellen genügt.
		if not mi.mesh.has_meta("fertig"):
			for k: int in mi.mesh.get_surface_count():
				var old := mi.mesh.surface_get_material(k)
				if materials.is_grass(old):
					mi.mesh.set_meta("gras", true)
				mi.mesh.surface_set_material(k, materials.convert(old))
			mi.mesh.set_meta("fertig", true)
		# Die automatische Vereinfachung wirft flache Ecken weg, an denen die Deckkraft hängt.
		mi.lod_bias = 100.0
		if silent.has(String(mi.name)):
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if many.has(String(mi.name)):
			_multiply(mi, many[String(mi.name)], numbers)


func part(name: String) -> Node3D:
	return find_child(name, true, false)


## Schilder in der eingestellten Sprache, Materialname -> Bild. Im Modell selbst stehen sie auf Deutsch.
static func _signs(name: String) -> Dictionary:
	var file := SceneMaterials.FOLDER + name + "-schilder.json"
	if I18n.language == "de" or not FileAccess.file_exists(file):
		return {}
	return JSON.parse_string(FileAccess.get_file_as_string(file)).get(I18n.language, {})


func _multiply(mi: MeshInstance3D, i: Dictionary, numbers: PackedFloat32Array) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = i.color
	mm.mesh = mi.mesh
	mm.instance_count = roundi(i.count / (16.0 if i.color else 12.0))
	mm.buffer = numbers.slice(int(i.from), int(i.from + i.count))
	var m := MultiMeshInstance3D.new()
	m.multimesh = mm
	m.lod_bias = 100.0
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if i.shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	if mi.mesh.has_meta("gras"):
		_grass.append(m)
	mi.visible = false


## Anteil der gezeichneten Halme, 0..1
func thin_grass(share: float) -> void:
	for m: MultiMeshInstance3D in _grass:
		m.multimesh.visible_instance_count = roundi(m.multimesh.instance_count * share)
