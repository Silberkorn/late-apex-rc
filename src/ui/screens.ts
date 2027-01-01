import type { Path } from '../core/path';
import type { FreePlace } from '../courses/garage';
import { lapKey } from '../courses/tracks';
import { MAX_NAME, MAX_PROFILES, type HelpLevel, type Profile, type SaveData, type Setup, type Sounds } from '../core/storage';
import { EXTRA_LESSONS, LESSONS, LOOP_IDS } from '../courses/parking';
import type { CarId } from '../sim/carSpec';
import { LANGUAGE_IDS, LANGUAGES, language, t, type Language } from '../i18n';
import type { CalibrationStep, CalibrationWizard } from '../input/calibration';
import type { UpdateState } from '../core/update';
import { applySteering, stepEpa, type Epa } from '../input/epa';
import { applyExpo, stepExpo } from '../input/expo';
import type { ParkingResult } from '../session/parkingSession';
import { BRAKE_TRIES, type BrakeSession } from '../session/brakeSession';
import { recommend, summarize, type Circuit, type RaceSession } from '../session/raceSession';
import icon from '../assets/icon.png';
import { h, number } from './dom';
import { brakeArrow, expoGraph, globe, lessonArrow, stars, trackMap } from './graphics';
import { carName, carPicture, placeHint, placeName } from './pickers';
import { adjust } from './radioNav';
import { cornerName, lapTime, parkingAdvice, tipText } from './texts';

const LEVELS: HelpLevel[] = ['full', 'some', 'none'];

const button = (label: string, onClick: () => void, extra: Record<string, unknown> = {}) =>
  h('button', { type: 'button', 'data-nav': true, onClick, ...extra }, label);

const arrow = () => h('i', { class: 'chevron', 'aria-hidden': 'true' });

/** Startnummer wie im Rennen: Die erkennt auch, wer noch langsam liest. */
const startNumber = (p: Profile) => h('b', { class: 'start-number', 'aria-hidden': 'true' }, p.id);

/** Kopf jeder Seite. Wer fährt, steht überall da, damit keine Bestzeit beim Falschen landet. */
const pageHeader = (title: string, back: () => void, driver?: Profile) =>
  h(
    'header',
    {},
    button(t.common.back, back, { 'data-back': true, 'data-key': 'back' }),
    h('h1', {}, title),
    driver ? h('p', { class: 'who' }, startNumber(driver), profileName(driver)) : null,
  );

/** Auswahl aus wenigen Knöpfen; der Hinweis zur gewählten Möglichkeit steht darunter. */
function choice<T extends string>(key: string, legend: string, options: { id: T; name: string; hint?: string }[], selected: T, pick: (id: T) => void) {
  const hint = options.find((o) => o.id === selected)?.hint;
  return h(
    'div',
    { class: 'line choice', role: 'group', 'aria-label': legend },
    h('h2', {}, legend),
    h('div', { class: 'segments' }, ...options.map((o) => button(o.name, () => pick(o.id), { 'data-key': `${key}/${o.id}`, 'aria-pressed': String(o.id === selected) }))),
    hint ? h('p', {}, hint) : null,
  );
}

/** Zeile, die zeigt, was gewählt ist, und zur Auswahlseite führt. */
const selection = (key: string, legend: string, name: string, hint: string, open: () => void, picture: Node | null = null) =>
  h(
    'button',
    { type: 'button', class: 'line selection', 'data-nav': true, 'data-key': key, onClick: open },
    h('span', { class: 'legend-text' }, legend),
    h('span', { class: 'value' }, h('strong', {}, name), h('span', { class: 'hint' }, hint)),
    picture,
    arrow(),
  );

const levelOptions = (texts: Record<HelpLevel, { name: string; hint: string }>) => LEVELS.map((id) => ({ id, ...texts[id] }));

export interface HomeActions {
  driver(): void;
  parking(): void;
  race(): void;
  calibrate(): void;
  expo(): void;
  sound(): void;
  controls(): void;
  language(): void;
  update(): void;
}

