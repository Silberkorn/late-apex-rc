import type * as THREE from 'three';
import type { Car } from '../sim/car';
import type { CarSpec } from '../sim/carSpec';
import { BuggyModel } from './buggyModel';
import { CarModel } from './carModel';
import { OnroadModel } from './onroadModel';
import { VanModel } from './vanModel';

/** Ein Auto zum Ansehen */
export interface Model {
  readonly root: THREE.Object3D;
  update(car: Car): void;
}

export function modelOf(spec: CarSpec): Model {
  switch (spec.body) {
    case 'touring': return new CarModel(spec.bodyColor);
    case 'gt': case 'prototype': return new OnroadModel(spec);
    case 'van': return new VanModel(spec);
    default: return new BuggyModel(spec);
  }
}
