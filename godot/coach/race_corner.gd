## Kurve aus Sicht des Fahrers, Positionen in Metern auf der Ideallinie.
class_name RaceCorner
extends RefCounted

var id: String
var dir: int
## Bremspunkt bei idealer Fahrt
var s_brake: float
var s_entry: float
var s_apex: float
var s_exit: float
var needs_brake: bool
var ideal_speed: float
## Kleinstes Solltempo im gemessenen Bereich; kleiner als am Scheitel, wenn man aus einer Kehre heraus beschleunigt
var ideal_minimum: float
## Messabschnitt für den Zeitvergleich
var from := 0.0
var to := 0.0
var ideal_time := 0.0
