import type { Path } from '../core/path';
import { buildTrackCenter, type Track } from '../courses/track';
import type { Circuit } from '../session/raceSession';
import { CLAY } from '../sim/car';
import { applySteering, type Epa } from '../input/epa';
import { t } from '../i18n';
import { h, svg } from './dom';

const d = (path: Path): string =>
  path.points
    .filter((_, i) => i % 2 === 0 || i === path.points.length - 1)
    .map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`)
    .join('') + (path.closed ? 'Z' : '');

function viewBox(path: Path, margin: number, square = false): string {
  const xs = path.points.map((p) => p.x);
  const ys = path.points.map((p) => -p.y);
  let [x, y] = [Math.min(...xs), Math.min(...ys)];
  let [w, height] = [Math.max(...xs) - x, Math.max(...ys) - y];
  if (square) {
    const size = Math.max(w, height);
    x -= (size - w) / 2;
    y -= (size - height) / 2;
    w = height = size;
  }
  return `${x - margin} ${y - margin} ${w + 2 * margin} ${height + 2 * margin}`;
}

/** Weg einer Übung als aufgemalter Fahrbahnpfeil */
export function lessonArrow(path: Path): SVGSVGElement {
  // Rundkurse enden mit dem Pfeil dort, wo sie anfangen.
  const end = path.closed ? path.points[0]! : path.points[path.points.length - 1]!;
  return svg(
    'svg',
    { viewBox: viewBox(path, 1.6, true), class: 'arrow', 'aria-hidden': 'true' },
    svg('path', { d: d(path), fill: 'none', stroke: 'currentColor', 'stroke-width': 0.75, 'stroke-linejoin': 'round' }),
    svg('path', { d: 'M1.5 0 L-0.3 1.1 L-0.3 -1.1 Z', fill: 'currentColor', transform: `translate(${end.x} ${-end.y}) rotate(${(-end.heading * 180) / Math.PI})` }),
  );
}

/** Bremsübung: Pfeil geradeaus bis in die Box */
export const brakeArrow = (): SVGSVGElement =>
  svg(
    'svg',
    { viewBox: '0 0 20 20', class: 'arrow', 'aria-hidden': 'true' },
    svg('path', { d: 'M10 19.5V6.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 0.9 }),
    svg('path', { d: 'M10 4.2 L11.4 6.8 L8.6 6.8 Z', fill: 'currentColor' }),
    svg('path', { d: 'M6 1.5H14V8.5H6Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 0.6 }),
    svg('path', { d: 'M5.5 13.5H14.5', stroke: 'var(--is-light)', 'stroke-width': 1.1 }),
  );

const barrierPaths = (track: Track) =>
  (track.barriers ?? []).map((line) => svg('path', { d: `M${line.map((p) => `${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`).join('L')}`, class: 'map-barrier' }));

/** Kleiner Plan ohne Kurvennummern für die Auswahl */
export function trackSketch(track: Track): SVGSVGElement {
  const center = buildTrackCenter(track);
  const start = center.at(0);
  return svg(
    'svg',
    { viewBox: viewBox(center, 2.5), class: track.surface === CLAY ? 'track-sketch clay' : 'track-sketch', 'aria-hidden': 'true' },
    svg('path', { d: d(center), class: 'map-road', 'stroke-width': track.barriers ? 1.9 : track.width }),
    ...barrierPaths(track),
    svg('path', { d: 'M0 -1V1', class: 'map-start', transform: `translate(${start.x} ${-start.y}) rotate(${(-start.heading * 180) / Math.PI})` }),
  );
}

/** `marked`: Kurve, um die es als Nächstes geht */
export function trackMap(circuit: Circuit, marked?: number): SVGSVGElement {
  const { center, corners, line, track } = circuit;
  return svg(
    'svg',
    { viewBox: viewBox(center, 3), class: 'track-map', role: 'img', 'aria-label': t.race.map },
    svg('path', { d: d(center), class: 'map-road', 'stroke-width': track.barriers ? 1.9 : track.width }),
    ...barrierPaths(track),
    svg('path', { d: d(line), class: 'map-line' }),
    ...corners.map((c, i) => {
      const span = line.wrapS(c.sExit - c.sEntry);
      const p = line.offsetPoint(c.sEntry + span / 2, 0);
      return svg(
        'g',
        { class: i === marked ? 'map-corner marked' : 'map-corner', 'data-corner': i, transform: `translate(${p.x} ${-p.y})` },
        svg('circle', { r: 1.35 }),
        svg('text', { 'text-anchor': 'middle', dy: 0.65 }, String(i + 1)),
      );
    }),
  );
}

export const globe = (): SVGSVGElement =>
  svg('svg', { viewBox: '-12 -12 24 24', class: 'globe', 'aria-hidden': 'true' }, svg('path', { d: 'M-10 0A10 10 0 1 1 10 0A10 10 0 1 1 -10 0M-10 0H10M0 -10A5 10 0 0 1 0 10A5 10 0 0 1 0 -10', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }));

export function stars(count: number, className = 'stars'): HTMLElement {
  return h(
    'span',
    { class: className, role: 'img', 'aria-label': t.common.stars(count) },
    ...[0, 1, 2].map((i) =>
      svg('svg', { viewBox: '0 0 24 24', class: i < count ? 'star on' : 'star' }, svg('path', { d: 'M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z' })),
    ),
  );
}

/** Blaues Gebotsschild wie im Straßenverkehr; auch ohne Lesen verständlich. */
export function directionSign(direction: 'left' | 'right' | 'straight'): SVGSVGElement {
  const angle = { left: -90, right: 90, straight: 0 }[direction];
  return svg(
    'svg',
    { viewBox: '-50 -50 100 100', class: `direction ${direction}`, 'aria-hidden': 'true' },
    svg('circle', { r: 48, class: 'sign-edge' }),
    svg('circle', { r: 44, class: 'sign-face' }),
    svg('path', { d: 'M0 -31 L22 -7 H8.5 V30 H-8.5 V-7 H-22 Z', fill: '#fff', transform: `rotate(${angle})` }),
  );
}

/** Kennlinie der Lenkung: Lenkrad nach rechts, Einschlag nach oben; der Punkt folgt dem Lenkrad. */
export function expoGraph(): { root: SVGSVGElement; draw(expo: number, epa: Epa): void; point(wheel: number, steer: number): void } {
  const curve = svg('path', { class: 'expo-curve' });
  const dot = svg('circle', { r: 5, class: 'expo-dot' });
  const label = (x: number, y: number, text: string, anchor: string) => svg('text', { x, y, 'text-anchor': anchor }, text);
  const root = svg(
    'svg',
    { viewBox: '-118 -118 236 250', class: 'expo-graph', role: 'img', 'aria-label': t.expo.graph },
    svg('path', { d: 'M-100 -100H100V100H-100Z', class: 'expo-frame' }),
    svg('path', { d: 'M-100 0H100M0 -100V100', class: 'expo-axis' }),
    svg('path', { d: 'M-100 100L100 -100', class: 'expo-linear' }),
    curve,
    dot,
    label(-100, 118, t.expo.wheelLeft, 'start'),
    label(100, 118, t.expo.wheelRight, 'end'),
    label(-94, -86, t.expo.tyresRight, 'start'),
    label(94, 92, t.expo.tyresLeft, 'end'),
  );
  return {
    root,
    draw(expo, epa) {
      const points = Array.from({ length: 41 }, (_, i) => i / 20 - 1);
      curve.setAttribute('d', points.map((x, i) => `${i ? 'L' : 'M'}${(x * 100).toFixed(1)} ${(-applySteering(x, expo, epa) * 100).toFixed(1)}`).join(''));
    },
    point(wheel, steer) {
      dot.setAttribute('cx', (wheel * 100).toFixed(1));
      dot.setAttribute('cy', (-steer * 100).toFixed(1));
    },
  };
}