/** Der Knopf sagt selbst, wie die Suche ausging; bei einer neuen Version führt er zum Download. */
export function labelUpdate(el: HTMLElement, update: UpdateState, current: string): void {
  const texts = t.home.update;
  el.textContent = update.state === 'found' ? texts.found(update.version) : update.state === 'current' ? texts.current(current) : texts[update.state];
  el.classList.toggle('found', update.state === 'found');
}

export const profileName = (p: Profile): string => p.name || t.profiles.unnamed(p.id);

/** Liste links, rechts bleibt die Strecke frei. `race`: gewählte Strecke und Bestzeit */
export function homeScreen(driver: Profile, stars: number, race: string, a: HomeActions, update: UpdateState): HTMLElement {
  const updateButton = button('', a.update, { class: 'update', 'data-key': 'update', 'aria-live': 'polite' });
  labelUpdate(updateButton, update, __APP_VERSION__);
  const main = (key: string, name: string, hint: string, state: string, open: () => void) =>
    h('button', { type: 'button', class: 'main-item', 'data-nav': true, 'data-key': key, onClick: open }, h('strong', {}, name), h('span', { class: 'hint' }, hint), h('span', { class: 'state' }, state));
  return h(
    'main',
    { class: 'home' },
    h('button', { type: 'button', class: 'driver', 'data-nav': true, 'data-key': 'driver', 'aria-label': `${t.profiles.title} ${profileName(driver)}`, onClick: a.driver }, startNumber(driver), profileName(driver), arrow()),
    updateButton,
    h(
      'div',
      { class: 'panel' },
      h('h1', { class: 'brand' }, h('img', { src: icon, alt: '' }), h('span', {}, 'LateApex', h('i', {}, 'RC'))),
      main('parking', t.home.parking, t.home.parkingHint, t.profiles.stars(stars), a.parking),
      main('race', t.home.race, t.home.raceHint, race, a.race),
      h(
        'div',
        { class: 'side-items' },
        button(t.sound.title, a.sound, { 'data-key': 'sound' }),
        button(t.expo.title, a.expo, { 'data-key': 'expo' }),
        // Die Weltkugel findet man auch in einer fremden Sprache wieder.
        h('button', { type: 'button', 'data-nav': true, 'data-key': 'language', onClick: a.language }, globe(), t.common.language),
        button(t.radio.setUp, a.calibrate, { 'data-key': 'calibrate' }),
        button(t.controls.title, a.controls, { 'data-key': 'controls' }),
      ),
    ),
    h('footer', {}, h('p', { class: 'radio-status', 'data-radio-status': true, 'aria-live': 'polite' })),
  );
}

type ControlId = keyof typeof t.controls.rows;

/** Tasten je Aktion; muss zu `App.onKey` und `input/keyboard.ts` passen. `SPACE` heißt in jeder Sprache anders. */
const SPACE = 'space';
const DRIVING: [ControlId, string[][]][] = [
  ['steer', [['←', '→'], ['A', 'D']]], ['throttle', [['↑'], ['W']]], ['brake', [['↓'], ['S']]], ['pause', [['Esc']]],
  ['marshal', [[SPACE]]], ['restart', [['R']]], ['camera', [['C']]], ['sound', [['M']]],
];
const MENUS: [ControlId, string[][]][] = [['select', [['←', '→']]], ['confirm', [['Enter']]], ['back', [['Esc']]]];

/** Alles auf einer Seite ohne Rollen, denn mit dem Sender kann man nicht rollen. */
export function controlsScreen(back: () => void): HTMLElement {
  const c = t.controls;
  const key = (name: string) => h('kbd', {}, name === SPACE ? c.space : name);
  const keys = (ways: string[][]) => ways.flatMap((way, i) => [...(i ? [` ${c.or} `] : []), ...way.map(key)]);
  const group = (title: string, rows: [ControlId, string[][]][]) =>
    h(
      'tbody',
      {},
      h('tr', { class: 'group' }, h('th', { scope: 'colgroup' }, title), h('th', { scope: 'col' }, c.radio), h('th', { scope: 'col' }, c.keyboard)),
      ...rows.map(([id, ways]) => h('tr', {}, h('th', { scope: 'row' }, c.rows[id][0]), h('td', {}, c.rows[id][1]), h('td', {}, ...keys(ways)))),
    );
  return h('main', { class: 'page controls' }, pageHeader(c.title, back), h('table', {}, group(c.driving, DRIVING), group(c.menus, MENUS)));
}

