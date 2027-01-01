## Sagt, wo das Auto wieder auf die Strecke kommt. Schafft es ein Hindernis nicht, rückt die Stelle Stück für Stück vor.
class_name HelpSpot
extends RefCounted

## So viel weiter vorn stellt der Streckenposten das Auto ab der dritten Hilfe an derselben Stelle ab, m
const HELP_STEP := 1.5
## Wer vor einem Hindernis zurückrollt, hängt immer noch an derselben Stelle, m
const ROLLED_BACK := 6.5
## So weit muss das Auto danach selbst kommen, damit die Stelle als geschafft gilt, m
const PASSED := 5.0

var _line: Path
var _at := 0.0
var _count := 0
var _direction := 1


func _init(line: Path) -> void:
	_line = line


## Hing das Auto hier schon so oft, dass es weiter vorn weitergeht?
func moving() -> bool:
	return _count > 2


func reset() -> void:
	_count = 0


## In jedem Bild mit der Stelle auf der Ideallinie aufrufen, an der das Auto fährt
func update(s: float) -> void:
	if _count and _direction * _line.delta(_at, s) > HELP_STEP * _count + PASSED:
		reset()


## `direction`: 1 = in Fahrtrichtung unterwegs, -1 = rückwärts herum
func next(left_at: float, direction: int = 1) -> float:
	var since := direction * _line.delta(_at, left_at)
	if _count and since > -ROLLED_BACK and since < HELP_STEP * maxi(0, _count - 2) + 2.0:
		_count += 1
	else:
		_at = left_at
		_direction = direction
		_count = 1
	# Von der ersten Stelle aus gerechnet, damit es auch nach dem Zurückrollen vorangeht.
	return _line.wrap_s(_at + direction * HELP_STEP * (_count - 2)) if moving() else left_at
