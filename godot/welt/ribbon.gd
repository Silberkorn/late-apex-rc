## Flache Bänder und Flächen auf der Fahrbahn
class_name Ribbon
extends RefCounted


## Leuchtende Hilfslinien: bewusst ohne Licht, damit sie überall gleich aussehen. Durchscheinende liegen am Boden und nehmen Schatten an.
static func paint(color: Color, opacity: float = 1.0) -> Material:
	if opacity < 1.0:
		var line := SceneMaterials.shader("hilfslinie")
		line.set_shader_parameter("farbe", Color(color, opacity))
		line.render_priority = 20
		return line
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = color
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.disable_fog = true
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	return m


## Markierung, die Licht und Schatten annimmt
static func road_paint(color: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.72
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


## Band entlang eines Weges zwischen zwei seitlichen Abständen (positiv = links).
## `height(p, s)` gibt die Höhe, `color(s)` die Farbe je Teilstück.
static func along(path: Path, left: float, right: float, material: Material, height: Callable, color: Callable = Callable(), from: float = 0.0, to: float = NAN) -> MeshInstance3D:
	var length := (path.length if is_nan(to) else to) - from
	var n := maxi(2, ceili(length / 0.1))
	var points := PackedVector3Array()
	var colors := PackedColorArray()
	var index := PackedInt32Array()
	# Jedes Teilstück hat eigene Ecken, damit Farben hart aneinanderstoßen statt zu verlaufen.
	for i: int in n:
		var c: Color = color.call(path.wrap_s(from + length * (i + 0.5) / n)) if color.is_valid() else Color.WHITE
		for s: float in [from + length * i / n, from + length * (i + 1) / n]:
			for offset: float in [left, right]:
				var p := path.offset_point(s, offset)
				points.append(Vector3(p.x, height.call(p, path.wrap_s(s)), -p.y))
				colors.append(c)
		var k := 4 * i
		index.append_array([k, k + 1, k + 2, k + 2, k + 1, k + 3])
	return mesh(points, index, material, colors)


static func mesh(points: PackedVector3Array, index: PackedInt32Array, material: Material, colors: PackedColorArray = []) -> MeshInstance3D:
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = points
	arrays[Mesh.ARRAY_INDEX] = index
	if colors:
		arrays[Mesh.ARRAY_COLOR] = colors
	var normals := PackedVector3Array()
	normals.resize(points.size())
	normals.fill(Vector3.UP)
	arrays[Mesh.ARRAY_NORMAL] = normals
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh.surface_set_material(0, material)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


## Waagerechtes Rechteck, `turn` gegen den Uhrzeigersinn
static func slab(width: float, depth: float, center: Vec2, height: float, material: Material, turn: float = 0.0) -> MeshInstance3D:
	var w := width / 2.0
	var d := depth / 2.0
	var mi := mesh([Vector3(-w, 0, -d), Vector3(w, 0, -d), Vector3(-w, 0, d), Vector3(w, 0, d)], [0, 1, 2, 2, 1, 3], material)
	mi.position = Vector3(center.x, height, -center.y)
	mi.rotation.y = turn
	return mi


static func disc(radius: float, center: Vec2, height: float, material: Material) -> MeshInstance3D:
	var points := PackedVector3Array([Vector3.ZERO])
	var index := PackedInt32Array()
	for i: int in 25:
		points.append(Vector3(cos(i * TAU / 24.0), 0, sin(i * TAU / 24.0)) * radius)
		if i > 0:
			index.append_array([0, i, i + 1])
	var mi := mesh(points, index, material)
	mi.position = Vector3(center.x, height, -center.y)
	return mi