/** Jede Sprache steht in ihrer eigenen Schreibweise da. */
export const languageScreen = (pick: (id: Language) => void, back: () => void): HTMLElement =>
  h(
    'main',
    { class: 'page' },
    pageHeader(t.common.language, back),
    h(
      'ol',
      { class: 'rows' },
      ...LANGUAGE_IDS.map((id) =>
        h('li', {}, h('button', { type: 'button', class: 'line', 'data-nav': true, 'data-key': `language/${id}`, lang: id, 'aria-pressed': String(id === language), onClick: () => pick(id) }, h('strong', {}, LANGUAGES[id].name))),
      ),
    ),
  );

export interface ProfileActions {
  pick(id: string): void;
  add(): void;
  rename(): void;
  back(): void;
}

export function profilesScreen(profiles: Profile[], current: string, starsOf: (id: string) => number, a: ProfileActions): HTMLElement {
  return h(
    'main',
    { class: 'page profiles' },
    pageHeader(t.profiles.title, a.back),
    h(
      'ol',
      { class: 'rows' },
      ...profiles.map((p) =>
        h(
          'li',
          {},
          h(
            'button',
            { type: 'button', class: 'line', 'data-nav': true, 'data-key': `profile/${p.id}`, 'aria-pressed': String(p.id === current), onClick: () => a.pick(p.id) },
            startNumber(p),
            h('strong', {}, profileName(p)),
            h('span', { class: 'hint' }, t.profiles.stars(starsOf(p.id))),
          ),
        ),
      ),
    ),
    h('div', { class: 'actions' }, profiles.length < MAX_PROFILES ? button(t.profiles.add, a.add, { 'data-key': 'add' }) : null, button(t.profiles.rename, a.rename, { 'data-key': 'rename' })),
    h('p', { class: 'note' }, t.profiles.hint),
  );
}

/** Name des gewählten Fahrers. Er wird beim Tippen gespeichert; ohne Tastatur bleibt „Fahrer 2“ stehen. */
export function profileScreen(profile: Profile, a: { name(name: string): void; remove: (() => void) | null; done(): void }): HTMLElement {
  const input = h('input', { type: 'text', value: profile.name, placeholder: t.profiles.unnamed(profile.id), maxlength: MAX_NAME, autocomplete: 'off', spellcheck: 'false', 'data-nav': true, 'data-key': 'name' });
  input.addEventListener('input', () => a.name(input.value));
  return h(
    'main',
    { class: 'page profile' },
    pageHeader(t.profiles.rename, a.done),
    h('label', {}, h('span', {}, t.profiles.name), input),
    h('div', { class: 'actions' }, button(t.common.done, a.done, { class: 'primary' }), a.remove && button(t.profiles.remove, a.remove, {})),
  );
}

export function removeProfileScreen(profile: Profile, remove: () => void, keep: () => void): HTMLElement {
  return h(
    'main',
    { class: 'page profile' },
    pageHeader(t.profiles.removeTitle(profileName(profile)), keep),
    h('p', {}, t.profiles.removeHint),
    h('div', { class: 'actions' }, button(t.profiles.removeNo, keep, { class: 'primary' }), button(t.profiles.removeYes, remove, {})),
  );
}

export interface ParkingActions {
  setup(): void;
  start(id: string): void;
  /** Seite mit den Orten, den Autos */
  places(): void;
  cars(): void;
  free(): void;
  help(level: HelpLevel): void;
  back(): void;
}

