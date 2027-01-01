import { CoachAudio } from './coach/audio';
import { clamp } from './core/math';
import type { Path } from './core/path';
import { Store, type HelpLevel } from './core/storage';
import { checkForUpdate, downloadPage, type UpdateState } from './core/update';
import { freeCars, pickCar, type FreePlace } from './courses/garage';
import { lapKey, TRACKS, type TrackId } from './courses/tracks';
import { BRAKE_LANE, buildLesson, LESSONS, LOOP_IDS, loopPath, LOOPS, LOT_SPACE, type LoopId } from './courses/parking';
import { CalibrationWizard } from './input/calibration';
import { GamepadInput, padName } from './input/gamepad';
import { FULL_EPA, undoSteering, type Epa } from './input/epa';
import { language, preferredLanguage, setLanguage, t, type Language } from './i18n';
import { KeyboardInput } from './input/keyboard';
import { ParkingWorld } from './render/parkingWorld';
import { Stage } from './render/stage';
import { raceWorld } from './render/raceWorld';
import { makeCone, updateCones } from './session/cones';
import { PARKING_CAR, ParkingSession, type ParkingEvent } from './session/parkingSession';
import { BRAKE_TRIES, brakeDriver, BrakeSession, type BrakeLaneEvent } from './session/brakeSession';
import { LoopSession } from './session/loopSession';
import { FreeDrive } from './session/freeDrive';
import { Upright } from './session/marshal';
import { buildCircuit, LAPS_PER_STINT, RaceSession, TRIES_PER_DRILL, type Circuit, type RaceEvent } from './session/raceSession';
import { holdSpeed, idealSteer, raceDriver } from './sim/autopilot';
import { Car, lever, type DriverInput } from './sim/car';
import { CARS, type CarId } from './sim/carSpec';
import { Hud } from './ui/hud';
import { adjust, navItems, RadioNav } from './ui/radioNav';
import { number } from './ui/dom';
import * as pickers from './ui/pickers';
import * as screens from './ui/screens';
import { cornerName, lapTime, tipText } from './ui/texts';

/** Platz am Rand des Parkplatzes, leicht erhöht wie auf einer Bordsteinkante oder Kiste. */
const PARKING_STAND = { x: 0, y: -3.2, height: 2.3 };
const PARKING_VIEW = 6.4;
const BRAKE_VIEW = 5;
/** Weiter hinten, damit Auto und Box zusammen ins Bild passen */
const BRAKE_STAND = { x: 0, y: -7, height: 2.6 };
const TRACK_VIEW = 6.8;
/** Sichtbare Höhe in m; zwischen Banden ist alles enger, deshalb näher heran */
const HALL_VIEW = 5.2;
const viewOf = (circuit: Circuit): number => (circuit.barriers || circuit.land ? HALL_VIEW : TRACK_VIEW);
const MAX_FRAME = 0.05;
const DEMO_SPEED = 1.7;
/** So lange muss das Auto mit voller Bremse stehen, bis die Pause aufgeht, s */
const BRAKE_FOR_PAUSE = 3;

/** Was gerade läuft: ein Menü mit Vorführfahrt oder eine Fahrt des Nutzers. */
interface Activity {
  update(dt: number, input: DriverInput): void;
  restart?(): void;
  /** Der Helfer stellt das Auto zurück, egal was es gerade macht. */
  marshal?(): void;
  /** Kann das Auto nicht mehr selbst fahren? Dann ruft auch der Knopf am Sender den Helfer. */
  crashed?(): boolean;
  /** Der Autopilot macht es vor. */
  demo?(): void;
  /** Gefahrenes Auto; steht es mit gezogener Bremse, geht die Pause auch ohne Knopf am Sender auf. */
  car?: Car;
  exit?(): void;
}

