## Was gerade läuft: ein Menü mit Vorführfahrt oder eine Fahrt des Nutzers. Was fehlt, bleibt leer.
class_name Activity
extends RefCounted

## update(dt: float, input: DriverInput)
var update := Callable()
var restart := Callable()
## Der Helfer stellt das Auto zurück, egal was es gerade macht.
var marshal := Callable()
## Kann das Auto nicht mehr selbst fahren? Dann ruft auch der Knopf am Sender den Helfer.
var crashed := Callable()
## Der Autopilot macht es vor.
var demo := Callable()
## Liefert das gefahrene Auto oder null; steht es mit gezogener Bremse, geht die Pause auch ohne Knopf am Sender auf.
var car := Callable()
var exit := Callable()