export function parkingScreen(driver: Profile, data: SaveData, paths: Map<string, Path>, free: { place: FreePlace; car: CarId }, a: ParkingActions): HTMLElement {
  const help = data.settings.parkingHelp;
  return h(
    'main',
    { class: 'page parking' },
    pageHeader(t.home.parking, a.back, driver),
    h(
      'div',
      { class: 'split' },
      h(
        'section',
        { 'aria-label': t.parking.exercises },
        h(
          'ol',
          { class: 'lessons' },
          ...[...LESSONS.map((l) => l.id), ...EXTRA_LESSONS].map((id) =>
            h(
              'li',
              {},
              h(
                'button',
                { type: 'button', 'data-nav': true, 'data-key': id, onClick: () => a.start(id) },
                id === 'bremsen' ? brakeArrow() : lessonArrow(paths.get(id)!),
                h('strong', {}, t.parking.lessons[id]!),
                (LOOP_IDS as readonly string[]).includes(id) ? h('span', { class: 'endless' }, t.parking.endless) : stars(data.stars[`${id}/${help}`] ?? 0),
              ),
            ),
          ),
        ),
      ),
      h(
        'section',
        {},
        choice('help', t.common.help, levelOptions(t.parking.help), help, a.help),
        h('h2', { class: 'section-title' }, t.parking.free),
        h(
          'div',
          { class: 'lines' },
          selection('place', t.common.track, placeName(free.place), placeHint(free.place), a.places),
          selection('car', t.common.car, carName(free.car), t.race.cars[free.car].hint, a.cars, carPicture(free.car)),
        ),
        h('div', { class: 'actions' }, button(t.parking.freeGo, a.free, { class: 'big', 'data-key': 'free' }), button(t.expo.title, a.setup, { 'data-key': 'setup' })),
      ),
    ),
  );
}

export interface RaceSetupActions {
  /** Expo und EPA für das gewählte Auto */
  setup(): void;
  start(corner?: number): void;
  help(level: HelpLevel): void;
  /** Seite mit den Autos, den Strecken */
  cars(): void;
  tracks(): void;
  back(): void;
}

