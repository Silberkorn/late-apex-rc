## Fahrhilfen auf der Strecke, für alle Rennstrecken gleich
class_name Aids
extends Node3D

const GAS := Color("35c46a")
const HOLD := Color("f6c21c")
const BRAKE := Color("e5352b")
const APEX := Color("2f7fe0")
## So durchsichtig wird eine Bremstafel, solange das Auto dahinter ist.
const SEE_THROUGH := 0.22

var _circuit: Circuit
var _boards: Array[MeshInstance3D] = []
var _size := 0.5


func _init(circuit: Circuit, help: String) -> void:
	_circuit = circuit
	if help == "full":
		add_child(_guide_line())
	if help != "none":
		for c: RaceCorner in circuit.corners:
			_corner_marks(c)


## Bodenhöhe auf oder neben `path`, wenn man dort bei `s` ist; 0 auf ebenen Strecken
static func height_on(circuit: Circuit, path: Path) -> Callable:
	if not circuit.land:
		return func(_p: Vec2, _s: float) -> float: return 0.0
	var relief := circuit.land.relief
	var span := circuit.bridge if path == circuit.line else relief.bridge
	return func(p: Vec2, s: float) -> float: return relief.height(p.x, p.y, span != null and s > span.from and s < span.to)


## Knapp über dem Boden; im Gelände folgt die Höhe ihm.
func _above(path: Path, lift: float) -> Callable:
	var ground := height_on(_circuit, path)
	var extra := lift + 0.004 if _circuit.land else lift
	return func(p: Vec2, s: float) -> float: return ground.call(p, s) + extra


## Farbige Ideallinie: grün = Gas, gelb = rollen und lenken, rot = bremsen.
func _guide_line() -> MeshInstance3D:
	var line := _circuit.line
	var limit := _circuit.profile.brake_limit
	var v := _circuit.profile.target
	var n := v.size()
	var color := func(s: float) -> Color:
		var i := line.index_at(s)
		if v[(i + 4) % n] - v[(i - 4 + n) % n] < -0.12:
			return BRAKE
		# Am Kurvenlimit rollen; auf Geraden liegt das Solltempo immer unter dem Limit.
		return HOLD if v[i] > limit[i] * 0.985 else GAS
	return Ribbon.along(line, 0.12, -0.12, Ribbon.paint(Color.WHITE, 0.75), _above(line, 0.01), color)


func _corner_marks(c: RaceCorner) -> void:
	var line := _circuit.line
	var center := _circuit.center
	var track := _circuit.track
	var narrow := not track.barriers.is_empty() or track.terrain != null
	if c.needs_brake:
		var hit := center.project(line.at(c.s_brake))
		var s := hit.s
		var i := center.index_at(s)
		var left := _circuit.room.left[i]
		var right := -_circuit.room.right[i]
		# In engen Gassen liegen viele Bremspunkte dicht beieinander: Dort reicht ein Balken um die Linie.
		var from := minf(left, hit.offset + 0.45) if narrow else left
		var to := maxf(right, hit.offset - 0.45) if narrow else right
		add_child(Ribbon.along(center, from, to, Ribbon.paint(BRAKE, 0.85), _above(center, 0.012), Callable(), s, s + 0.16))
		var gap := 0.05 if track.barriers else 0.3 if track.terrain else 0.45
		_size = 0.2 if track.barriers else 0.3 if track.terrain else 0.5
		# Nur auf der vom Fahrerstand abgewandten Seite, damit die Tafel nie das Auto verdeckt.
		var a := center.offset_point(s, left + gap)
		var b := center.offset_point(s, right - gap)
		var stand := track.stand
		var p := a if MathUtil.dist(a.x, a.y, stand.x, stand.y) >= MathUtil.dist(b.x, b.y, stand.x, stand.y) else b
		_board(p, height_on(_circuit, center).call(p, s))
	# Scheitelpunkt: blauer Punkt am Innenrand, dorthin zielen.
	var apex := line.at(c.s_apex)
	var high: float = height_on(_circuit, line).call(apex, c.s_apex) + (0.022 if _circuit.land else 0.014)
	add_child(Ribbon.disc(0.14 if narrow else 0.2, apex, high, Ribbon.paint(APEX)))


## Bremstafel, zum Fahrerstand gedreht, weil von dort geschaut wird.
func _board(p: Vec2, ground: float) -> void:
	var stand := _circuit.track.stand
	var board := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(_size, _size)
	board.mesh = quad
	var face: StandardMaterial3D = Ribbon.paint(BRAKE)
	# Blendet aus, wenn das Auto dahinter fährt.
	face.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	face.render_priority = 20
	board.material_override = face
	board.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	board.position = Vector3(p.x, ground + (0.17 if _size > 0.3 else 0.06) + _size / 2.0, -p.y)
	board.rotation.y = atan2(stand.x - p.x, p.y - stand.y)
	var letter := Label3D.new()
	letter.text = "B"
	letter.font_size = 160
	letter.pixel_size = _size * 0.8 / 160.0
	letter.outline_size = 0
	letter.position.z = 0.004
	letter.render_priority = 21
	board.add_child(letter)
	add_child(board)
	_boards.append(board)


func update(eye: Vector3, car: Vector3) -> void:
	var way := car - eye
	var distance := way.length()
	var dir := way.normalized()
	for b: MeshInstance3D in _boards:
		var to_sign := b.global_position - eye
		var along := to_sign.dot(dir)
		# Halbe Tafel und halbes Auto, auf die Entfernung der Tafel bezogen
		var hides := along > 0.0 and along < distance and (to_sign - dir * along).length() < _size * 0.7 + 0.25 * along / distance
		var seen := SEE_THROUGH if hides else 1.0
		(b.material_override as StandardMaterial3D).albedo_color.a = seen
		(b.get_child(0) as Label3D).modulate.a = seen
