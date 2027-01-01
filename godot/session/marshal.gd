## Wo der Streckenposten ein Auto absetzt, das vor einer Steilwand hängt.
class_name Marshal
extends RefCounted

## Anlauf vor einer Steilwand, m
const RUN_UP := 2.5


## Mitten in der Auffahrt einer Steilwand kommt ein stehendes Auto kaum weiter: lieber mit Anlauf davor.
static func before_wall(line: Path, relief: Relief, s: float, direction: int = 1) -> float:
	if not relief or not relief.has_banks() or not relief.on_bank(line.at(s)):
		return s
	var here := line.at(s)
	var ahead := line.at(s + direction * 0.3)
	if relief.height(ahead.x, ahead.y) <= relief.height(here.x, here.y):
		return s
	var at := s
	while relief.on_bank(line.at(at)):
		at -= direction * line.step()
	return line.wrap_s(at - direction * RUN_UP)
