## Merkt sich, ob ein Auto auf oder unter der Brücke ist. Hinauf geht es nur über die
## Enden oder durch die Luft. So springt der Boden unter den Rädern nie um eine Etage.
class_name Level
extends RefCounted

## So weit vor den Enden gilt das Auto schon als auf der Brücke: Seine Vorderräder sind früher dort als die Mitte, m
const RUN_UP := 0.5
## Wer von der Seite über das Geländer kommt, landet nur auf der Platte, wenn er mindestens so hoch ist, m
const BELOW := 0.04

var on_deck := false
var _inside := false
var _relief: Relief
var _car: Car


func _init(relief: Relief, car: Car) -> void:
	_relief = relief
	_car = car


## Boden unter dem Auto
func ground(x: float, y: float) -> float:
	return _relief.height(x, y, on_deck)


## Nach dem Umsetzen des Autos: Hier steht es, ob oben oder unten, sagt der Aufrufer.
func place(deck: bool) -> void:
	on_deck = deck
	_inside = deck


## In jedem Bild vor dem Fahren aufrufen
func update() -> void:
	var along := _relief.along_deck(_car.x, _car.y)
	var inside := not is_nan(along) and along > -RUN_UP and along < _relief.deck_length() + RUN_UP
	if not inside:
		on_deck = false
	elif not on_deck:
		var deck := _relief.deck_height(_car.x, _car.y)
		on_deck = _relief.edge_at(_car) < 0.0 if is_nan(deck) else not _inside and _car.z > deck - BELOW
	_inside = inside
