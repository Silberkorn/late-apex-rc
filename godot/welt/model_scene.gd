## Ein exportiertes Modell (Auto, Welt oder Pylone), fertig aufbereitet zum Anzeigen
class_name ModelScene
extends Node3D

## Angaben aus der JSON-Datei neben dem Modell
var info: Dictionary
var _grass: Array[MultiMeshInstance3D] = []


func _init(name: String) -> void:
	info = JSON.parse_string(FileAccess.get_file_as_string(SceneMaterials.FOLDER + name + ".json"))
	var root: Node3D = (load(SceneMaterials.FOLDER + name + ".glb") as PackedScene).instantiate()
	add_child(root)
	var silent := {}
	for n: String in info.silent:
		silent[n] = true
	var many: Dictionary[String, Dictionary] = {}
	for i: Dictionary in info.instances:
		many[i.name] = i
	var materials := SceneMaterials.new(info.materials)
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
			_multiply(mi, many[String(mi.name)])


func part(name: String) -> Node3D:
	return find_child(name, true, false)


func _multiply(mi: MeshInstance3D, i: Dictionary) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = i.color
	mm.mesh = mi.mesh
	mm.instance_count = roundi(i.data.size() / (16.0 if i.color else 12.0))
	mm.buffer = PackedFloat32Array(i.data)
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
