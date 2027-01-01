import { t } from '../i18n';
import { h } from './dom';
import { directionSign } from './graphics';
import { SteerDial } from './steerDial';

/** So lange steht da, womit man die Pause öffnet, s */
const HINT = 6;

export interface HudOptions {
  title: string;
  /** `parking`: gezeichnetes Lenkrad; `race`: Tempo, Skala und Hebel; `brake`: nur der Hebel zählt */
  kind: 'parking' | 'race' | 'brake';
  guide: boolean;
  onPause(): void;
}

/** Einblendungen während der Fahrt. Jede Angabe hat ihren festen Platz. */
export class Hud {
  readonly root: HTMLElement;
  private readonly dial: SteerDial;
  private readonly status = h('p', { class: 'hud-status' });
  private readonly time = h('p', { class: 'hud-time' });
  private readonly last = h('p', { class: 'hud-last', 'aria-live': 'polite' });
  private readonly cue = h('div', { class: 'cue', 'aria-live': 'assertive' });
  private readonly note = h('p', { class: 'hud-note', 'aria-live': 'polite' });
  /** Womit man das Menü am Sender öffnet; verschwindet nach kurzer Zeit */
  private readonly hint = h('p', { class: 'hud-hint' }, t.hud.pauseHint);
  private readonly speed = h('b');
  private readonly pedal = h('div', { class: 'pedal', 'aria-hidden': 'true' }, h('i', { class: 'gas' }), h('i', { class: 'brake' }));
  private noteUntil = 0;
  private cueUntil = 0;
  private lastUntil = 0;
  private clock = 0;

  constructor(o: HudOptions) {
    this.dial = new SteerDial(o.guide, o.kind === 'parking');
    this.time.hidden = this.last.hidden = true;
    const menu = h('button', { type: 'button' }, h('i', { class: 'bars', 'aria-hidden': 'true' }), t.hud.menu, h('kbd', { title: t.hud.key('Esc') }, 'Esc'));
    menu.addEventListener('click', () => {
      // Ohne Fokus, sonst drückt die Leertaste später diesen Knopf, statt zu pausieren.
      menu.blur();
      o.onPause();
    });
    const speed = h('div', { class: 'speed' }, this.speed, ' km/h');
    const instruments = { parking: [this.dial.root], race: [speed, this.dial.root, this.pedal], brake: [speed, this.pedal] }[o.kind];
    this.root = h(
      'div',
      { class: `hud ${o.kind}` },
      h('div', { class: 'hud-info' }, h('strong', {}, o.title), this.status, this.time, this.last),
      h('div', { class: 'hud-buttons' }, menu, this.hint),
      this.cue,
      this.note,
      h('div', { class: 'hud-controls' }, ...instruments),
    );
  }

  setStatus(text: string): void {
    if (this.status.textContent !== text) this.status.textContent = text;
  }

  /** Laufende Zeit, groß und mit gleich breiten Ziffern */
  setTime(text: string): void {
    this.time.hidden = false;
    this.time.textContent = text;
  }

  /** Urteil zur letzten Kurve: steht abseits, damit es den nächsten Hinweis nicht stört. */
  showLast(text: string, seconds = 2.6): void {
    this.last.textContent = text;
    this.last.hidden = false;
    this.lastUntil = this.clock + seconds;
  }

  say(text: string, seconds = 3): void {
    this.note.textContent = text;
    this.note.classList.add('on');
    this.noteUntil = this.clock + seconds;
  }

  showDirection(direction: 'left' | 'right' | 'straight', text: string, seconds = 1.6): void {
    this.cue.replaceChildren(directionSign(direction), h('span', {}, text));
    this.showCue(direction === 'straight' ? 'unwind' : 'turn', seconds);
  }

  showBrake(count: 0 | 1 | 2 | 3): void {
    this.cue.replaceChildren(count === 0 ? h('span', {}, t.hud.brake) : h('span', {}, h('small', {}, t.hud.brakeIn), String(count)));
    this.showCue(count === 0 ? 'brake' : 'count', count === 0 ? 0.6 : 0.32);
  }

  private showCue(kind: string, seconds: number): void {
    this.cue.className = `cue on ${kind}`;
    this.cueUntil = this.clock + seconds;
  }

  update(dt: number, steer: number, throttle: number, guide: number, speed: number): void {
    this.clock += dt;
    if (this.clock > HINT) this.hint.hidden = true;
    if (this.clock > this.noteUntil) this.note.classList.remove('on');
    if (this.clock > this.cueUntil) this.cue.classList.remove('on');
    if (this.clock > this.lastUntil) this.last.hidden = true;
    this.dial.update(steer, guide);
    const kmh = String(Math.round(speed * 3.6));
    if (this.speed.textContent !== kmh) this.speed.textContent = kmh;
    (this.pedal.children[0] as HTMLElement).style.transform = `scaleY(${Math.max(0, throttle)})`;
    (this.pedal.children[1] as HTMLElement).style.transform = `scaleY(${Math.max(0, -throttle)})`;
  }
}
