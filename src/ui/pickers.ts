import type { FreePlace } from '../courses/garage';
import { TRACK_IDS, TRACKS, type TrackId } from '../courses/tracks';
import { t } from '../i18n';
import { showPortrait } from '../render/portrait';
import { CARS, type CarId } from '../sim/carSpec';
import { h } from './dom';
import { trackSketch } from './graphics';
import { lapTime } from './texts';

export const carName = (id: CarId): string => t.race.cars[id].name;
export const placeName = (place: FreePlace): string => (place === 'lot' ? t.parking.freeLot : t.race.tracks[place]!);
export const placeHint = (place: FreePlace): string => (place === 'lot' ? t.parking.freeLotHint : t.race.trackHints[place]!);

export function carPicture(id: CarId): HTMLImageElement {
  const img = h('img', { alt: '', class: 'car-picture' });
  showPortrait(img, id);
  return img;
}

interface Card<T extends string> {
  id: T;
  name: string;
  hint: string;
  /** Zum Beispiel die Bestzeit */
  note?: string;
  offroad: boolean;
  picture: Node;
}

export interface PickActions<T extends string> {
  pick(id: T): void;
  back(): void;
}

/** Seite mit Bildkarten, nach Onroad und Offroad geordnet. Wählen führt sofort zurück. */
function pickScreen<T extends string>(kind: 'track' | 'car', title: string, cards: Card<T>[], selected: T, a: PickActions<T>): HTMLElement {
  const groups = [
    { name: t.pick.onroad, cards: cards.filter((c) => !c.offroad) },
    { name: t.pick.offroad, cards: cards.filter((c) => c.offroad) },
  ].filter((g) => g.cards.length);
  return h(
    'main',
    { class: `asphalt pick ${kind}s` },
    h('header', {}, h('button', { type: 'button', class: 'quiet', 'data-nav': true, 'data-back': true, onClick: a.back }, t.common.back), h('h1', {}, title)),
    ...groups.map((g) =>
      h(
        'section',
        { 'aria-label': g.name },
        groups.length > 1 ? h('h2', {}, g.name) : null,
        h(
          'ol',
          { class: 'cards' },
          ...g.cards.map((c) =>
            h(
              'li',
              {},
              h(
                'button',
                { type: 'button', class: 'card', 'data-nav': true, 'data-key': c.id, 'aria-pressed': String(c.id === selected), onClick: () => a.pick(c.id) },
                c.picture,
                h('strong', {}, c.name),
                h('span', {}, c.hint),
                c.note ? h('span', { class: 'card-note' }, c.note) : null,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

const isOffroad = (id: CarId) => !['touring', 'gt', 'prototype'].includes(CARS[id].body);

/** `best`: Bestzeit mit einem Auto, steht dann auf seiner Karte */
export const carPicker = (ids: readonly CarId[], selected: CarId, a: PickActions<CarId>, best: (id: CarId) => number | undefined = () => undefined): HTMLElement =>
  pickScreen('car', t.pick.car, ids.map((id) => {
    const seconds = best(id);
    return { id, ...t.race.cars[id], note: seconds === undefined ? undefined : t.pick.best(lapTime(seconds)), offroad: isOffroad(id), picture: carPicture(id) };
  }), selected, a);

const trackCard = (id: TrackId): Card<TrackId> => ({ id, name: placeName(id), hint: placeHint(id), offroad: !!TRACKS[id].terrain, picture: trackSketch(TRACKS[id]) });

export const trackPicker = (selected: TrackId, a: PickActions<TrackId>): HTMLElement => pickScreen('track', t.pick.track, TRACK_IDS.map(trackCard), selected, a);

export function placePicker(selected: FreePlace, a: PickActions<FreePlace>): HTMLElement {
  const lot: Card<FreePlace> = { id: 'lot', name: placeName('lot'), hint: placeHint('lot'), offroad: false, picture: h('span', { class: 'lot-sign', 'aria-hidden': 'true' }, 'P') };
  return pickScreen('track', t.pick.place, [lot, ...TRACK_IDS.map(trackCard)], selected, a);
}
