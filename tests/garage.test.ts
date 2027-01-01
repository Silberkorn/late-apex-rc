import { describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';
import { freeCars, pickCar } from '../src/courses/garage';
import { TRACK_IDS, TRACKS } from '../src/courses/tracks';
import { LANGUAGE_IDS, setLanguage, t } from '../src/i18n';
import { buildCircuit } from '../src/session/raceSession';
import { FreeDrive } from '../src/session/freeDrive';
import { CARS, type CarId } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const PLACES = ['lot', ...TRACK_IDS] as const;

describe('Autowahl', () => {
  it('bietet jedes Auto irgendwo an und hat in jeder Sprache Namen für Autos und Strecken', () => {
    expect(new Set(freeCars('lot'))).toEqual(new Set(Object.keys(CARS)));
    for (const language of LANGUAGE_IDS) {
      setLanguage(language);
      for (const id of Object.keys(CARS) as CarId[]) expect(t.race.cars[id].name && t.race.cars[id].hint, `${language} ${id}`).toBeTruthy();
      for (const id of TRACK_IDS) expect(t.race.tracks[id] && t.race.trackHints[id], `${language} ${id}`).toBeTruthy();
    }
    setLanguage('de');
  });

  it('nimmt das zuletzt gewählte Auto nur, wenn es auf der Strecke fährt', () => {
    expect(pickCar(TRACKS.hall.cars, undefined, 'club')).toBe('club');
    expect(pickCar(TRACKS.clay.cars, undefined, 'club')).toBe('buggyClassic');
    expect(pickCar(TRACKS.clay.cars, 'buggy4wd', 'club')).toBe('buggy4wd');
  });

  it('behält Auto und Bestzeiten aus Version 0.1.2', () => {
    const saved = JSON.stringify({ version: 1, bestLaps: { 'hall/club': 11.2 }, settings: { raceCar: 'club', raceTrack: 'hall' } });
    const { data } = new Store({ getItem: () => saved, setItem: () => {} });
    const { raceTrack, raceCar, raceCars } = data.settings;
    const car = pickCar(TRACKS[raceTrack].cars, raceCars[raceTrack], raceCar);
    expect(car).toBe('club');
    expect(data.bestLaps[`${raceTrack}/${car}`]).toBe(11.2);
  });

  it.each(PLACES.filter((p) => p !== 'lot'))('jedes angebotene Auto fährt beim freien Fahren los: %s', (place) => {
    for (const id of freeCars(place)) {
      const drive = new FreeDrive(buildCircuit(TRACKS[place], CARS[id]), CARS[id]);
      const { x, y } = drive.car;
      for (let s = 0; s < 1; s += FRAME) drive.update(FRAME, { steer: 0, throttle: 0.6 });
      expect(Math.hypot(drive.car.x - x, drive.car.y - y), id).toBeGreaterThan(0.5);
      expect(drive.onTrack, id).toBe(true);
    }
  });
});
