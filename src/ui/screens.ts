import type { Path } from '../core/path';
import type { FreePlace } from '../courses/garage';
import type { HelpLevel, SaveData, Sounds } from '../core/storage';
import { LESSONS } from '../courses/parking';
import type { CarId } from '../sim/carSpec';
import { LANGUAGE_IDS, LANGUAGES, language, t, type Language } from '../i18n';
import type { CalibrationStep, CalibrationWizard } from '../input/calibration';
import { applySteering, stepEpa, type Epa } from '../input/epa';
import { applyExpo, stepExpo } from '../input/expo';
import type { ParkingResult } from '../session/parkingSession';
import { summarize, type Circuit, type RaceSession } from '../session/raceSession';
import icon from '../assets/icon.png';
import { h, number } from './dom';
import { expoGraph, lessonArrow, stars, trackMap } from './graphics';
import { carName, carPicture, placeHint, placeName } from './pickers';
import { cornerName, lapTime, parkingAdvice, tipText } from './texts';

const LEVELS: HelpLevel[] = ['full', 'some', 'none'];

const button = (label: string, onClick: () => void, extra: Record<string, unknown> = {}) =>
  h('button', { type: 'button', 'data-nav': true, onClick, ...extra }, label);

/** Auswahl aus wenigen Knöpfen; der Hinweis zur gewählten Möglichkeit steht darunter. */
function choice<T extends string>(key: string, legend: string, options: { id: T; name: string; hint?: string }[], selected: T, pick: (id: T) => void) {
  const hint = options.find((o) => o.id === selected)?.hint;
  return h(
    'div',
    { class: 'choice', role: 'group', 'aria-label': legend },
    h('h2', {}, legend),
    ...options.map((o) => button(o.name, () => pick(o.id), { 'data-key': `${key}/${o.id}`, 'aria-pressed': String(o.id === selected) })),
    hint ? h('p', {}, hint) : null,
  );
}

/** Zeigt, was gewählt ist, und führt zur Auswahlseite. */
const selection = (key: string, legend: string, name: string, hint: string, open: () => void, picture: Node | null = null) =>
  h(
    'div',
    { class: 'selection', role: 'group', 'aria-label': legend },
    h('h2', {}, legend),
    h('button', { type: 'button', 'data-nav': true, 'data-key': key, onClick: open }, picture, h('span', {}, h('strong', {}, name), h('span', {}, hint))),
  );

const levelOptions = (texts: Record<HelpLevel, { name: string; hint: string }>) => LEVELS.map((id) => ({ id, ...texts[id] }));

export interface HomeActions {
  parking(): void;
  race(): void;
  calibrate(): void;
  expo(): void;
  sound(): void;
  language(id: Language): void;
}

/** Hinweis auf eine neue Version; steht auf der Startseite im Platzhalter `data-update`. */
export const updateNotice = (version: string, current: string, download: () => void): HTMLElement =>
  h('div', { class: 'radio-bar update', role: 'status', 'data-update': true }, h('p', {}, t.home.update(version, current)), button(t.home.download, download, { class: 'quiet', 'data-key': 'download' }));

