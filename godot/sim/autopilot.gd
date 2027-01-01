## Fahrer für Sollmarke am Lenkrad, Vorführfahrt und Tests.
class_name Autopilot
extends RefCounted


## Lenkeinschlag, der das Auto auf den Weg bringt (Zielpunkt-Verfolgung).
static func ideal_steer(car: Car, path: Path, s: float, lookahead: float = NAN) -> float:
	var speed := car.speed()
	var ahead := 0.35 + speed * 0.16 if is_nan(lookahead) else lookahead
	var p := path.at(s + ahead)
	# Auf offenen Wegen hinter dem Ende geradeaus weiterzielen.
	var beyond := 0.0 if path.closed else maxf(0.0, s + ahead - path.length)
	var dx := p.x + cos(p.heading) * beyond - car.x
	var dy := p.y + sin(p.heading) * beyond - car.y
	var angle := MathUtil.wrap_angle(atan2(dy, dx) - car.heading)
	var reach := maxf(0.2, MathUtil.hypot(dx, dy))
	var curvature := 2.0 * sin(angle) / reach
	# Untersteuern: bei schneller Kurvenfahrt braucht es etwas mehr Einschlag.
	var wheel := atan(curvature * car.spec.wheelbase) + curvature * speed * speed * 0.0016
	return clampf(-wheel / car.spec.max_steer, -1.0, 1.0)


## Gas/Bremse, um eine Geschwindigkeit zu halten.
static func hold_speed(car: Car, target: float) -> float:
	var error := target - car.vx
	if error < -0.25:
		return clampf(error * 0.6, -1.0, 0.0)
	return clampf(target / car.spec.top_speed + error * 0.9, 0.0, 1.0)


## Höchstes Gas, bei dem ein steigfreudiges Auto noch lenkbar bleibt. Geradeaus dürfen die
## Vorderräder kurz abheben, beim Einlenken brauchen sie Last.
static func _steerable_gas(car: Car, steer: float) -> float:
	var spec := car.spec
	var share := 1.05 - 0.6 * minf(1.0, absf(steer) * 2.0) - 2.0 * maxf(0.0, car.pitch - 0.08)
	var pull := maxf(0.0, share) * CarSpec.lift_force(spec) / spec.drive_force
	# Je schneller das Auto rollt, desto weniger zieht der Motor bei gleichem Hebel.
	return clampf(maxf(pull, (pull / 2.0 + car.vx / spec.top_speed) / 1.04), 0.0, 1.0)


static func race_driver(car: Car, line: Path, profile: SpeedProfile, s: float, pace: float = 0.95) -> DriverInput:
	var sway := car.spec.sway
	# In der Luft hält das Gas die Nase: kurz bremsen senkt sie, Gas hebt sie.
	# Hohe Autos landen mit fast geraden Rädern, sonst haken sie ein und kippen.
	if car.airborne:
		return DriverInput.new(ideal_steer(car, line, s) * (0.4 if sway else 1.0), clampf((-0.05 - car.pitch) * 1.5, -0.1, 0.5))
	var target := profile.target[line.index_at(s + car.speed() * 0.05)] * pace
	# Weiche Reifen reagieren träge: weiter vorausschauen, sonst pendelt das Auto.
	var steer := ideal_steer(car, line, s, 0.35 + car.speed() * (0.12 if sway else 0.09))
	if not sway:
		return DriverInput.new(steer, hold_speed(car, target))
	# Heben die inneren Räder ab: Lenkung aufmachen und Gas weg, bis er wieder auf allen vieren steht.
	var tipping := clampf((absf(car.roll - car.ground_roll) - 0.2) / 0.12, 0.0, 1.0)
	if tipping > 0.0:
		return DriverInput.new(lerpf(steer, signf(car.roll) * 0.5, tipping), 0.0)
	# Gebremst wird nur hinten: Wer dabei stark einlenkt, dreht sich.
	var brake := -0.6 * (1.0 - minf(0.8, absf(steer) * 1.6))
	return DriverInput.new(steer, clampf(hold_speed(car, target), brake, _steerable_gas(car, steer)))
