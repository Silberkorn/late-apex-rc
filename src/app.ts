import { CoachAudio } from './coach/audio';
import { clamp } from './core/math';
import type { Path } from './core/path';
import { Store, type HelpLevel } from './core/storage';
import { checkForUpdate, downloadPage } from './core/update';
import { freeCars, pickCar, type FreePlace } from './courses/garage';
import { TRACKS, type TrackId } from './courses/tracks';
import { buildLesson, LESSONS } from './courses/parking';
import { CalibrationWizard } from './input/calibration';
import { GamepadInput, padName } from './input/gamepad';
import { FULL_EPA, undoSteering } from './input/epa';
import { preferredLanguage, setLanguage, t, type Language } from './i18n';
import { KeyboardInput } from './input/keyboard';
import { ParkingWorld } from './render/parkingWorld';
import { Stage } from './render/stage';
import { raceWorld } from './render/raceWorld';
import { makeCone, updateCones } from './session/cones';
import { ParkingSession, type ParkingEvent } from './session/parkingSession';
import { FreeDrive } from './session/freeDrive';
import { Upright } from './session/marshal';
import { buildCircuit, LAPS_PER_STINT, RaceSession, TRIES_PER_DRILL, type Circuit, type RaceEvent } from './session/raceSession';
import { holdSpeed, idealSteer, raceDriver } from './sim/autopilot';
import { Car, lever, type DriverInput } from './sim/car';
import { CARS, type CarId } from './sim/carSpec';
import { Hud } from './ui/hud';
import { RadioNav } from './ui/radioNav';
import * as pickers from './ui/pickers';
import * as screens from './ui/screens';
import { cornerName, lapTime, tipText } from './ui/texts';

/** Platz am Rand des Parkplatzes, leicht erhöht wie auf einer Bordsteinkante oder Kiste. */
const PARKING_STAND = { x: 0, y: -3.2, height: 2.3 };
const PARKING_VIEW = 6.4;
const TRACK_VIEW = 6.8;
/** Sichtbare Höhe in m; zwischen Banden ist alles enger, deshalb näher heran */
const HALL_VIEW = 5.2;
const viewOf = (circuit: Circuit): number => (circuit.barriers || circuit.land ? HALL_VIEW : TRACK_VIEW);
const MAX_FRAME = 0.05;
const DEMO_SPEED = 1.7;

/** Was gerade läuft: ein Menü mit Vorführfahrt oder eine Fahrt des Nutzers. */
interface Activity {
  update(dt: number, input: DriverInput): void;
  restart?(): void;
  /** Der Streckenposten stellt das Auto zurück auf die Strecke. */
  marshal?(): void;
  exit?(): void;
}

export class App {
  private readonly store = new Store(localStorage);
  private readonly audio: CoachAudio;
  private readonly keyboard = new KeyboardInput(window);
  private readonly gamepad = new GamepadInput(
    (id) => this.store.data.calibrations[id],
    (id) => this.store.data.expo[id] ?? 0,
    (id) => ({ ...FULL_EPA, ...this.store.data.epa[id] }),
  );
  private readonly nav = new RadioNav();
  private readonly stage: Stage;
  private activity: Activity = { update: () => {} };
  private screen: HTMLElement | null = null;
  private readonly lessonPaths = new Map<string, Path>(LESSONS.map((l) => [l.id, buildLesson(l).path]));
  private readonly circuits = new Map<string, Circuit>();
  private newVersion: string | null = null;