export class App {
  private readonly store = new Store(localStorage);
  private readonly audio: CoachAudio;
  private readonly keyboard = new KeyboardInput(window);
  private readonly gamepad = new GamepadInput(
    (id) => this.store.data.calibrations[id],
    (id) => this.store.setup(id, this.car).expo,
    (id) => this.store.setup(id, this.car).epa,
  );
  private readonly nav = new RadioNav();
  private readonly stage: Stage;
  private activity: Activity = { update: () => {} };
  private screen: HTMLElement | null = null;
  private readonly lessonPaths = new Map<string, Path>([...LESSONS.map((l): [string, Path] => [l.id, buildLesson(l).path]), ...LOOP_IDS.map((id): [string, Path] => [id, loopPath(LOOPS[id])])]);
  private readonly circuits = new Map<string, Circuit>();
  private update: UpdateState = { state: 'search' };
  private paused = false;
  /** Nach einem Menü: Das Gas wirkt erst, wenn der Hebel einmal los war. */
  private holdThrottle = false;
  private brakedFor = 0;
  /** Auto, das gerade gefahren wird; von ihm hängen Expo und EPA ab. */
  private car: CarId = PARKING_CAR;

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
    // Sonst landen Sterne und Bestzeiten beim falschen Fahrer.
    if (this.store.profiles.length > 1) this.profileMenu();
    void this.searchUpdate(false);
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
    if (button && this.paused) this.resume();
    else if (!this.screen && (button || this.brakedToStop(dt, input))) this.callMarshalOrPause();
    if (this.screen) this.nav.update(this.screen, { steer: input.wheel, throttle: lever(input) }, dt);
    if (!this.paused) this.activity.update(dt, input);
    this.stage.render(this.paused ? 0 : dt);
  }

  private readInput(dt: number): Required<DriverInput> {
    const keys = this.keyboard.read(dt);
    const radio = this.gamepad.read();
    // Mit eingerichteter Fernsteuerung bleiben die Pfeiltasten in Menüs den Knöpfen überlassen.
    const useKeys = !this.screen;
    const input = {
      steer: clamp(radio.steer + (useKeys ? keys.steer : 0), -1, 1),
      wheel: clamp(radio.wheel + (useKeys ? keys.steer : 0), -1, 1),
      throttle: clamp(radio.throttle + (useKeys ? keys.throttle : 0), -1, 1),
      trigger: clamp(radio.trigger + (useKeys ? keys.throttle : 0), -1, 1),
    };
    if (this.holdThrottle && !this.screen) {
      if (Math.abs(input.trigger) < 0.15) this.holdThrottle = false;
      else input.throttle = input.trigger = 0;
    }
    return input;
  }

  // ---------- Pause ----------

  /** Am Sender ist es ein Knopf für beides: Nach einem Unfall kommt der Helfer, sonst die Pause. */
  private callMarshalOrPause(): void {
    if (this.activity.crashed?.()) this.activity.marshal?.();
    else this.pause();
  }

  /** Ersatz für Sender ohne nutzbaren Knopf */
  private brakedToStop(dt: number, input: DriverInput): boolean {
    const { car } = this.activity;
    // Wer ausgerollt ist und dann bremst, fährt rückwärts; das zählt mit.
    const held = car && car.vx < 0.05 && lever(input) < -0.85;
    this.brakedFor = held ? this.brakedFor + dt : 0;
    return this.brakedFor > BRAKE_FOR_PAUSE;
  }

  private pause(): void {
    const { activity } = this;
    // Der Knopf im Fahrbild liegt auch in der Pause noch da.
    if (this.paused || !activity.exit) return;
    this.paused = true;
    this.brakedFor = 0;
    const leave = (go?: () => void) => (go ? () => go() : null);
    this.screen = screens.pauseScreen({ resume: () => this.resume(), restart: leave(activity.restart), demo: leave(activity.demo), camera: () => this.toggleCamera(), exit: () => activity.exit!() });
    this.overlay.append(this.screen);
    this.nav.reset();
    this.audio.stopEngine();
    this.screen.querySelector<HTMLElement>('.primary')!.focus();
  }

  private resume(): void {
    this.screen?.remove();
    this.screen = null;
    this.paused = false;
    this.holdThrottle = true;
  }

  /** Anzeige und Sollmarke zeigen das Lenkrad in der Hand, auch wenn Expo und EPA den Einschlag verändern. */
  private showWheel(hud: Hud, dt: number, input: DriverInput, guide: number, car: Car): void {
    const { expo, epa } = this.gamepad;
    hud.update(dt, input.wheel ?? undoSteering(input.steer, expo, epa), lever(input), undoSteering(guide, expo, epa), car.speed);
  }

  private onKey(e: KeyboardEvent): void {
    // Beim Tippen eines Namens sind Buchstaben keine Befehle.
    if (e.target instanceof HTMLInputElement && !/^(Escape|Enter|ArrowUp|ArrowDown)$/.test(e.code)) return;
    if (e.code === 'KeyM') {
      this.toggleMuted();
      if (this.screen?.matches('.sound')) this.soundMenu((document.activeElement as HTMLElement | null)?.dataset.key);
    }
    if (this.screen) {
      // Die Leertaste ist nur für den Helfer da und drückt keine Knöpfe.
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) return e.preventDefault();
      if (e.code === 'Enter' && e.target instanceof HTMLInputElement) {
        // Sonst drückt dieselbe Taste gleich noch den Knopf der nächsten Seite.
        e.preventDefault();
        this.screen.querySelector<HTMLElement>('.primary')?.click();
        return;
      }
      if (this.paused && e.code === 'KeyR') return this.activity.restart?.();
      if (this.paused && e.code === 'KeyC') return this.toggleCamera();
      if (e.code === 'Escape') this.screen.querySelector<HTMLElement>('[data-back]')?.click();
      const field = document.activeElement as HTMLElement | null;
      if (/^Arrow(Left|Right)$/.test(e.code) && field?.dataset.edit !== undefined) {
        e.preventDefault();
        adjust(field, e.code === 'ArrowRight' ? 1 : -1);
      } else if (/^Arrow/.test(e.code)) this.moveFocus(/Right|Down/.test(e.code) ? 1 : -1, e);
      return;
    }
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.code === 'Escape') this.pause();
    if (e.code === 'KeyR') this.activity.restart?.();
    // Gedrückt halten soll das Auto nicht festhalten.
    if (e.code === 'Space' && !e.repeat) this.activity.marshal?.();
    if (e.code === 'KeyC') this.toggleCamera();
  }

  private moveFocus(step: number, e: KeyboardEvent): void {
    const items = navItems(this.screen!);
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
    this.paused = false;
    this.overlay.replaceChildren(screen);
    this.nav.reset();
    this.audio.stopEngine();
    const chosen = focusKey ? screen.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`) : null;
    const target =
      chosen ||
      screen.querySelector<HTMLElement>('.primary') ||
      screen.querySelector<HTMLElement>('[data-nav]:not([data-back])');
    target?.focus({ preventScroll: true });
    // In langen Listen und kleinen Fenstern kann die Auswahl sonst außerhalb liegen.
    target?.scrollIntoView({ block: 'nearest' });
  }

  private showHud(hud: Hud): void {
    this.screen = null;
    this.paused = false;
    this.holdThrottle = true;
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

  private epaOf(car: CarId): Epa {
    const pad = this.gamepad.active;
    return pad && this.gamepad.ready ? this.store.setup(pad.id, car).epa : FULL_EPA;
  }

  private circuit(track = this.store.data.settings.raceTrack, car: CarId = this.raceCarId(track)): Circuit {
    const { gas, brake } = this.epaOf(car);
    const key = [track, car, gas, brake].join('/');
    let c = this.circuits.get(key);
    if (!c) this.circuits.set(key, (c = buildCircuit(TRACKS[track], CARS[car], { gas, brake })));
    return c;
  }

  // ---------- Menüs ----------

  private home(focusKey = 'parking'): void {
    this.demoRace();
    const { store } = this;
    const track = store.data.settings.raceTrack;
    const best = store.data.bestLaps[lapKey(track, this.raceCarId())];
    const race = best === undefined ? pickers.placeName(track) : `${pickers.placeName(track)}, ${t.pick.best(lapTime(best))}`;
    this.show(
      screens.homeScreen(store.profile, store.starsOf(store.current), race, {
        driver: () => this.profileMenu(),
        parking: () => this.parkingMenu(),
        race: () => this.raceMenu(),
        calibrate: () => this.calibrate(() => this.home('calibrate')),
        expo: () => this.expoMenu(null, () => this.home('expo')),
        sound: () => this.soundMenu(),
        controls: () => this.show(screens.controlsScreen(() => this.home('controls')), 'back'),
        language: () => this.languageMenu(),
        update: () => (this.update.state === 'found' ? void window.open(downloadPage(this.update.version)) : void this.searchUpdate(true)),
      }, this.update),
      focusKey,
    );
  }

  private languageMenu(): void {
    this.show(screens.languageScreen((id) => this.chooseLanguage(id), () => this.home('language')), `language/${language}`);
  }

  /** Beim Start (`asked` false) meldet sich nur eine neue Version, alles andere bleibt still. */
  private async searchUpdate(asked: boolean): Promise<void> {
    if (this.update.state === 'searching') return;
    if (asked) this.showUpdate({ state: 'searching' });
    const result = await checkForUpdate(__APP_VERSION__);
    if (asked || result.state === 'found') this.showUpdate(result);
  }

  /** Der Knopf steht nur auf der Startseite und behält beim Umbeschriften den Fokus. */
  private showUpdate(update: UpdateState): void {
    this.update = update;
    const button = this.screen?.querySelector<HTMLElement>('[data-key="update"]');
    if (button) screens.labelUpdate(button, update, __APP_VERSION__);
  }

  private profileMenu(focusKey = `profile/${this.store.current}`): void {
    const { store } = this;
    this.show(
      screens.profilesScreen(store.profiles, store.current, (id) => store.starsOf(id), {
        pick: (id) => {
          store.selectProfile(id);
          this.useProfile();
          this.home();
        },
        add: () => {
          store.addProfile(language);
          this.useProfile();
          this.editProfile();
        },
        rename: () => this.editProfile(),
        back: () => this.home('driver'),
      }),
      focusKey,
    );
  }

  private editProfile(): void {
    const { store } = this;
    const edit = screens.profileScreen(store.profile, {
      name: (name) => store.renameProfile(name),
      remove: store.removable
        ? () =>
            this.show(
              screens.removeProfileScreen(store.profile, () => {
                store.removeProfile();
                this.useProfile();
                this.profileMenu();
              }, () => this.editProfile()),
            )
        : null,
      done: () => this.profileMenu(),
    });
    // Mit dem Sender lässt sich nichts tippen, da liegt „Fertig“ näher.
    this.show(edit, this.gamepad.ready ? undefined : 'name');
  }

  /** Nach einem Wechsel gelten Sprache und Ton des neuen Fahrers. */
  private useProfile(): void {
    const { settings } = this.store.data;
    // Wer nie eine Sprache gewählt hat, bekommt die des Systems.
    const own = settings.language ?? preferredLanguage(navigator.languages);
    if (own !== language) {
      this.useLanguage(own);
      this.audio.languageChanged();
    }
    this.audio.setMuted(settings.muted);
    this.audio.setSounds(settings.sounds);
  }

  private chooseLanguage(id: Language): void {
    this.store.update((d) => void (d.settings.language = id));
    this.useLanguage(id);
    this.audio.languageChanged();
    this.home('language');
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
    this.stage.show(raceWorld(circuit, 'none'), car, circuit.track.stand, viewOf(circuit) * 0.7);
    this.stage.pilot.mode = 'stand';
    this.activity = {
      update: (dt) => {
        drive.update(dt, raceDriver(car, circuit.line, circuit.profile, s, 0.85));
        s = circuit.line.project(car, s).s;
        if (drive.crashed) {
          drive.marshal();
          s = circuit.line.project(car).s;
        }
        this.stage.pilot.cover(this.panelShare());
        this.updateRadioStatus();
      },
    };
  }

  /** Anteil der Fensterbreite, den die schräge Fläche der Startseite auf halber Höhe verdeckt */
  private panelShare(): number {
    const panel = this.screen?.querySelector<HTMLElement>('.panel');
    if (!panel) return 0;
    const cut = new DOMMatrix(getComputedStyle(panel, '::before').transform).c;
    return clamp((panel.offsetWidth + (cut * innerHeight) / 2) / innerWidth, 0, 0.9);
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
      screens.parkingScreen(this.store.profile, this.store.data, this.lessonPaths, { place: this.store.data.settings.freePlace, car: this.freeCarId() }, {
        start: (id) => this.withRadio(() => this.driveLesson(id)),
        free: () => this.withRadio(() => this.driveFree()),
        places: () => this.pickPlace(),
        setup: () => this.expoMenu(this.freeCarId(), () => this.parkingMenu('setup')),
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
      screens.raceScreen(this.store.profile, this.store.data, this.circuit(), this.raceCarId(), {
        start: (corner) => this.withRadio(() => this.driveRace(corner)),
        help: (level) => {
          this.store.update((d) => void (d.settings.raceHelp = level));
          this.raceMenu(`help/${level}`);
        },
        tracks: () => this.pickTrack(),
        setup: () => this.expoMenu(this.raceCarId(), () => this.raceMenu('setup')),
        cars: () => this.pickRaceCar(),
        back: () => this.home('race'),
      }),
      focusKey,
    );
  }

  private pickPlace(): void {
    const { freePlace } = this.store.data.settings;
    const back = () => this.parkingMenu('place');
    const pick = (place: FreePlace) => {
      this.store.update((d) => void (d.settings.freePlace = place));
      this.parkingMenu('free');
    };
    this.show(pickers.placePicker(freePlace, { pick, back }), freePlace);
  }

  private pickFreeCar(): void {
    const { freePlace } = this.store.data.settings;
    const back = () => this.parkingMenu('car');
    const pick = (id: CarId) => {
      this.store.update((d) => void (d.settings.freeCars = { ...d.settings.freeCars, [freePlace]: id }));
      this.parkingMenu('free');
    };
    this.show(pickers.carPicker(freeCars(freePlace), this.freeCarId(), { pick, back }), this.freeCarId());
  }

  private pickTrack(): void {
    const { raceTrack } = this.store.data.settings;
    const back = () => this.raceMenu('track');
    const pick = (id: TrackId) => {
      this.store.update((d) => void (d.settings.raceTrack = id));
      this.raceMenu();
    };
    const best = (id: TrackId) => this.store.data.bestLaps[lapKey(id, this.raceCarId(id))];
    this.show(pickers.trackPicker(raceTrack, { pick, back }, best), raceTrack);
  }

  private pickRaceCar(): void {
    const { raceTrack } = this.store.data.settings;
    const back = () => this.raceMenu('car');
    const pick = (id: CarId) => {
      this.store.update((d) => void Object.assign(d.settings, { raceCar: id, raceCars: { ...d.settings.raceCars, [raceTrack]: id } }));
      this.raceMenu();
    };
    const best = (id: CarId) => this.store.data.bestLaps[lapKey(raceTrack, id)];
    this.show(pickers.carPicker(TRACKS[raceTrack].cars, this.raceCarId(), { pick, back }, best), this.raceCarId());
  }

  /** Eine neue Fernsteuerung wird vor der ersten Fahrt eingerichtet. */
  private withRadio(go: () => void): void {
    if (this.gamepad.needsCalibration) this.calibrate(go);
    else go();
  }

  private calibrate(then: () => void, back: () => void = () => this.home()): void {
    let wizard = new CalibrationWizard();
    let padId: string | null = null;
    let doneFor = 0;
    const view = screens.calibrationScreen(back);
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
        back: () => this.home('sound'),
      }),
      focusKey,
    );
  }

  /** Expo und EPA gehören zum Sender: Jede Fernsteuerung merkt sich ihre eigenen Werte, auf Wunsch je Auto. */
  private expoMenu(car: CarId | null = null, back: () => void = () => this.home(), focusKey = 'expo'): void {
    const pad = this.gamepad.active;
    if (!pad || !this.gamepad.ready) return this.calibrate(() => this.expoMenu(car, back), back);
    const own = (id: CarId) => this.store.hasOwnSetup(pad.id, id);
    const reopen = (next: CarId | null, key: string) => this.expoMenu(next, back, key);
    const view = screens.expoScreen(padName(pad.id), { car, own: car !== null && own(car) }, this.store.setup(pad.id, car), {
      change: (setup) => this.store.saveSetup(pad.id, car, setup),
      scope: () =>
        this.show(
          pickers.setupPicker(freeCars('lot'), car, own, { pick: (id) => reopen(id === 'all' ? null : id, 'scope'), back: () => reopen(car, 'scope') }),
          car ?? 'all',
        ),
      reset: () => {
        if (car) this.store.clearSetup(pad.id, car);
        reopen(car, 'scope');
      },
      back,
    });
    this.show(view.root, focusKey);
    this.activity = { update: (_, input) => view.update(input.wheel ?? input.steer) };
  }

  // ---------- Freies Fahren ----------

  /** `demo`: Der Autopilot macht die Übung vor; Ergebnisse werden dann nicht gespeichert. */
  private drivePark(id: string, demo = false): void {
    const index = LESSONS.findIndex((l) => l.id === id);
    const course = buildLesson(LESSONS[index]!);
    this.car = PARKING_CAR;
    const { path } = course;
    const name = t.parking.lessons[id]!;
    const intro = t.spoken.intros[id]!;
    const help = this.store.data.settings.parkingHelp;
    const session = new ParkingSession(course, help);
    const world = new ParkingWorld(session.cones, course, help);
    const again = () => this.drivePark(id);
    const hud = new Hud({
      title: demo ? t.common.demo(name) : name, kind: 'parking', guide: help === 'full',
      onPause: () => this.pause(),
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
        if (this.screen) return;
        this.showWheel(hud, dt, input, session.guide, session.car);
        this.soundOf(session.car, session.state !== 'ready');
      },
      restart: again,
      marshal: () => this.drivePark(id, demo),
      demo: demo ? undefined : () => this.drivePark(id, true),
      car: session.car,
      exit: () => this.parkingMenu(id),
    };
  }

  private driveLesson(id: string): void {
    if (id === 'bremsen') this.driveBrake();
    else if (id in LOOPS) this.driveLoop(id as LoopId);
    else this.drivePark(id);
  }

  private driveLoop(id: LoopId): void {
    const help = this.store.data.settings.parkingHelp;
    this.car = this.freeCarId();
    const session = new LoopSession(id, CARS[this.car], help);
    const { car } = session;
    const upright = new Upright(car);
    const world = new ParkingWorld(session.cones, null, help);
    const showLine = world.addLoop(session.paths, help);
    const exit = () => this.parkingMenu(id);
    const restart = () => this.driveLoop(id);
    const hud = new Hud({ title: `${t.parking.lessons[id]}, ${pickers.carName(this.car)}`, kind: 'parking', guide: help === 'full', onPause: () => this.pause() });
    this.stage.show(world, car, PARKING_STAND, PARKING_VIEW);
    this.useSavedCamera();
    this.showHud(hud);
    this.audio.say(t.spoken.intros[id]!);
    hud.say(`${t.spoken.intros[id]} ${t.parking.loopStart}`, 60);
    let last: number | null = null;
    this.activity = {
      update: (dt, input) => {
        upright.update(dt);
        for (const e of session.update(dt, input)) {
          if (e.type === 'start') hud.say(t.common.go, 1);
          else if (e.type === 'cone') this.audio.cone();
          else if (e.type === 'lap') {
            last = e.seconds;
            this.audio.lap();
          } else if (e.type === 'direction') showLine(e.dir);
          else if (e.type === 'turnIn' && help === 'full') {
            this.audio.turnIn();
            hud.showDirection(e.dir > 0 ? 'left' : 'right', e.dir > 0 ? t.parking.steerLeft : t.parking.steerRight);
          } else if (e.type === 'unwind' && help !== 'none') {
            this.audio.unwindGlide();
            hud.showDirection('straight', t.parking.unwind);
          }
        }
        const around = session.dir > 0 ? t.parking.around.left : t.parking.around.right;
        hud.setStatus(`${t.race.lap} ${session.laps + 1}, ${around}${last === null ? '' : `, ${lapTime(last)}`}`);
        this.showWheel(hud, dt, input, session.guide, session.car);
        this.soundOf(car, session.state === 'driving');
      },
      restart,
      marshal: () => session.marshal(),
      car,
      exit,
    };
  }

  private driveBrake(demo = false): void {
    const help = this.store.data.settings.parkingHelp;
    this.car = this.freeCarId();
    const session = new BrakeSession(CARS[this.car], demo ? FULL_EPA : this.epaOf(this.car));
    const { car } = session;
    const { line, box } = session.plan;
    // Pylonen an Linie und Box sieht man auch von weitem.
    const posts = [...(help === 'none' ? [] : [line]), box - BRAKE_LANE.boxHalf, box + BRAKE_LANE.boxHalf];
    const world = new ParkingWorld(posts.flatMap((x) => [-1, 1].map((side) => makeCone({ x, y: BRAKE_LANE.y + side * (BRAKE_LANE.halfWidth + 0.25) }))), null, help);
    world.addBrakeLane(session.plan, help);
    const exit = () => this.parkingMenu('bremsen');
    const again = () => this.driveBrake();
    const name = `${t.parking.lessons.bremsen}, ${pickers.carName(this.car)}`;
    const hud = new Hud({
      title: demo ? t.common.demo(name) : name, kind: 'brake', guide: false,
      onPause: () => this.pause(),
    });
    this.stage.show(world, car, BRAKE_STAND, BRAKE_VIEW, null, { x: box, y: BRAKE_LANE.y });
    this.useSavedCamera();
    this.showHud(hud);
    const intro = t.spoken.intros.bremsen!;
    if (!demo) this.audio.say(intro);
    hud.say(demo ? intro : `${intro} ${t.parking.pullToStart}`, 60);

    const handle = (e: BrakeLaneEvent) => {
      switch (e.type) {
        case 'start':
          hud.say(t.common.go, 0.8);
          break;
        case 'count':
          if (help === 'none' || (help === 'some' && e.n !== 0)) break;
          this.audio.brakeCount(e.n);
          hud.showBrake(e.n);
          break;
        case 'try': {
          const verdict = t.spoken.brakeLane[e.result.verdict];
          hud.say(`${verdict} ${t.parking.brakeMiss(number(Math.abs(e.result.miss), 2))}`, 3);
          if (!demo) this.audio.say(verdict, 1.2);
          break;
        }
        case 'again':
          this.stage.pilot.snap();
          hud.say(t.parking.pullToStart, 60);
          break;
        case 'finish': {
          if (demo) return again();
          this.store.recordStars('bremsen', help, session.stars);
          const less: HelpLevel | null = help === 'full' ? 'some' : help === 'some' ? 'none' : null;
          this.show(
            screens.brakeResultScreen(session, {
              again,
              lessHelp: less && (() => {
                this.store.update((d) => void (d.settings.parkingHelp = less));
                again();
              }),
              back: exit,
            }),
          );
          for (let i = 0; i < session.stars; i++) this.audio.star(i);
          this.audio.say(t.spoken.brakeLane[session.advice]);
          break;
        }
      }
    };
    this.activity = {
      update: (dt, own) => {
        const input = demo ? brakeDriver(session) : own;
        for (const e of session.update(dt, input)) handle(e);
        if (this.screen) return;
        if (session.waitsForRelease) hud.say(t.parking.release, 0.3);
        hud.setStatus(t.race.tryOf(Math.min(session.tries.length + (session.state === 'stopped' ? 0 : 1), BRAKE_TRIES), BRAKE_TRIES));
        this.showWheel(hud, dt, input, 0, car);
        this.soundOf(car, session.state === 'driving');
      },
      restart: again,
      marshal: () => {
        session.marshal();
        if (session.state !== 'ready') return;
        this.stage.pilot.snap();
        hud.say(t.parking.pullToStart, 60);
      },
      demo: demo ? undefined : () => this.driveBrake(true),
      // Beim Anhalten bleibt die Bremse oft gezogen, das ist kein Ruf nach der Pause.
      get car() {
        return session.state === 'stopped' ? undefined : car;
      },
      exit,
    };
  }

  private driveFree(): void {
    const { freePlace } = this.store.data.settings;
    if (freePlace === 'lot') this.driveFreeOnLot();
    else this.driveFreeOn(freePlace);
  }

  private driveFreeOnLot(): void {
    this.car = this.freeCarId();
    const car = new Car(CARS[this.car]);
    car.reset(0, 1.5, Math.PI / 2);
    const upright = new Upright(car);
    const cones = [[-4, 4], [-4, 9], [4, 4], [4, 9], [0, 6.5], [-7.5, 6.5], [7.5, 6.5]].map(([x, y]) => makeCone({ x: x!, y: y! }));
    const exit = () => this.parkingMenu('free');
    const restart = () => this.driveFree();
    const hud = new Hud({ title: t.parking.free, kind: 'race', guide: false, onPause: () => this.pause() });
    this.stage.show(new ParkingWorld(cones, null, 'none'), car, PARKING_STAND, PARKING_VIEW);
    this.useSavedCamera();
    this.showHud(hud);
    this.activity = {
      update: (dt, input) => {
        upright.update(dt);
        car.update(dt, input);
        if (updateCones(cones, car, dt)) this.audio.cone();
        const x = clamp(car.x, LOT_SPACE.minX, LOT_SPACE.maxX);
        const y = clamp(car.y, LOT_SPACE.minY, LOT_SPACE.maxY);
        if (x !== car.x || y !== car.y) Object.assign(car, { x, y, vx: car.vx * 0.5, vy: 0 });
        this.showWheel(hud, dt, input, 0, car);
        this.soundOf(car);
      },
      restart,
      marshal: () => car.reset(car.x, car.y, car.heading),
      car,
      exit,
    };
  }

  /** Rennstrecke ohne Runden, Hilfen und Bewertung; nur Banden und Gelände sind da. */
  private driveFreeOn(track: TrackId): void {
    const id = (this.car = this.freeCarId());
    const circuit = this.circuit(track, id);
    const drive = new FreeDrive(circuit, CARS[id]);
    const { car } = drive;
    const exit = () => this.parkingMenu('free');
    const restart = () => this.driveFreeOn(track);
    const hud = new Hud({ title: t.race.tracks[track]!, kind: 'race', guide: false, onPause: () => this.pause() });
    this.stage.show(raceWorld(circuit, 'none'), car, circuit.track.stand, viewOf(circuit));
    this.useSavedCamera();
    this.showHud(hud);
    const offerHelp = this.marshalHint(hud, () => drive.crashed);
    const indoor = circuit.barriers !== null;
    this.activity = {
      update: (dt, input) => {
        drive.update(dt, input);
        offerHelp();
        this.showWheel(hud, dt, input, 0, car);
        this.soundOf(car, true, !drive.onTrack, indoor);
      },
      restart,
      marshal: () => drive.marshal(),
      crashed: () => drive.crashed,
      car,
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
    const carId = (this.car = this.raceCarId());
    const circuit = this.circuit();
    const session = new RaceSession(circuit, CARS[carId], { corner });
    const title = corner === undefined ? t.race.tracks[circuit.track.id]! : t.race.drill(cornerName(circuit.corners[corner]!.id));
    let record = false;
    const finish = () => {
      if (demo) return this.driveRace(corner);
      this.activity = { update: () => {} };
      this.show(
        screens.raceResultScreen(this.store.profile, session, record, {
          again: () => this.driveRace(corner),
          drill: (c) => this.driveRace(c),
          back: () => this.raceMenu(),
        }),
      );
    };
    const hud = new Hud({
      title: demo ? t.common.demo(title) : title, kind: 'race', guide: help === 'full',
      onPause: () => this.pause(),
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
          hud.showLast(`${cornerName(e.result.corner.id)}: ${tipText(e.result)}`);
          if (session.isDrill || (help === 'full' && e.result.tip !== 'clean')) this.audio.say(t.spoken.tips[e.result.tip], 1.35);
          break;
        case 'lap':
          this.audio.lap();
          if (!demo && e.lap.valid && this.store.recordLap(lapKey(circuit.track.id, carId), e.lap.seconds)) record = true;
          hud.say((e.lap.valid ? t.race.lapDone : t.race.lapInvalid)(lapTime(e.lap.seconds)), 3);
          break;
        case 'finish':
          finish();
          break;
      }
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
        hud.setStatus(count);
        if (!session.isDrill) hud.setTime(lapTime(session.lapTime));
        this.showWheel(hud, dt, input, session.guide, session.car);
        this.soundOf(session.car, session.state === 'driving', !session.onTrack && !circuit.barriers, circuit.barriers !== null);
      },
      restart: () => this.driveRace(corner),
      demo: demo ? undefined : () => this.driveRace(corner, true),
      car: session.car,
      marshal: () => session.marshal().forEach(handle),
      crashed: () => session.crashed,
      exit: demo ? () => this.raceMenu() : finish,
    };
  }
}
