## Trainer für das Zurücklenken. Im RC-Rennsport wird das Lenkrad nie losgelassen,
## sondern gleichmäßig auf null zurückgeführt. Bewertet wird deshalb,
##  1. ob man rechtzeitig damit anfängt (Maß: wie weit dreht das Auto über das Ziel hinaus) und
##  2. ob er führt, statt das Lenkrad zurückschnappen zu lassen.
class_name UnwindCoach
extends RefCounted

## So lange dauert ruhiges Zurückführen; daraus folgt, wann man anfangen muss.
const UNWIND_TIME := 0.55
## Verzögerung von Servo und Auto
const CAR_LAG := 0.08
## Schneller als das schafft es nur die Feder im Lenkrad. Knapp gewählt: Zügiges Führen soll nichts kosten.
const SNAP_SECONDS := 0.1
## So weit schlägt das Lenkrad nur beim Loslassen auf die Gegenseite; darunter ist es eine Korrektur.
const SNAP_COUNTER := 0.45
const DEG := 180.0 / PI

var corners: Array[PathCorner]
## Je Kurve `verdict`, `stars`, `overshootDeg` (über die Zielrichtung hinaus) und `unwindSeconds`
var scores: Array[Dictionary] = []
## Jetzt müsste zurückgelenkt werden, das Rad ist aber noch eingeschlagen.
var overdue := false
## Die Ansage läuft (kurz vor dem idealen Moment bis zum Ende des Zurücklenkens).
var cue_active := false

var _reaction: float
var _index := 0
var _announced := false
var _cued := false
## Einschlag, der gerade gehalten wird. Folgt langsam nach unten, falls er in der Kurve
## weniger braucht, aber nie unter 60 % des Höchstwerts: Sonst würde ein sehr ruhiges
## Zurückführen als weiteres Halten gelten.
var _held := 0.0
var _peak := 0.0
## In dieser Kurve wurde schon spürbar eingelenkt.
var _steered := false
var _time := 0.0
var _last_held_at := 0.0
## Lenkrad zurück in der Mitte: Dauer des Wegs, Zeit seitdem, zur Gegenseite durchgeschlagen
var _centred := false
var _seconds := 0.0
var _wait := 0.0
var _counter := false
var _overshoot := 0.0


## `reaction`: so viele Sekunden vor dem idealen Moment kommt die Ansage.
func _init(path: Path, reaction: float) -> void:
	corners = path.corners()
	_reaction = reaction


func done() -> bool:
	return _index >= corners.size()


func stars() -> int:
	if scores.is_empty():
		return 1
	var sum := 0.0
	for score: Dictionary in scores:
		sum += score.stars
	return maxi(1, floori(sum / scores.size() + 0.34))


## `steer`: Einschlag nach Expo. In Lenkradstellung würden kleine Korrekturen um die Mitte als Lenken zählen.
## Ereignisse: `turnIn` mit Richtung, `unwind` und `score`
func update(dt: float, s: float, heading: float, yaw_rate: float, speed: float, steer: float) -> Array[Dictionary]:
	var events: Array[Dictionary] = []
	overdue = false
	cue_active = false
	if done():
		return events
	var corner := corners[_index]
	_time += dt

	if not _announced and corner.s_entry - s < speed * 0.45:
		_announced = true
		events.append({"type": "turnIn", "dir": corner.dir})
	if s < corner.s_entry - 1.0:
		return events

	var into := -corner.dir * steer
	var remaining := corner.dir * (corner.exit_heading - heading)
	var turning := maxf(0.0, corner.dir * yaw_rate)
	_overshoot = maxf(_overshoot, -remaining)

	_peak = maxf(_peak, into)
	_held = maxf(maxf(into, _held - 0.3 * dt), _peak * 0.6)
	var holding := into > 0.2 and into >= _held * 0.8
	if holding:
		_steered = true
		_last_held_at = _time
		_centred = false

	var lead := UNWIND_TIME / 2.0 + CAR_LAG
	if not _cued and into > 0.2 and remaining <= turning * (lead + _reaction):
		_cued = true
		events.append({"type": "unwind"})
	cue_active = _cued and not _centred
	overdue = holding and remaining <= turning * lead

	if into < minf(0.12, _held * 0.4) and _steered and not _centred and remaining * DEG < 30.0:
		_centred = true
		_seconds = _time - _last_held_at
		_wait = 0.0
		_counter = false
	if _centred:
		_wait += dt
		if into < -SNAP_COUNTER and not _opposite_corner_near(corner):
			_counter = true

	var next: PathCorner = corners[_index + 1] if _index + 1 < corners.size() else null
	var settled := _centred and (_wait > 0.5 or (next != null and s > next.s_entry - 0.2))
	var spun_away := -remaining * DEG > 100.0
	var ran_wide := s > corner.s_exit + 2.0 and (remaining * DEG > 30.0 or not _steered)
	if settled or spun_away or ran_wide:
		var score := _judge(corner, spun_away, ran_wide)
		scores.append(score)
		events.append({"type": "score", "score": score})
		_next_corner()
	return events


func _judge(corner: PathCorner, spun_away: bool, ran_wide: bool) -> Dictionary:
	var overshoot := maxf(0.0, _overshoot * DEG)
	var seconds := _seconds if _centred else 0.0
	var verdict := "clean"
	var count := 3
	if spun_away:
		verdict = "missed"
		count = 1
	elif ran_wide:
		verdict = "short"
		count = 1
	elif overshoot > 22.0:
		verdict = "late"
		count = 1
	# Folgt sofort die Gegenkurve (Slalom), ist zügiges Umlenken richtig.
	elif not _opposite_corner_near(corner) and (seconds < SNAP_SECONDS or (_centred and _counter)):
		verdict = "snapped"
		count = 2
	elif overshoot > 13.0:
		verdict = "ok"
		count = 2
	return {"verdict": verdict, "stars": count, "overshootDeg": overshoot, "unwindSeconds": seconds}


func _opposite_corner_near(corner: PathCorner) -> bool:
	if _index + 1 >= corners.size():
		return false
	var next := corners[_index + 1]
	return next.dir != corner.dir and next.s_entry - corner.s_exit < 2.5


func _next_corner() -> void:
	_index += 1
	_announced = false
	_cued = false
	_held = 0.0
	_peak = 0.0
	_steered = false
	_centred = false
	_overshoot = 0.0
	_last_held_at = _time
	overdue = false
	cue_active = false
