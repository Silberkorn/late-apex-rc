import { t } from '../i18n';
import { svg } from './dom';

const SWEEP = 62;

/**
 * Lenkrad der Fernsteuerung mit Skala. Die grüne Marke zeigt die Sollstellung;
 * beim Zurücklenken wandert sie ruhig zur Mitte und man folgt ihr mit dem Rad.
 */
export class SteerDial {
  readonly root: SVGSVGElement;
  private readonly wheel: SVGGElement;
  private readonly marker: SVGGElement;

  constructor(showGuide: boolean) {
    const point = (deg: number, r: number) => `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`;
    const ticks = [-1, -0.5, 0, 0.5, 1].map((at) =>
      svg('path', { d: `M${point(at * SWEEP, 84)}L${point(at * SWEEP, at === 0 ? 100 : 93)}`, class: at === 0 ? 'tick centre' : 'tick' }),
    );
    this.wheel = svg(
      'g',
      {},
      svg('circle', { r: 57, class: 'foam' }),
      svg('circle', { r: 38, class: 'hub' }),
      ...[0, 72, 144, 216, 288].map((a) => svg('rect', { x: -4.5, y: -42, width: 9, height: 32, rx: 2, class: 'spoke', transform: `rotate(${a})` })),
      svg('circle', { r: 11, class: 'spoke' }),
      svg('rect', { x: -5, y: -78, width: 10, height: 24, rx: 3, class: 'needle' }),
    );
    this.marker = svg('g', { class: 'guide' }, svg('path', { d: 'M0 -84 L12 -106 H-12 Z' }));
    this.root = svg(
      'svg',
      { viewBox: '-110 -112 220 178', class: 'dial', role: 'img', 'aria-label': t.hud.wheel },
      svg('path', { d: `M${point(-SWEEP, 84)}A84 84 0 0 1 ${point(SWEEP, 84)}`, class: 'scale' }),
      ...ticks,
      showGuide ? this.marker : null,
      this.wheel,
    );
  }

  update(steer: number, guide: number): void {
    this.wheel.setAttribute('transform', `rotate(${(steer * SWEEP).toFixed(1)})`);
    this.marker.setAttribute('transform', `rotate(${(guide * SWEEP).toFixed(1)})`);
  }
}