  constructor(canvas: HTMLCanvasElement, private readonly overlay: HTMLElement) {
    this.useLanguage(this.store.data.settings.language ?? preferredLanguage(navigator.languages));
    this.audio = new CoachAudio();
    this.stage = new Stage(canvas);
    this.audio.setMuted(this.store.data.settings.muted);
    this.audio.setSounds(this.store.data.settings.sounds);
    // Desktop: Ton sofort, auch wenn nur der Sender benutzt wird. Browser: erst nach der ersten Eingabe.
    this.audio.unlock();
    for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => this.audio.unlock());
    window.addEventListener('keydown', (e) => this.onKey(e));
    this.home();
    void checkForUpdate(__APP_VERSION__).then((version) => {
      this.newVersion = version;
      this.showUpdate();
    });
    let last = performance.now();
    const frame = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, MAX_FRAME);
      last = now;
      this.tick(dt);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private tick(dt: number): void {
    const input = this.readInput(dt);
    const button = this.gamepad.pressed();
    if (!this.screen && button) this.activity.marshal?.();
    if (this.screen) this.nav.update(this.screen, { steer: input.wheel, throttle: lever(input) });
    this.activity.update(dt, input);
    this.stage.render(dt);
  }

  private readInput(dt: number): Required<DriverInput> {
    const keys = this.keyboard.read(dt);
    const radio = this.gamepad.read();
    // Mit eingerichteter Fernsteuerung bleiben die Pfeiltasten in Menüs den Knöpfen überlassen.
    const useKeys = !this.screen;
    return {
      steer: clamp(radio.steer + (useKeys ? keys.steer : 0), -1, 1),
      wheel: clamp(radio.wheel + (useKeys ? keys.steer : 0), -1, 1),
      throttle: clamp(radio.throttle + (useKeys ? keys.throttle : 0), -1, 1),
      trigger: clamp(radio.trigger + (useKeys ? keys.throttle : 0), -1, 1),
    };
  }

  /** Anzeige und Sollmarke zeigen das Lenkrad in der Hand, auch wenn Expo und EPA den Einschlag verändern. */
  private showWheel(hud: Hud, dt: number, input: DriverInput, guide: number): void {
    const { expo, epa } = this.gamepad;
    hud.update(dt, input.wheel ?? undoSteering(input.steer, expo, epa), lever(input), undoSteering(guide, expo, epa));
  }

  private onKey(e: KeyboardEvent): void {
    if (e.code === 'KeyM') {
      this.toggleMuted();
      if (this.screen?.matches('.sound')) this.soundMenu((document.activeElement as HTMLElement | null)?.dataset.key);
    }
    if (this.screen) {
      if (e.code === 'Escape') this.screen.querySelector<HTMLElement>('[data-back]')?.click();
      if (/^Arrow/.test(e.code)) this.moveFocus(/Right|Down/.test(e.code) ? 1 : -1, e);
      return;
    }
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.code === 'Escape') this.activity.exit?.();
    if (e.code === 'KeyR') this.activity.restart?.();
    // Gedrückt halten soll das Auto nicht festhalten.
    if (e.code === 'Space' && !e.repeat) this.activity.marshal?.();
    if (e.code === 'KeyC') this.toggleCamera();
  }

  private moveFocus(step: number, e: KeyboardEvent): void {
    const items = [...this.screen!.querySelectorAll<HTMLElement>('[data-nav]')];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[i < 0 ? 0 : (i + step + items.length) % items.length]!.focus();
  }

  private toggleMuted(): void {
    this.store.update((d) => void (d.settings.muted = !d.settings.muted));
    this.audio.setMuted(this.store.data.settings.muted);
  }

  private toggleCamera(): void {
    this.store.update((d) => void (d.settings.camera = d.settings.camera === 'stand' ? 'chase' : 'stand'));
    this.useSavedCamera();
  }

  private useSavedCamera(): void {
    this.stage.pilot.mode = this.store.data.settings.camera;
    this.stage.pilot.snap();
  }

  /** Zeigt ein Menü. `focusKey` hält die Auswahl beim Neuzeichnen fest. */
  private show(screen: HTMLElement, focusKey?: string): void {
    this.screen = screen;
    this.overlay.replaceChildren(screen);
    this.nav.reset();
    this.audio.stopEngine();
    const chosen = focusKey ? screen.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`) : null;
    const target =
      chosen ||
      screen.querySelector<HTMLElement>('.primary') ||
      screen.querySelector<HTMLElement>('[data-nav]:not([data-back])');
    target?.focus({ preventScroll: true });
    // In langen Listen kann die Auswahl sonst außerhalb des Fensters liegen.
    chosen?.scrollIntoView({ block: 'nearest' });
  }

  private showHud(hud: Hud): void {
    this.screen = null;
    (document.activeElement as HTMLElement | null)?.blur();
    this.overlay.replaceChildren(hud.root);
  }

  /** Das für diese Strecke gewählte Auto, sonst das zuletzt gefahrene, wenn es hier fährt, sonst das zahmste */
  private raceCarId(track = this.store.data.settings.raceTrack): CarId {
    const { raceCar, raceCars } = this.store.data.settings;
    return pickCar(TRACKS[track].cars, raceCars[track], raceCar);
  }

  private freeCarId(): CarId {
    const { freePlace, freeCars: chosen } = this.store.data.settings;
    return pickCar(freeCars(freePlace), chosen[freePlace]);
  }

  private circuit(track = this.store.data.settings.raceTrack, car: CarId = this.raceCarId(track)): Circuit {
    const { gas, brake } = this.gamepad.epa;
    const key = [track, car, gas, brake].join('/');
    let c = this.circuits.get(key);
    if (!c) this.circuits.set(key, (c = buildCircuit(TRACKS[track], CARS[car], { gas, brake })));
    return c;
  }

  // ---------- Menüs ----------

  private home(focusKey?: string): void {
    this.demoRace();
    const actions = { parking: () => this.parkingMenu(), race: () => this.raceMenu(), calibrate: () => this.calibrate(() => this.home()), expo: () => this.expoMenu(), sound: () => this.soundMenu(), language: (id: Language) => this.chooseLanguage(id) };
    this.show(screens.homeScreen(actions), focusKey);
    this.showUpdate();
  }

  /** Füllt den Platzhalter der Startseite; in allen anderen Ansichten stört der Hinweis nur. */
  private showUpdate(): void {
    const version = this.newVersion;
    if (version) this.screen?.querySelector('[data-update]')?.replaceWith(screens.updateNotice(version, __APP_VERSION__, () => window.open(downloadPage(version))));
  }

  private chooseLanguage(id: Language): void {
    this.store.update((d) => void (d.settings.language = id));
    this.useLanguage(id);
    this.audio.languageChanged();
    this.home(`language/${id}`);
  }

  private useLanguage(id: Language): void {
    setLanguage(id);
    document.documentElement.lang = id;
  }

  /** Vorführfahrt im Hintergrund der Startseite, aus der Pilotensicht. */
  private demoRace(): void {
    const circuit = this.circuit();
    const drive = new FreeDrive(circuit, CARS[this.raceCarId()]);
    const { car } = drive;
    let s = 0;
    this.stage.show(raceWorld(circuit, 'none'), car, circuit.track.stand, viewOf(circuit) * 1.2);
    this.stage.pilot.mode = 'stand';
    this.activity = {
      update: (dt) => {
        drive.update(dt, raceDriver(car, circuit.line, circuit.profile, s, 0.85));
        s = circuit.line.project(car, s).s;
        if (drive.marshal()) s = circuit.line.project(car).s;
        this.updateRadioStatus();
      },
    };
  }

  private updateRadioStatus(): void {
    const el = this.screen?.querySelector('[data-radio-status]');
    if (!el) return;
    const pad = this.gamepad.active;
    const text = !pad
      ? t.home.noRadio
      : this.gamepad.ready
        ? t.home.ready(padName(pad.id))
        : t.home.notSetUp(padName(pad.id));
    if (el.textContent !== text) el.textContent = text;
  }

  private parkingMenu(focusKey?: string): void {
    const first = LESSONS.find((l) => (this.store.data.stars[`${l.id}/${this.store.data.settings.parkingHelp}`] ?? 0) < 3) ?? LESSONS[0]!;
    this.activity = { update: () => {} };
    this.show(
      screens.parkingScreen(this.store.data, this.lessonPaths, { place: this.store.data.settings.freePlace, car: this.freeCarId() }, {
        start: (id) => this.withRadio(() => this.drivePark(id)),
        free: () => this.withRadio(() => this.driveFree()),
        places: () => this.pickPlace(),
        cars: () => this.pickFreeCar(),
        help: (level) => {
          this.store.update((d) => void (d.settings.parkingHelp = level));
          this.parkingMenu(`help/${level}`);
        },
        back: () => this.home(),
      }),
      focusKey ?? first.id,
    );
  }

  private raceMenu(focusKey?: string): void {
    this.activity = { update: () => {} };
    this.show(
      screens.raceScreen(this.store.data, this.circuit(), this.raceCarId(), {
        start: (corner) => this.withRadio(() => this.driveRace(corner)),
        help: (level) => {
          this.store.update((d) => void (d.settings.raceHelp = level));
          this.raceMenu(`help/${level}`);
        },
        tracks: () => this.pickTrack(),
        cars: () => this.pickRaceCar(),
        back: () => this.home(),
      }),
      focusKey,
    );
  }

  private pickPlace(): void {
    const { freePlace } = this.store.data.settings;
    const back = () => this.parkingMenu('place');
    const pick = (place: FreePlace) => {
      this.store.update((d) => void (d.settings.freePlace = place));
      back();
    };
    this.show(pickers.placePicker(freePlace, { pick, back }), freePlace);
  }

  private pickFreeCar(): void {
    const { freePlace } = this.store.data.settings;
    const back = () => this.parkingMenu('car');
    const pick = (id: CarId) => {
      this.store.update((d) => void (d.settings.freeCars = { ...d.settings.freeCars, [freePlace]: id }));
      back();
    };
    this.show(pickers.carPicker(freeCars(freePlace), this.freeCarId(), { pick, back }), this.freeCarId());
  }

  private pickTrack(): void {
    const { raceTrack } = this.store.data.settings;
    const back = () => this.raceMenu('track');
    const pick = (id: TrackId) => {
      this.store.update((d) => void (d.settings.raceTrack = id));
      back();
    };
    this.show(pickers.trackPicker(raceTrack, { pick, back }), raceTrack);
  }

  private pickRaceCar(): void {
    const { raceTrack } = this.store.data.settings;
    const back = () => this.raceMenu('car');
    const pick = (id: CarId) => {
      this.store.update((d) => void Object.assign(d.settings, { raceCar: id, raceCars: { ...d.settings.raceCars, [raceTrack]: id } }));
      back();
    };
    const best = (id: CarId) => this.store.data.bestLaps[`${raceTrack}/${id}`];
    this.show(pickers.carPicker(TRACKS[raceTrack].cars, this.raceCarId(), { pick, back }, best), this.raceCarId());
  }

  /** Eine neue Fernsteuerung wird vor der ersten Fahrt eingerichtet. */
  private withRadio(go: () => void): void {
    if (this.gamepad.needsCalibration) this.calibrate(go);
    else go();
  }

  private calibrate(then: () => void): void {
    let wizard = new CalibrationWizard();
    let padId: string | null = null;
    let doneFor = 0;
    const view = screens.calibrationScreen(() => this.home());
    this.show(view.root);
    this.activity = {
      update: (dt) => {
        const pad = this.gamepad.active;
        if ((pad?.id ?? null) !== padId) {
          padId = pad?.id ?? null;
          wizard = new CalibrationWizard();
        }
        // Sonst würde Vollbremsung beim Einrichten als "Zurück" gelten.
        this.nav.reset();
        if (pad) wizard.feed(pad.axes, dt);
        view.update(pad ? padName(pad.id) : null, wizard, pad?.axes ?? []);
        if (wizard.step === 'done' && pad) {
          if (doneFor === 0) this.store.update((d) => void (d.calibrations[pad.id] = wizard.result!));
          doneFor += dt;
          if (doneFor > 1) then();
        }
      },
    };
  }

  /** Expo und EPA gehören zum Sender: Jede Fernsteuerung merkt sich ihre eigenen Werte. */
  private soundMenu(focusKey = 'sound/all'): void {
    const { muted, sounds } = this.store.data.settings;
    this.show(
      screens.soundScreen(muted, sounds, {
        toggleAll: () => {
          this.toggleMuted();
          this.soundMenu('sound/all');
        },
        toggle: (id) => {
          this.store.update((d) => void (d.settings.sounds = { ...sounds, [id]: !sounds[id] }));
          this.audio.setSounds(this.store.data.settings.sounds);
          this.soundMenu(`sound/${id}`);
        },
        back: () => this.home(),
      }),
      focusKey,
    );
  }

  private expoMenu(): void {
    const pad = this.gamepad.active;
    if (!pad || !this.gamepad.ready) return this.calibrate(() => this.expoMenu());
    const view = screens.expoScreen(padName(pad.id), this.gamepad.expo, this.gamepad.epa, {
      expo: (expo) => this.store.update((d) => void (d.expo[pad.id] = expo)),
      epa: (epa) => {
        this.store.update((d) => void (d.epa[pad.id] = epa));
        this.circuits.clear();
      },
      back: () => this.home(),
    });
    this.show(view.root, 'expo/mehr');
    this.activity = { update: (_, input) => view.update(input.wheel ?? input.steer) };
  }

  // ---------- Freies Fahren ----------

  /** `demo`: Der Autopilot macht die Übung vor; Ergebnisse werden dann nicht gespeichert. */
  private drivePark(id: string, demo = false): void {
    const index = LESSONS.findIndex((l) => l.id === id);
    const course = buildLesson(LESSONS[index]!);
    const { path } = course;
    const name = t.parking.lessons[id]!;
    const intro = t.spoken.intros[id]!;
    const help = this.store.data.settings.parkingHelp;
    const session = new ParkingSession(course, help);
    const world = new ParkingWorld(session.cones, course, help);
    const again = () => this.drivePark(id);
    const hud = new Hud({
      title: demo ? t.common.demo(name) : name, kind: 'parking', guide: help === 'full',
      onExit: () => this.parkingMenu(id), onRestart: again, onDemo: demo ? undefined : () => this.drivePark(id, true), onCamera: () => this.toggleCamera(),
    });
    this.stage.show(world, session.car, PARKING_STAND, PARKING_VIEW, path);
    this.useSavedCamera();
    this.showHud(hud);
    if (demo) hud.say(t.parking.demo, 5);
    else {
      this.audio.say(intro);
      hud.say(`${intro} ${t.parking.pullToStart}`, 60);
    }

    const handle = (e: ParkingEvent) => {
      switch (e.type) {
        case 'start':
          if (!demo) hud.say(t.common.go, 1);
          break;
        case 'turnIn':
          if (help !== 'full') break;
          this.audio.turnIn();
          this.audio.say(e.dir > 0 ? t.spoken.left : t.spoken.right, 1.2);
          hud.showDirection(e.dir > 0 ? 'left' : 'right', e.dir > 0 ? t.parking.steerLeft : t.parking.steerRight);
          break;
        case 'unwind':
          if (help === 'none') break;
          this.audio.unwindGlide();
          if (help === 'full') this.audio.say(t.spoken.unwind, 1.2);
          hud.showDirection('straight', t.parking.unwind);
          break;
        case 'score':
          if (!session.coach.done) hud.say(t.spoken.verdicts[e.score.verdict], 2);
          break;
        case 'cone':
          this.audio.cone();
          break;
        case 'finish': {
          if (demo) {
            again();
            break;
          }
          this.store.recordStars(id, help, e.result.stars);
          world.showTrace(session.trace);
          this.stage.pilot.mode = 'top';
          const next = LESSONS[index + 1];
          const less: HelpLevel | null = help === 'full' ? 'some' : help === 'some' ? 'none' : null;
          const screen = screens.parkingResultScreen(e.result, {
            again,
            next: next ? () => this.drivePark(next.id) : null,
            lessHelp: less && (() => {
              this.store.update((d) => void (d.settings.parkingHelp = less));
              again();
            }),
            back: () => this.parkingMenu(id),
          });
          this.show(screen);
          for (let i = 0; i < e.result.stars; i++) this.audio.star(i);
          this.audio.say(screen.querySelector('h1')!.textContent ?? '');
          break;
        }
      }
    };

    this.activity = {
      update: (dt, own) => {
        const { car, s, state } = session;
        const input = demo ? { steer: idealSteer(car, path, s), throttle: state === 'ready' ? 1 : holdSpeed(car, DEMO_SPEED) } : own;
        for (const e of session.update(dt, input)) handle(e);
        this.showWheel(hud, dt, input, session.guide);
        this.soundOf(session.car, session.state !== 'ready');
      },
      restart: again,
      exit: () => this.parkingMenu(id),
    };
  }

  private driveFree(): void {
    const { freePlace } = this.store.data.settings;
    if (freePlace === 'lot') this.driveFreeOnLot();
    else this.driveFreeOn(freePlace);
  }

  private driveFreeOnLot(): void {
    const car = new Car(CARS[this.freeCarId()]);
    car.reset(0, 1.5, Math.PI / 2);
    const upright = new Upright(car);
    const cones = [[-4, 4], [-4, 9], [4, 4], [4, 9], [0, 6.5], [-7.5, 6.5], [7.5, 6.5]].map(([x, y]) => makeCone({ x: x!, y: y! }));
    const exit = () => this.parkingMenu('free');
    const restart = () => this.driveFree();
    const hud = new Hud({ title: t.parking.free, kind: 'parking', guide: false, onExit: exit, onRestart: restart, onCamera: () => this.toggleCamera() });
    this.stage.show(new ParkingWorld(cones, null, 'none'), car, PARKING_STAND, PARKING_VIEW);
    this.useSavedCamera();
    this.showHud(hud);
    this.activity = {
      update: (dt, input) => {
        upright.update(dt);
        car.update(dt, input);
        if (updateCones(cones, car, dt)) this.audio.cone();
        const x = clamp(car.x, -11.8, 11.8);
        const y = clamp(car.y, -1.6, 16.6);
        if (x !== car.x || y !== car.y) Object.assign(car, { x, y, vx: car.vx * 0.5, vy: 0 });
        this.showWheel(hud, dt, input, 0);
        this.soundOf(car);
      },
      restart,
      exit,
    };
  }

  /** Rennstrecke ohne Runden, Hilfen und Bewertung; nur Banden und Gelände sind da. */
  private driveFreeOn(track: TrackId): void {
    const id = this.freeCarId();
    const circuit = this.circuit(track, id);
    const drive = new FreeDrive(circuit, CARS[id]);
    const { car } = drive;
    const exit = () => this.parkingMenu('free');
    const restart = () => this.driveFreeOn(track);
    const marshal = () => void (drive.marshal() || hud.say(t.race.stillDriving, 2));
    const hud = new Hud({ title: t.race.tracks[track]!, kind: 'parking', guide: false, onExit: exit, onRestart: restart, onMarshal: marshal, onCamera: () => this.toggleCamera() });
    this.stage.show(raceWorld(circuit, 'none'), car, circuit.track.stand, viewOf(circuit));
    this.useSavedCamera();
    this.showHud(hud);
    const offerHelp = this.marshalHint(hud, () => drive.crashed);
    const indoor = circuit.barriers !== null;
    this.activity = {
      update: (dt, input) => {
        drive.update(dt, input);
        offerHelp();
        this.showWheel(hud, dt, input, 0);
        this.soundOf(car, true, !drive.onTrack, indoor);
      },
      restart,
      marshal,
      exit,
    };
  }

  /** Im Üben-Modus steht das Auto vor dem Start mit Tempo bereit und muss still sein. */
  private soundOf(car: Car, running = true, onGrass = false, indoor = false): void {
    if (!running) return this.audio.stopEngine();
    const { x, y, motorLoad, slide, airborne } = car;
    const landing = car.takeLanding();
    if (landing > 0.9) this.audio.land(landing);
    this.audio.drive({ x, y, vx: car.wheelSpeed, motorLoad, slide, airborne, onGrass, indoor, gearRatio: car.spec.gearRatio, wheelRadius: car.spec.wheelRadius }, this.stage.pilot.ear);
  }

  /** Sagt einmal je Unfall, wie man den Streckenposten ruft. */
  private marshalHint(hud: Hud, crashed: () => boolean): () => void {
    let told = false;
    return () => {
      const now = crashed();
      if (now && !told) hud.say(t.race.callMarshal, 4);
      told = now;
    };
  }

  // ---------- Rennstrecke ----------

  private driveRace(corner?: number, demo = false): void {
    const { raceHelp: help } = this.store.data.settings;
    const carId = this.raceCarId();
    const circuit = this.circuit();
    const session = new RaceSession(circuit, CARS[carId], { corner });
    const title = corner === undefined ? t.race.tracks[circuit.track.id]! : t.race.drill(cornerName(circuit.corners[corner]!.id));
    let record = false;
    const finish = () => {
      if (demo) return this.driveRace(corner);
      this.activity = { update: () => {} };
      this.show(
        screens.raceResultScreen(session, record, {
          again: () => this.driveRace(corner),
          drill: (c) => this.driveRace(c),
          back: () => this.raceMenu(),
        }),
      );
    };
    const hud = new Hud({
      title: demo ? t.common.demo(title) : title, kind: 'race', guide: help === 'full',
      onExit: finish, onMarshal: () => marshal(), onRestart: corner === undefined ? undefined : () => retry(), onDemo: demo ? undefined : () => this.driveRace(corner, true), onCamera: () => this.toggleCamera(),
    });
    this.stage.show(raceWorld(circuit, help), session.car, circuit.track.stand, viewOf(circuit));
    this.useSavedCamera();
    this.showHud(hud);
    const ready = corner === undefined ? t.race.readyLap : t.race.readyDrill;
    hud.say(ready, 60);

    const handle = (e: RaceEvent) => {
      switch (e.type) {
        case 'start':
          hud.say(t.common.go, 0.8);
          break;
        case 'reset':
          hud.say(session.isDrill ? ready : t.race.reset, session.isDrill ? 60 : 2);
          break;
        case 'announce':
          if (help === 'full' && corner === undefined) this.audio.say(cornerName(e.corner.id), 1.35);
          break;
        case 'count':
          if (help === 'none' || (help === 'some' && e.n !== 0)) break;
          this.audio.brakeCount(e.n);
          hud.showBrake(e.n);
          break;
        case 'corner':
          if (help === 'none' && !session.isDrill) break;
          hud.say(`${cornerName(e.result.corner.id)}: ${tipText(e.result)}`, 2.6);
          if (session.isDrill || (help === 'full' && e.result.tip !== 'clean')) this.audio.say(t.spoken.tips[e.result.tip], 1.35);
          break;
        case 'lap':
          this.audio.lap();
          if (!demo && e.lap.valid && this.store.recordLap(`${circuit.track.id}/${carId}`, e.lap.seconds)) record = true;
          hud.say((e.lap.valid ? t.race.lapDone : t.race.lapInvalid)(lapTime(e.lap.seconds)), 3);
          break;
        case 'finish':
          finish();
          break;
      }
    };

    const marshal = () => {
      if (!session.crashed) return hud.say(t.race.stillDriving, 2);
      for (const e of session.marshal()) handle(e);
    };
    const retry = () => {
      for (const e of session.retry()) handle(e);
    };
    const offerHelp = this.marshalHint(hud, () => session.crashed);
    this.activity = {
      update: (dt, own) => {
        const input = demo ? { ...raceDriver(session.car, circuit.line, circuit.profile, session.s), ...(session.state === 'ready' && { throttle: 1 }) } : own;
        for (const e of session.update(dt, input)) handle(e);
        if (this.screen) return;
        offerHelp();
        const total = session.isDrill ? TRIES_PER_DRILL : LAPS_PER_STINT;
        const count = (session.isDrill ? t.race.tryOf : t.race.lapOf)(Math.min(session.completed + 1, total), total);
        hud.setStatus(`${count}, ${Math.round(session.car.speed * 3.6)} km/h${session.isDrill ? '' : `, ${lapTime(session.lapTime)}`}`);
        this.showWheel(hud, dt, input, session.guide);
        this.soundOf(session.car, session.state === 'driving', !session.onTrack && !circuit.barriers, circuit.barriers !== null);
      },
      restart: corner === undefined ? marshal : retry,
      marshal,
      exit: finish,
    };
  }
}
