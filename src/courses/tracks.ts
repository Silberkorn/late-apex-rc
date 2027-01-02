import { CARPET_OFFROAD } from './carpetOffroad';
import { CARPET_HALL } from './carpetHall';
import { CLAY_TRACK } from './clayTrack';
import { CLUB_TRACK } from './clubTrack';
import { HANGAR } from './hangar';
import { SPORTS_HALL } from './sportsHall';
import type { Track } from './track';

export const TRACKS = { club: CLUB_TRACK, hall: CARPET_HALL, carpetOffroad: CARPET_OFFROAD, clay: CLAY_TRACK, arena: SPORTS_HALL, hangar: HANGAR } satisfies Record<string, Track>;
export type TrackId = keyof typeof TRACKS;
export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];

/** Unter diesem Namen steht die Bestzeit eines Autos auf einer Strecke. */
export function lapKey(track: string, car: string): string {
  const { layout }: Track = TRACKS[track as TrackId];
  return `${track}${layout ? `@${layout}` : ''}/${car}`;
}
