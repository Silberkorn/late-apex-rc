import type { HelpLevel } from '../core/storage';
import type { Circuit } from '../session/raceSession';
import { CarpetOffroadWorld } from './carpetOffroadWorld';
import { ClayWorld } from './clayWorld';
import { HallWorld } from './hallWorld';
import { HangarWorld } from './hangarWorld';
import { SportsHallWorld } from './sportsHallWorld';
import type { World } from './stage';
import { TrackWorld } from './trackWorld';

/** Kulisse zu einer Strecke. Strecken ohne eigene Welt stehen im Freien auf der Wiese. */
const worlds: Record<string, (circuit: Circuit, help: HelpLevel) => World> = {
  hall: (circuit, help) => new HallWorld(circuit, help),
  carpetOffroad: (circuit, help) => new CarpetOffroadWorld(circuit, help),
  clay: (circuit, help) => new ClayWorld(circuit, help),
  arena: (circuit, help) => new SportsHallWorld(circuit, help),
  hangar: (circuit, help) => new HangarWorld(circuit, help),
};

export const raceWorld = (circuit: Circuit, help: HelpLevel): World => (worlds[circuit.track.id] ?? ((c, h) => new TrackWorld(c, h)))(circuit, help);
