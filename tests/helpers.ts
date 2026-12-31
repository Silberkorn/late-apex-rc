import { Car, type DriverInput } from '../src/sim/car';
import type { CarSpec } from '../src/sim/carSpec';

export const FRAME = 1 / 60;

export function carAt(spec: CarSpec, p: { x: number; y: number; heading: number }, speed = 0): Car {
  const car = new Car(spec);
  car.reset(p.x, p.y, p.heading, speed);
  return car;
}

export function drive(car: Car, seconds: number, input: DriverInput): void {
  for (let t = 0; t < seconds; t += FRAME) car.update(FRAME, input);
}