export function homeScreen(a: HomeActions): HTMLElement {
  return h(
    'main',
    { class: 'home' },
    h('h1', { class: 'brand' }, h('img', { src: icon, alt: '' }), h('span', {}, 'LateApex', h('i', {}, 'RC'))),
    h(
      'div',
      { class: 'signs' },
      h(
        'button',
        { type: 'button', class: 'sign parking', 'data-nav': true, onClick: a.parking },
        h('span', { class: 'sign-letter', 'aria-hidden': 'true' }, 'P'),
        h('span', { class: 'sign-text' }, h('strong', {}, t.home.parking), h('span', {}, t.home.parkingHint)),
      ),
      h(
        'button',
        { type: 'button', class: 'sign race', 'data-nav': true, onClick: a.race },
        h('span', { class: 'bars', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        h('span', { class: 'sign-text' }, h('strong', {}, t.home.race), h('span', {}, t.home.raceHint)),
      ),
    ),
    h(
      'footer',
      {},
      h('div', { 'data-update': true, hidden: true }),
      h(
        'div',
        { class: 'radio-bar' },
        h('p', { 'data-radio-status': true, 'aria-live': 'polite' }),
        h('div', { class: 'radio-actions' }, button(t.sound.title, a.sound, { class: 'quiet' }), button(t.expo.title, a.expo, { class: 'quiet' }), button(t.radio.setUp, a.calibrate, { class: 'quiet' })),
      ),
    ),
    // Jede Sprache steht in ihrer eigenen Schreibweise da, damit man sie auch in einer fremden wiederfindet.
    h(
      'div',
      { class: 'languages', role: 'group', 'aria-label': t.common.language },
      ...LANGUAGE_IDS.map((id) =>
        h('button', { type: 'button', 'data-nav': true, 'data-key': `language/${id}`, lang: id, 'aria-pressed': String(id === language), onClick: () => a.language(id) }, LANGUAGES[id].name),
      ),
    ),
  );
}

export interface ParkingActions {
  start(id: string): void;
  /** Seite mit den Orten, den Autos */
  places(): void;
  cars(): void;
  free(): void;
  help(level: HelpLevel): void;
  back(): void;
}

export function parkingScreen(data: SaveData, paths: Map<string, Path>, free: { place: FreePlace; car: CarId }, a: ParkingActions): HTMLElement {
  const help = data.settings.parkingHelp;
  return h(
    'main',
    { class: 'asphalt' },
    h('header', {}, button(t.common.back, a.back, { class: 'quiet', 'data-back': true }), h('h1', {}, t.home.parking)),
    h(
      'ol',
      { class: 'bays' },
      ...LESSONS.map((l, i) =>
        h(
          'li',
          {},
          h(
            'button',
            { type: 'button', 'data-nav': true, 'data-key': l.id, onClick: () => a.start(l.id) },
            h('span', { class: 'bay-number', 'aria-hidden': 'true' }, String(i + 1)),
            lessonArrow(paths.get(l.id)!),
            h('strong', {}, t.parking.lessons[l.id]!),
            stars(data.stars[`${l.id}/${help}`] ?? 0),
          ),
        ),
      ),
    ),
    h('div', { class: 'below-bays' }, choice('help', t.common.help, levelOptions(t.parking.help), help, a.help),
      h(
        'div',
        { class: 'free', role: 'group', 'aria-label': t.parking.free },
        h('h2', {}, t.parking.free),
        selection('place', t.common.track, placeName(free.place), placeHint(free.place), a.places),
        selection('car', t.common.car, carName(free.car), t.race.cars[free.car].hint, a.cars, carPicture(free.car)),
        button(t.parking.freeGo, a.free, { class: 'painted', 'data-key': 'free' }),
      ),
    ),
  );
}

export interface RaceSetupActions {
  start(corner?: number): void;
  help(level: HelpLevel): void;
  /** Seite mit den Autos, den Strecken */
  cars(): void;
  tracks(): void;
  back(): void;
}

export function raceScreen(data: SaveData, circuit: Circuit, car: CarId, a: RaceSetupActions): HTMLElement {
  const { raceHelp, raceTrack } = data.settings;
  const best = data.bestLaps[`${raceTrack}/${car}`];
  const map = trackMap(circuit);
  const highlight = (i: number | null) =>
    map.querySelectorAll('.map-corner').forEach((g) => g.classList.toggle('active', g.getAttribute('data-corner') === String(i)));
  return h(
    'main',
    { class: 'asphalt race-setup' },
    h('header', {}, button(t.common.back, a.back, { class: 'quiet', 'data-back': true }), h('h1', {}, t.race.tracks[circuit.track.id]!)),
    h(
      'div',
      { class: 'race-grid' },
      h(
        'section',
        { class: 'race-options' },
        selection('track', t.common.track, placeName(raceTrack), placeHint(raceTrack), a.tracks),
        selection('car', t.common.car, carName(car), t.race.cars[car].hint, a.cars, carPicture(car)),
        choice('help', t.common.help, levelOptions(t.race.help), raceHelp, a.help),
        button(t.race.fiveLaps, () => a.start(), { class: 'primary' }),
        h('p', { class: 'note' }, best ? t.race.best(lapTime(best)) : t.race.ideal(lapTime(circuit.profile.lapTime))),
      ),
      h(
        'section',
        // Viele Kurven brauchen viele Zeilen, dann wird der Plan kleiner.
        { class: 'race-corners', style: `--rows:${Math.ceil(circuit.corners.length / 3)}` },
        map,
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
  const root = h('main', { class: 'asphalt calibrate' }, h('header', {}, button(t.common.back, back, { class: 'quiet', 'data-back': true }), title), connect, steps, text, silent, bar, axesView);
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

export interface ExpoActions {
  expo(value: number): void;
  epa(value: Epa): void;
  back(): void;
}

const percent = (share: number): string => `${number(share * 100, 0)}\u00a0%`;

export function expoScreen(pad: string, initialExpo: number, initialEpa: Epa, a: ExpoActions): { root: HTMLElement; update(wheel: number): void } {
  let expo = initialExpo;
  let epa: Epa = { ...initialEpa };
  const graph = expoGraph();
  const effect = h('p', { class: 'note' });
  const output = () => h('output', { class: 'expo-value', 'aria-live': 'polite' });
  const values = { expo: output(), left: output(), right: output(), gas: output(), brake: output() };
  const show = () => {
    values.expo.textContent = percent(expo);
    for (const end of ['left', 'right', 'gas', 'brake'] as const) values[end].textContent = percent(epa[end]);
    effect.textContent = expo === 0 ? t.expo.off : t.expo.effect(number(applyExpo(0.5, expo) * 100, 0));
    graph.draw(expo, epa);
  };
  const stepper = (key: keyof typeof values, label: string, change: (direction: 1 | -1) => void) => {
    const step = (direction: 1 | -1) => () => {
      change(direction);
      show();
    };
    return h(
      'div',
      { class: 'expo-stepper', role: 'group', 'aria-label': label },
      h('strong', {}, label),
      button(t.expo.less, step(-1), { class: 'painted', 'data-key': `${key}/weniger` }),
      values[key],
      button(t.expo.more, step(1), { class: 'painted', 'data-key': `${key}/mehr` }),
    );
  };
  const changeEpa = (end: keyof Epa) => (direction: 1 | -1) => {
    epa = { ...epa, [end]: stepEpa(epa[end], direction) };
    a.epa(epa);
  };
  show();
  return {
    root: h(
      'main',
      { class: 'asphalt expo' },
      h('header', {}, button(t.common.back, a.back, { class: 'quiet', 'data-back': true }), h('h1', {}, t.expo.title)),
      h(
        'div',
        { class: 'expo-grid' },
        h(
          'section',
          {},
          h('p', { class: 'expo-lead' }, t.expo.lead),
          stepper('expo', t.expo.expo, (direction) => a.expo((expo = stepExpo(expo, direction)))),
          effect,
          h('p', { class: 'expo-lead' }, t.expo.epaLead),
          stepper('left', t.expo.epaLeft, changeEpa('left')),
          stepper('right', t.expo.epaRight, changeEpa('right')),
          stepper('gas', t.expo.epaGas, changeEpa('gas')),
          stepper('brake', t.expo.epaBrake, changeEpa('brake')),
          h('p', { class: 'note' }, t.expo.epaPedals),
          h('p', { class: 'note' }, t.expo.note(pad)),
          h('div', { class: 'actions' }, button(t.common.done, a.back, { class: 'primary' })),
        ),
        graph.root,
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
      { type: 'button', class: dimmed ? 'switch dimmed' : 'switch', 'data-nav': true, 'data-key': `sound/${key}`, 'aria-pressed': String(on), onClick: toggle },
      h('strong', {}, t.sound[key]),
      h('span', {}, t.sound.hints[key]),
      h('span', { class: 'switch-state', 'aria-hidden': 'true' }, on ? t.sound.on : t.sound.off),
    );
  return h(
    'main',
    { class: 'asphalt sound' },
    h('header', {}, button(t.common.back, a.back, { class: 'quiet', 'data-back': true }), h('h1', {}, t.sound.title)),
    h('section', { class: 'switches' }, row('all', !muted, a.toggleAll), ...(['voice', 'signals', 'car'] as const).map((id) => row(id, sounds[id], () => a.toggle(id), muted))),
    h('div', { class: 'actions' }, button(t.common.done, a.back, { class: 'primary' })),
  );
}

export interface ParkingResultActions {
  again(): void;
  next: (() => void) | null;
  lessHelp: (() => void) | null;
  back(): void;
}

export function parkingResultScreen(result: ParkingResult, a: ParkingResultActions): HTMLElement {
  const good = result.stars === 3;
  const buttons = [
    button(t.common.again, a.again, { class: good ? 'painted' : 'primary' }),
    a.next && button(t.parking.next, a.next, { class: good && !a.lessHelp ? 'primary' : 'painted' }),
    good && a.lessHelp && button(t.parking.lessHelp, a.lessHelp, { class: 'primary' }),
    button(t.parking.choose, a.back, { class: 'quiet', 'data-back': true }),
  ];
  return h(
    'main',
    { class: 'result' },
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

export function raceResultScreen(session: RaceSession, isRecord: boolean, a: RaceResultActions): HTMLElement {
  const { circuit, laps, results, options } = session;
  const { columns } = t.race;
  const summary = summarize(results);
  const worst = summary.find((s) => s.tip !== 'clean') ?? summary[0];
  const indexOf = (id: string) => circuit.corners.findIndex((c) => c.id === id);
  const color = (loss: number) => (loss < 0.12 ? '#35c46a' : loss < 0.35 ? '#f6c21c' : '#e5352b');
  const map = trackMap(circuit, (i) => {
    const s = summary.find((x) => x.corner === circuit.corners[i]);
    return s && color(s.meanLoss);
  });
  const valid = laps.filter((l) => l.valid).map((l) => l.seconds);
  const drill = options.corner !== undefined ? circuit.corners[options.corner]! : null;
  const heading = drill ? cornerName(drill.id) : valid.length ? t.race.bestLap(lapTime(Math.min(...valid))) : t.race.noCleanLap;

  return h(
    'main',
    { class: 'asphalt race-result' },
    h('header', {}, button(t.common.back, a.back, { class: 'quiet', 'data-back': true }), h('h1', {}, heading)),
    results.length === 0
      ? h('p', { class: 'instruction' }, t.race.empty)
      : h(
          'div',
          { class: 'race-grid' },
          h(
            'section',
            {},
            worst &&
              h(
                'div',
                { class: 'focus' },
                h('h2', {}, worst.tip === 'clean' ? t.race.keepGoing : t.race.nextUp(cornerName(worst.corner.id))),
                h('p', {}, t.race.advice[worst.tip]),
              ),
            isRecord && h('p', { class: 'note' }, t.race.record),
            map,
            laps.length > 0 && h('ol', { class: 'laps' }, ...laps.map((l) => h('li', { class: l.valid ? '' : 'invalid' }, l.valid ? lapTime(l.seconds) : t.race.offTrackLap(lapTime(l.seconds))))),
          ),
          h(
            'section',
            {},
            h(
              'table',
              {},
              h('thead', {}, h('tr', {}, ...[...(drill ? [columns.attempt, columns.result] : [columns.corner, columns.mostly]), columns.speed, columns.loss].map((title) => h('th', { scope: 'col' }, title)))),
              h(
                'tbody',
                {},
                ...(drill
                  ? results.map((r, i) => row(String(i + 1), tipText(r), r.minSpeed, r.corner.idealMinimum, r.loss, color(r.loss)))
                  : summary.map((s) =>
                      row(
                        `${indexOf(s.corner.id) + 1} ${cornerName(s.corner.id)}`,
                        tipText({ tip: s.tip, brakeDelta: s.meanBrakeDelta ?? undefined, apexMiss: s.meanApexMiss }),
                        s.minSpeed, s.corner.idealMinimum, s.meanLoss, color(s.meanLoss),
                      ),
                    )),
              ),
            ),
            h('p', { class: 'note' }, t.race.legend),
            h(
              'div',
              { class: 'actions' },
              worst && !drill && worst.tip !== 'clean' && button(t.race.drill(cornerName(worst.corner.id)), () => a.drill(indexOf(worst.corner.id)), { class: 'primary' }),
              button(t.race.driveAgain, a.again, { class: drill || worst?.tip === 'clean' ? 'primary' : 'painted' }),
            ),
          ),
        ),
  );
}

function row(name: string, tip: string, speed: number, ideal: number, loss: number, color: string): HTMLElement {
  return h(
    'tr',
    {},
    h('th', { scope: 'row' }, name),
    h('td', {}, tip),
    h('td', { class: 'num' }, `${number(speed * 3.6, 0)} (${number(ideal * 3.6, 0)})`),
    h('td', { class: 'num' }, h('i', { class: 'dot', style: `background:${color}` }), `${loss >= 0 ? '+' : '−'}${number(Math.abs(loss), 2)} s`),
  );
}
