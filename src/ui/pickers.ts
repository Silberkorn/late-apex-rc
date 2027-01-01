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

interface Entry<T extends string> {
  id: T;
  name: string;
  hint: string;
  /** Zum Beispiel die Bestzeit: Beschriftung und Wert */
  figure?: { label: string; value: string };
  note?: string;
  offroad: boolean;
  /** Wird zweimal gebraucht: klein in der Liste, groß in der Vorschau */
  picture: () => Node | null;
}

export interface PickActions<T extends string> {
  pick(id: T): void;
  back(): void;
}

/** Liste nach Onroad und Offroad, daneben groß, was gerade angewählt ist. Wählen führt sofort zurück. */
function pickScreen<T extends string>(title: string, entries: Entry<T>[], selected: T, a: PickActions<T>, lead: Entry<T> | null = null): HTMLElement {
  const groups = [
    { name: '', entries: lead ? [lead] : [] },
    { name: t.pick.onroad, entries: entries.filter((c) => !c.offroad) },
    { name: t.pick.offroad, entries: entries.filter((c) => c.offroad) },
  ].filter((g) => g.entries.length);
  const preview = h('aside', { class: 'sheet preview' });
  const show = (e: Entry<T>) => {
    const picture = e.picture();
    preview.replaceChildren(
      ...(picture ? [picture] : []),
      h('h2', {}, e.name),
      h('p', {}, e.hint),
      ...(e.figure ? [h('p', { class: 'figure' }, e.figure.label, h('b', {}, e.figure.value))] : []),
    );
  };
  show([...(lead ? [lead] : []), ...entries].find((e) => e.id === selected) ?? entries[0]!);
  return h(
    'main',
    { class: 'page pick' },
    h('header', {}, h('button', { type: 'button', 'data-nav': true, 'data-back': true, onClick: a.back }, t.common.back), h('h1', {}, title)),
    h(
      'div',
      { class: 'split' },
      h(
        'div',
        { class: 'list' },
        ...groups.map((g) =>
          h(
            'section',
            { 'aria-label': g.name || undefined },
            g.name ? h('h2', {}, g.name) : null,
            h(
              'ol',
              { class: 'rows' },
              ...g.entries.map((e) =>
                h(
                  'li',
                  {},
                  h(
                    'button',
                    {
                      type: 'button', class: 'line', 'data-nav': true, 'data-key': e.id, 'aria-pressed': String(e.id === selected),
                      onClick: () => a.pick(e.id), onFocus: () => show(e), onMouseenter: () => show(e),
                    },
                    h('span', { class: 'thumb' }, e.picture()),
                    h('span', { class: 'value' }, h('strong', {}, e.name), h('span', { class: 'hint' }, e.note ?? e.hint)),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      preview,
    ),
  );
}

const isOffroad = (id: CarId) => !['touring', 'gt', 'prototype'].includes(CARS[id].body);
const bestFigure = (seconds: number | undefined) => (seconds === undefined ? undefined : { label: t.pick.bestLabel, value: lapTime(seconds) });

/** `best`: Bestzeit mit einem Auto */
export const carPicker = (ids: readonly CarId[], selected: CarId, a: PickActions<CarId>, best: (id: CarId) => number | undefined = () => undefined): HTMLElement =>
  pickScreen(t.pick.car, ids.map((id) => ({ id, ...t.race.cars[id], figure: bestFigure(best(id)), offroad: isOffroad(id), picture: () => carPicture(id) })), selected, a);

/** Für welches Auto Expo und EPA gelten; `null` = alle ohne eigene Werte */
export function setupPicker(ids: readonly CarId[], selected: CarId | null, hasOwn: (id: CarId) => boolean, a: PickActions<CarId | 'all'>): HTMLElement {
  const all: Entry<CarId | 'all'> = { id: 'all', name: t.expo.allCars, hint: t.expo.allCarsHint, offroad: false, picture: () => null };
  const entries = ids.map((id): Entry<CarId | 'all'> => ({ id, ...t.race.cars[id], note: hasOwn(id) ? t.expo.own : t.expo.shared, offroad: isOffroad(id), picture: () => carPicture(id) }));
  return pickScreen(t.expo.pickCar, entries, selected ?? 'all', a, all);
}

type Best = (id: TrackId) => number | undefined;
const trackEntry = (id: TrackId, best?: number): Entry<TrackId> => ({ id, name: placeName(id), hint: placeHint(id), figure: bestFigure(best), offroad: !!TRACKS[id].terrain, picture: () => trackSketch(TRACKS[id]) });

/** `best`: Bestzeit mit dem Auto, das dort gewählt ist */
export const trackPicker = (selected: TrackId, a: PickActions<TrackId>, best: Best): HTMLElement => pickScreen(t.pick.track, TRACK_IDS.map((id) => trackEntry(id, best(id))), selected, a);

export function placePicker(selected: FreePlace, a: PickActions<FreePlace>): HTMLElement {
  const lot: Entry<FreePlace> = { id: 'lot', name: placeName('lot'), hint: placeHint('lot'), offroad: false, picture: () => h('span', { class: 'lot-sign', 'aria-hidden': 'true' }, 'P') };
  return pickScreen(t.pick.place, [lot, ...TRACK_IDS.map((id) => trackEntry(id))], selected, a);
}
