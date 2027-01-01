class_name SpeedProfile
extends RefCounted

## Sollgeschwindigkeit mit begrenzter Beschleunigung.
var target: PackedFloat64Array
## Höchstgeschwindigkeit, um die nächste Kurve noch zu schaffen.
var brake_limit: PackedFloat64Array
var lap_time: float
