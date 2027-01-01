## Flüssig ist beim Üben wichtiger als hübsch: Schafft der Rechner die Bildrate nicht,
## wird schrittweise vereinfacht. Es geht nur abwärts, damit das Bild nicht pendelt.
class_name Quality
extends RefCounted

## Von fein nach grob. `grass` ist der Anteil der gezeichneten Halme, `scale` die Auflösung der 3D-Ansicht.
const LEVELS: Array[Dictionary] = [
	{"scale": 1.0, "grass": 1.0, "ao": true, "bounce": true, "shadow": 4096, "msaa": Viewport.MSAA_4X},
	{"scale": 0.85, "grass": 0.55, "ao": true, "bounce": false, "shadow": 4096, "msaa": Viewport.MSAA_4X},
	{"scale": 0.7, "grass": 0.25, "ao": false, "bounce": false, "shadow": 2048, "msaa": Viewport.MSAA_2X},
	{"scale": 0.55, "grass": 0.0, "ao": false, "bounce": false, "shadow": 2048, "msaa": Viewport.MSAA_DISABLED},
]
const MINIMUM_FPS := 48.0
const WINDOW := 90
## Mehr Bildpunkte als in Full HD sieht man beim Fahren kaum, kosten aber viel.
const ENOUGH_HEIGHT := 1200.0

var level := 0
var _times := PackedFloat64Array()


func apply(viewport: Viewport, environment: Environment, world: ModelScene) -> void:
	var l := LEVELS[level]
	viewport.msaa_3d = l.msaa
	viewport.scaling_3d_scale = minf(1.0, ENOUGH_HEIGHT / maxf(1.0, viewport.get_visible_rect().size.y * viewport.get_final_transform().get_scale().y)) * l.scale
	environment.ssao_enabled = l.ao
	environment.ssil_enabled = l.bounce
	environment.ssr_enabled = l.bounce
	RenderingServer.directional_shadow_atlas_set_size(l.shadow, true)
	if world:
		world.thin_grass(l.grass)


## Neue Welt: Das Laden selbst darf nicht als Ruckeln zählen.
func reset() -> void:
	_times.clear()


## Gibt true zurück, wenn es ab jetzt einfacher werden soll.
func tick(dt: float) -> bool:
	# Lange Pausen heißen: Fenster verdeckt oder Neuaufbau, nicht zu langsam.
	if dt > 0.15:
		_times.clear()
		return false
	_times.append(dt)
	if _times.size() < WINDOW:
		return false
	_times.sort()
	var median := _times[roundi(WINDOW / 2.0)]
	_times.clear()
	if median <= 1.0 / MINIMUM_FPS or level >= LEVELS.size() - 1:
		return false
	level += 1
	return true
