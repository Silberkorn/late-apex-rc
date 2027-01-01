import { t } from '../i18n';
import { svg } from './dom';

const SWEEP = 62;
const R = 84;

/**
 * Stellung des Lenkrads auf einer Skala. Die türkise Marke zeigt die Sollstellung;
 * beim Zurücklenken wandert sie ruhig zur Mitte und man folgt ihr mit dem orangen Zeiger.
 * In den Übungen gehört das gezeichnete Lenkrad dazu, auf der Strecke reicht die Skala.
 */
export class SteerDial {
  readonly root: SVGSVGElement;
  private readonly hand: SVGGElement;
  private readonly marker: SVGGElement;

  constructor(showGuide: boolean, withWheel: boolean) {
    const point = (deg: number, r: number) => `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`;
    const ticks = [-1, -0.5, 0, 0.5, 1].map((at) =>
      svg('path', { d: `M${point(at * SWEEP, R)}L${point(at * SWEEP, at === 0 ? 100 : 93)}`, class: at === 0 ? 'tick centre' : 'tick' }),
    );
    const wheel = withWheel && [
      svg('circle', { r: 57, class: 'foam' }),
      svg('circle', { r: 38, class: 'hub' }),
      ...[0, 72, 144, 216, 288].map((a) => svg('rect', { x: -4.5, y: -42, width: 9, height: 32, rx: 2, class: 'spoke', transform: `rotate(${a})` })),
      svg('circle', { r: 11, class: 'spoke' }),
    ];
    this.hand = svg('g', {}, ...(wheel || []), svg('rect', withWheel ? { x: -5, y: -78, width: 10, height: 24, class: 'needle' } : { x: -4.5, y: -80, width: 9, height: 32, class: 'needle' }));
    this.marker = svg('g', { class: 'guide' }, svg('path', { d: 'M0 -86 L12 -108 H-12 Z' }));
    this.root = svg(
      'svg',
      { viewBox: withWheel ? '-110 -112 220 172' : '-96 -112 192 82', class: 'dial', role: 'img', 'aria-label': t.hud.wheel },
      svg('path', { d: `M${point(-SWEEP, R)}A${R} ${R} 0 0 1 ${point(SWEEP, R)}`, class: 'scale' }),
      ...ticks,
      showGuide ? this.marker : null,
      this.hand,
    );
  }

  update(steer: number, guide: number): void {
    this.hand.setAttribute('transform', `rotate(${(steer * SWEEP).toFixed(1)})`);
    this.marker.setAttribute('transform', `rotate(${(guide * SWEEP).toFixed(1)})`);
  }
}
