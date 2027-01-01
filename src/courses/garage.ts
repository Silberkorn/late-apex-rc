import { CARS, type CarId } from '../sim/carSpec';
import { TRACKS, type TrackId } from './tracks';

/** Ort zum Fahren ohne Übung: der Parkplatz oder eine Strecke */
export type FreePlace = 'lot' | TrackId;

/** Das Auto der Übungen; im Rennen wäre es zu langsam. */
const LEARNER: CarId = 'trainer';

/** Autos zum Fahren ohne Übung: auf dem Parkplatz alle, sonst die der Strecke; auf ebenen Strecken auch das Übungsauto. */
export function freeCars(place: FreePlace): readonly CarId[] {
  if (place === 'lot') return Object.keys(CARS) as CarId[];
  const { cars, terrain } = TRACKS[place];
  return terrain ? cars : [LEARNER, ...cars];
}

/** Das erste gewünschte Auto, das hier fährt, sonst das zahmste */
export function pickCar(cars: readonly CarId[], ...wishes: (CarId | undefined)[]): CarId {
  return wishes.find((id) => id && cars.includes(id)) ?? cars[0]!;
}
