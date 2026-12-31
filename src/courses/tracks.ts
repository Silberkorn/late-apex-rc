import { CARPET_HALL } from './carpetHall';
import { CLUB_TRACK } from './clubTrack';
import type { Track } from './track';

export const TRACKS = { club: CLUB_TRACK, hall: CARPET_HALL } satisfies Record<string, Track>;
export type TrackId = keyof typeof TRACKS;
export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];
