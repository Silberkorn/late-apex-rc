import { ASPHALT, GRASS } from '../sim/car';
import type { Track } from './track';

export const CLUB_TRACK: Track = {
  id: 'club',
  width: 3.4,
  waypoints: [
    { x: 21, y: 2 },
    { x: 37, y: 2, r: 2.6 },
    { x: 37, y: 7.4, r: 2.6 },
    { x: 22, y: 7.4, r: 4 },
    { x: 16.5, y: 14, r: 2.3 },
    { x: 37, y: 14, r: 2.9 },
    { x: 37, y: 20, r: 2.9 },
    { x: 3, y: 20, r: 4.2 },
    { x: 3, y: 12.5, r: 3 },
    { x: 7.5, y: 8, r: 3 },
    { x: 7.5, y: 2, r: 2.8 },
  ],
  cornerIds: ['hairpin', 'kink', 'infield', 'top', 'fastLeft', 'chicaneLeft', 'chicaneRight', 'final'],
  stand: { x: 20, y: -4.5, height: 3.4 },
  cars: ['stock', 'club', 'monsterVan'],
  surface: ASPHALT,
  outside: GRASS,
};
