import { t } from '../i18n';
import { h } from './dom';
import { directionSign } from './graphics';
import { SteerDial } from './steerDial';

export interface HudOptions {
  title: string;
  kind: 'parking' | 'race';
  guide: boolean;
  onExit(): void;
  onRestart?(): void;
  /** Der Streckenposten stellt das Auto zurück auf die Strecke. */
  onMarshal?(): void;
  onCamera(): void;
  /** Fehlt, wenn schon vorgemacht wird oder es nichts vorzumachen gibt. */
  onDemo?(): void;
}

/** Einblendungen während der Fahrt */
export class Hud {
  readonly root: HTMLElement;
  private readonly dial: SteerDial;
  private readonly status = h('p', { class: 'hud-status' });
  private readonly cue = h('div', { class: 'cue', 'aria-live': 'assertive' });
  private readonly note = h('p', { class: 'hud-note', 'aria-live': 'polite' });
  private readonly pedal = h('div', { class: 'pedal', 'aria-hidden': 'true' }, h('i', { class: 'gas' }), h('i', { class: 'brake' }));
  private noteUntil = 0;
  private cueUntil = 0;
  private clock = 0;

  constructor(o: HudOptions) {
    this.dial = new SteerDial(o.guide);
    this.root = h(
      'div',
      { class: `hud ${o.kind}` },
      h('div', { class: 'hud-top' }, h('div', { class: 'hud-info' }, h('strong', {}, o.title), this.status), h('div', { class: 'hud-buttons' },
        o.onDemo ? h('button', { type: 'button', onClick: o.onDemo }, t.hud.demo) : null,
        h('button', { type: 'button', onClick: o.onCamera, title: t.hud.key('C') }, t.hud.camera),
        o.onMarshal ? h('button', { type: 'button', onClick: o.onMarshal, title: t.hud.space }, t.hud.resetCar) : null,
        o.onRestart ? h('button', { type: 'button', onClick: o.onRestart, title: t.hud.key('R') }, t.hud.restart) : null,
        h('button', { type: 'button', onClick: o.onExit, title: t.hud.key('Esc') }, t.hud.exit))),
      this.cue,
      this.note,
      h('div', { class: 'hud-controls' }, this.dial.root, o.kind === 'race' ? this.pedal : null),
    );
  }

  setStatus(text: string): void {
    if (this.status.textContent !== text) this.status.textContent = text;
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
    this.cue.replaceChildren(h('span', {}, count === 0 ? t.hud.brake : String(count)));
    this.showCue(count === 0 ? 'brake' : 'count', count === 0 ? 0.6 : 0.32);
  }

  private showCue(kind: string, seconds: number): void {
    this.cue.className = `cue on ${kind}`;
    this.cueUntil = this.clock + seconds;
  }

  update(dt: number, steer: number, throttle: number, guide: number): void {
    this.clock += dt;
    if (this.clock > this.noteUntil) this.note.classList.remove('on');
    if (this.clock > this.cueUntil) this.cue.classList.remove('on');
    this.dial.update(steer, guide);
    (this.pedal.children[0] as HTMLElement).style.transform = `scaleY(${Math.max(0, throttle)})`;
    (this.pedal.children[1] as HTMLElement).style.transform = `scaleY(${Math.max(0, -throttle)})`;
  }
}