export function raceScreen(driver: Profile, data: SaveData, circuit: Circuit, car: CarId, a: RaceSetupActions): HTMLElement {
  const { raceHelp, raceTrack } = data.settings;
  const best = data.bestLaps[lapKey(raceTrack, car)];
  const map = trackMap(circuit);
  const highlight = (i: number | null) =>
    map.querySelectorAll('.map-corner').forEach((g) => g.classList.toggle('active', g.getAttribute('data-corner') === String(i)));
  return h(
    'main',
    { class: 'page race-setup' },
    pageHeader(t.home.race, a.back, driver),
    h(
      'div',
      { class: 'split' },
      h(
        'section',
        {},
        h(
          'div',
          { class: 'lines' },
          selection('track', t.common.track, placeName(raceTrack), placeHint(raceTrack), a.tracks),
          selection('car', t.common.car, carName(car), t.race.cars[car].hint, a.cars, carPicture(car)),
          choice('help', t.common.help, levelOptions(t.race.help), raceHelp, a.help),
        ),
        h(
          'div',
          { class: 'actions' },
          button(t.race.fiveLaps, () => a.start(), { class: 'primary big' }),
          h('p', { class: 'figure' }, best ? t.race.best : t.race.ideal, h('b', {}, lapTime(best ?? circuit.profile.lapTime))),
        ),
        h('div', { class: 'actions' }, button(t.expo.title, a.setup, { 'data-key': 'setup' })),
      ),
      h(
        'section',
        // Viele Kurven brauchen viele Zeilen, dann wird der Plan kleiner.
        { class: 'race-corners', style: `--rows:${Math.ceil(circuit.corners.length / 2)}` },
        h('div', { class: 'sheet' }, map),
        h('h2', {}, t.race.drillTitle),
        h(
          'ol',
          {},
          ...circuit.corners.map((c, i) =>
            h(
              'li',
              {},
              h(
                'button',
                {
                  type: 'button', 'data-nav': true, 'data-key': `corner/${i}`, onClick: () => a.start(i),
                  onFocus: () => highlight(i), onBlur: () => highlight(null), onMouseenter: () => highlight(i), onMouseleave: () => highlight(null),
                },
                h('b', {}, String(i + 1)),
                cornerName(c.id),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

const STEPS = ['neutral', 'left', 'right', 'full', 'brake'] as const satisfies CalibrationStep[];

export interface CalibrationView {
  root: HTMLElement;
  update(pad: string | null, wizard: CalibrationWizard, axes: readonly number[]): void;
}

export function calibrationScreen(back: () => void): CalibrationView {
  const title = h('h1', {}, t.radio.setUp);
  const text = h('p', { class: 'instruction', 'aria-live': 'polite' });
  const bar = h('div', { class: 'hold' }, h('i'));
  const silent = h('p', { class: 'silent', role: 'status' }, t.radio.noThrottle);
  const steps = h('ol', { class: 'steps' }, ...STEPS.map((s) => h('li', {}, t.radio.steps[s])));
  const axesView = h('div', { class: 'axes', 'aria-hidden': 'true' });
  const connect = h(
    'div',
    { class: 'connect' },
    ...t.radio.connectSteps.map((step) => h('p', {}, step)),
  );
  const root = h('main', { class: 'page calibrate' }, h('header', {}, button(t.common.back, back, { 'data-back': true }), title), connect, steps, text, silent, bar, axesView);
  return {
    root,
    update(pad, wizard, axes) {
      connect.hidden = pad !== null;
      steps.hidden = bar.hidden = axesView.hidden = pad === null;
      title.textContent = pad ? t.radio.setUpPad(pad) : t.radio.connect;
      silent.hidden = pad === null || !wizard.throttleSilent;
      const message = pad ? t.radio[wizard.step] : '';
      if (text.textContent !== message) text.textContent = message;
      (bar.firstElementChild as HTMLElement).style.transform = `scaleX(${wizard.progress})`;
      const current = (STEPS as readonly CalibrationStep[]).indexOf(wizard.step);
      [...steps.children].forEach((li, i) => {
        li.className = wizard.step === 'done' || i < current ? 'done' : i === current ? 'current' : '';
      });
      while (axesView.children.length < axes.length) axesView.append(h('i'));
      axes.forEach((v, i) => ((axesView.children[i] as HTMLElement).style.transform = `translateX(${v * 50}%)`));
    },
  };
}

/** Wofür die Werte gelten: ein Auto oder alle ohne eigene Werte */
export interface SetupScope {
  car: CarId | null;
  own: boolean;
}

export interface ExpoActions {
  change(setup: Setup): void;
  /** Seite mit den Autos */
  scope(): void;
  /** Auto wieder wie alle anderen */
  reset(): void;
  back(): void;
}

const percent = (share: number): string => `${number(share * 100, 0)}\u00a0%`;

/** Eine Zeile je Wert, wie am Sender: Gas öffnet sie, das Lenkrad ändert den Wert. Mit der Maus gehen die Tasten − und +. */
export function expoScreen(pad: string, scope: SetupScope, initial: Setup, a: ExpoActions): { root: HTMLElement; update(wheel: number): void } {
  let { expo } = initial;
  let epa: Epa = { ...initial.epa };
  const { car } = scope;
  const applies = selection('scope', t.expo.scope, car ? carName(car) : t.expo.allCars, car ? (scope.own ? t.expo.own : t.expo.shared) : t.expo.allCarsHint, a.scope, car && carPicture(car));
  const reset = button(t.expo.reset, a.reset, { 'data-key': 'reset' });
  reset.hidden = !scope.own;
  const graph = expoGraph();
  const about = h('p', { class: 'about', 'aria-live': 'polite' });
  type Key = 'expo' | keyof Epa;
  const value = (key: Key) => (key === 'expo' ? expo : epa[key]);
  const explain = (key: Key) => {
    about.textContent =
      key === 'expo' ? `${t.expo.lead} ${expo === 0 ? t.expo.off : t.expo.effect(number(applyExpo(0.5, expo) * 100, 0))}` : key === 'left' || key === 'right' ? t.expo.epaLead : t.expo.epaPedals;
  };
  const row = (key: Key, label: string) => {
    const output = h('span', { class: 'percent' });
    const bar = h('i');
    const line = h('div', {
      class: 'line value-row', role: 'spinbutton', tabindex: 0, 'data-nav': true, 'data-edit': true, 'data-key': key, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100,
      onFocus: () => explain(key), onBlur: () => line.removeAttribute('data-editing'),
    });
    const show = () => {
      const text = percent(value(key));
      output.textContent = text;
      bar.style.width = `${value(key) * 100}%`;
      line.setAttribute('aria-valuenow', String(Math.round(value(key) * 100)));
      line.setAttribute('aria-valuetext', text);
    };
    line.addEventListener('adjust', (e) => {
      const direction = (e as CustomEvent<1 | -1>).detail;
      if (key === 'expo') expo = stepExpo(expo, direction);
      else epa = { ...epa, [key]: stepEpa(epa[key], direction) };
      a.change({ expo, epa });
      show();
      explain(key);
      graph.draw(expo, epa);
      // Mit der ersten Änderung bekommt das Auto eigene Werte.
      if (!car) return;
      applies.querySelector('.hint')!.textContent = t.expo.own;
      reset.hidden = false;
    });
    const mouse = (sign: string, direction: 1 | -1, name: string) =>
      h('button', { type: 'button', class: 'step', tabindex: -1, 'aria-label': `${label}: ${name}`, onClick: () => (line.focus(), adjust(line, direction)) }, sign);
    line.append(h('strong', {}, label), h('span', { class: 'track' }, bar), mouse('−', -1, t.expo.less), output, mouse('+', 1, t.expo.more));
    show();
    return line;
  };
  graph.draw(expo, epa);
  explain('expo');
  return {
    root: h(
      'main',
      { class: 'page expo' },
      pageHeader(t.expo.title, a.back),
      h(
        'div',
        { class: 'split' },
        h(
          'section',
          {},
          h('div', { class: 'lines' }, applies, row('expo', t.expo.expo), row('left', t.expo.epaLeft), row('right', t.expo.epaRight), row('gas', t.expo.epaGas), row('brake', t.expo.epaBrake)),
          h('p', { class: 'note' }, t.expo.edit),
          h('div', { class: 'actions' }, button(t.common.done, a.back, { class: 'primary' }), reset),
        ),
        h('section', {}, h('div', { class: 'sheet' }, graph.root), about, h('p', { class: 'note' }, t.expo.note(pad))),
      ),
    ),
    update: (wheel) => graph.point(wheel, applySteering(wheel, expo, epa)),
  };
}

export interface SoundActions {
  toggleAll(): void;
  toggle(id: keyof Sounds): void;
  back(): void;
}

export function soundScreen(muted: boolean, sounds: Sounds, a: SoundActions): HTMLElement {
  const row = (key: 'all' | keyof Sounds, on: boolean, toggle: () => void, dimmed = false) =>
    h(
      'button',
      { type: 'button', class: dimmed ? 'line switch dimmed' : 'line switch', 'data-nav': true, 'data-key': `sound/${key}`, 'aria-pressed': String(on), onClick: toggle },
      h('span', { class: 'value' }, h('strong', {}, t.sound[key]), h('span', { class: 'hint' }, t.sound.hints[key])),
      h('span', { class: 'switch-state', 'aria-hidden': 'true' }, on ? t.sound.on : t.sound.off),
    );
  return h(
    'main',
    { class: 'page sound' },
    pageHeader(t.sound.title, a.back),
    h('section', { class: 'lines switches' }, row('all', !muted, a.toggleAll), ...(['voice', 'signals', 'car'] as const).map((id) => row(id, sounds[id], () => a.toggle(id), muted))),
    h('div', { class: 'actions' }, button(t.common.done, a.back, { class: 'primary' })),
  );
}

export interface ParkingResultActions {
  again(): void;
  next: (() => void) | null;
  lessHelp: (() => void) | null;
  back(): void;
}

export function brakeResultScreen(session: BrakeSession, a: Omit<ParkingResultActions, 'next'>): HTMLElement {
  const good = session.stars === 3;
  return h(
    'main',
    { class: 'result on-dark' },
    stars(session.stars, 'stars big'),
    h('h1', {}, t.spoken.brakeLane[session.advice]),
    h('p', { class: 'note' }, t.parking.brakeHits(session.inBox, BRAKE_TRIES)),
    h(
      'div',
      { class: 'actions' },
      button(t.common.again, a.again, { class: good && a.lessHelp ? '' : 'primary' }),
      good && a.lessHelp && button(t.parking.lessHelp, a.lessHelp, { class: 'primary' }),
      button(t.parking.choose, a.back, { 'data-back': true }),
    ),
  );
}

export function parkingResultScreen(result: ParkingResult, a: ParkingResultActions): HTMLElement {
  const good = result.stars === 3;
  const buttons = [
    button(t.common.again, a.again, { class: good ? '' : 'primary' }),
    a.next && button(t.parking.next, a.next, { class: good && !a.lessHelp ? 'primary' : '' }),
    good && a.lessHelp && button(t.parking.lessHelp, a.lessHelp, { class: 'primary' }),
    button(t.parking.choose, a.back, { 'data-back': true }),
  ];
  return h(
    'main',
    { class: 'result on-dark' },
    stars(result.stars, 'stars big'),
    h('h1', {}, parkingAdvice(result)),
    result.scores.some((s) => s.overshootDeg > 13) &&
      h('p', { class: 'legend' }, h('i', { class: 'orange' }), t.parking.traceLegend),
    h('div', { class: 'actions' }, ...buttons),
  );
}

export interface RaceResultActions {
  again(): void;
  drill(corner: number): void;
  back(): void;
}

export function raceResultScreen(driver: Profile, session: RaceSession, isRecord: boolean, a: RaceResultActions): HTMLElement {
  const { circuit, laps, results, options } = session;
  const { columns } = t.race;
  const summary = summarize(results);
  const worst = recommend(summary);
  const drill = options.corner !== undefined ? circuit.corners[options.corner]! : null;
  const page = (...content: (Node | null)[]) =>
    h('main', { class: 'page race-result' }, pageHeader(drill ? t.race.drill(cornerName(drill.id)) : t.race.tracks[circuit.track.id]!, a.back, driver), ...content);
  if (results.length === 0) return page(h('p', { class: 'instruction' }, t.race.empty), h('div', { class: 'actions' }, button(t.race.driveAgain, a.again, { class: 'primary big' })));

  const indexOf = (id: string) => circuit.corners.findIndex((c) => c.id === id);
  const valid = laps.filter((l) => l.valid).map((l) => l.seconds);
  const best = valid.length ? Math.min(...valid) : null;
  // Beim Üben zählt auch ein Hinweis ohne Zeitverlust, es geht ja nur um diese Kurve.
  const advice = worst ?? (drill ? summary[0]! : null);
  const rows = drill
    ? results.map((r, i) => ({ no: i + 1, name: null, tip: tipText(r), speed: r.minSpeed, ideal: r.corner.idealMinimum, loss: r.loss, strong: false }))
    : summary.map((s) => ({
        no: indexOf(s.corner.id) + 1, name: cornerName(s.corner.id), tip: tipText({ tip: s.tip, brakeDelta: s.meanBrakeDelta ?? undefined, apexMiss: s.meanApexMiss }),
        speed: s.minSpeed, ideal: s.corner.idealMinimum, loss: s.meanLoss, strong: s === worst,
      }));
  const most = Math.max(0.15, ...rows.map((r) => r.loss));
  return page(
    h(
      'div',
      { class: 'split' },
      h(
        'section',
        {},
        !drill && h('div', { class: 'best' }, h('h2', {}, best === null ? t.race.noCleanLap : t.race.bestLap), best !== null && h('p', { class: 'huge' }, number(best, 2), h('small', {}, ' s')), isRecord && h('p', { class: 'record' }, t.race.record)),
        laps.length > 0 &&
          h('ol', { class: 'laps' }, ...laps.map((l, i) => h('li', { class: l.valid ? (l.seconds === best ? 'fastest' : '') : 'invalid', title: l.valid ? undefined : t.race.offTrackLap(lapTime(l.seconds)) }, h('span', {}, String(i + 1)), number(l.seconds, 2)))),
        laps.some((l) => !l.valid) && h('p', { class: 'note' }, t.race.crossedOut),
        h('div', { class: 'sheet' }, trackMap(circuit, worst ? indexOf(worst.corner.id) : options.corner)),
      ),
      h(
        'section',
        {},
        h('div', { class: 'advice' }, h('h2', {}, !advice || advice.tip === 'clean' && !worst ? t.race.keepGoing : drill ? cornerName(drill.id) : t.race.nextUp(cornerName(advice.corner.id))), h('p', {}, t.race.advice[advice?.tip ?? 'clean'])),
        h(
          'div',
          { class: 'actions' },
          worst && !drill && button(t.race.drill(cornerName(worst.corner.id)), () => a.drill(indexOf(worst.corner.id)), { class: 'primary' }),
          button(t.race.driveAgain, a.again, { class: drill || !worst ? 'primary' : '' }),
        ),
        h(
          'table',
          {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col', colspan: drill ? 1 : 2 }, drill ? columns.attempt : columns.corner), ...[columns.loss, '', columns.speed, drill ? columns.result : columns.mostly].map((title) => h('th', { scope: 'col' }, title)))),
          h('tbody', {}, ...rows.map((r) => resultRow(r, most))),
        ),
        h('p', { class: 'note' }, t.race.legend),
      ),
    ),
  );
}

interface ResultRow { no: number; name: string | null; tip: string; speed: number; ideal: number; loss: number; strong: boolean }

/** Balken ab einer Nulllinie: Die Länge sagt mehr als eine Farbe und geht auch mit Rot-Grün-Schwäche. */
function resultRow(r: ResultRow, most: number): HTMLElement {
  const share = Math.max(-0.2, r.loss / most) * 80;
  const shown = Math.round(r.loss * 100) / 100;
  return h(
    'tr',
    { class: r.strong ? 'strong' : undefined },
    h('td', { class: 'no' }, String(r.no)),
    r.name && h('th', { scope: 'row' }, r.name),
    h('td', { class: 'bar' }, h('i', { style: `left:${20 + Math.min(0, share)}%;width:${Math.abs(share)}%` })),
    h('td', { class: 'num' }, `${shown > 0 ? '+' : shown < 0 ? '−' : ''}${number(Math.abs(shown), 2)} s`),
    h('td', { class: 'num' }, `${number(r.speed * 3.6, 0)} (${number(r.ideal * 3.6, 0)})`),
    h('td', { class: 'tip' }, r.tip),
  );
}

export interface PauseActions {
  resume(): void;
  restart: (() => void) | null;
  demo: (() => void) | null;
  camera(): void;
  exit(): void;
}

/** Liegt über der angehaltenen Fahrt. */
/** Knopf, der auch zeigt, mit welcher Taste es schneller geht */
const shortcut = (label: string, key: string, onClick: () => void) =>
  h('button', { type: 'button', 'data-nav': true, onClick }, label, h('kbd', { title: t.hud.key(key) }, key));

export const pauseScreen = (a: PauseActions): HTMLElement =>
  h(
    'main',
    { class: 'pause on-dark' },
    h('h1', {}, t.hud.pause),
    button(t.hud.resume, a.resume, { class: 'primary', 'data-back': true }),
    a.restart && shortcut(t.hud.restart, 'R', a.restart),
    a.demo && button(t.hud.demo, a.demo),
    shortcut(t.hud.camera, 'C', a.camera),
    button(t.hud.exit, a.exit),
  );
