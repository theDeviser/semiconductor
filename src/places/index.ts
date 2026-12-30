import type { Ask, Hall } from './kit';

export type PlaceId = 'wooden' | 'golden' | 'stone';
export interface PlaceInfo { id: PlaceId; name: string; line: string; after?: string }

/** Three places to conduct in. Two are inspired by real ones. None is a copy. */
export const PLACES: PlaceInfo[] = [
  { id: 'wooden', name: 'The wooden hall', line: 'Modern, warm, with an organ' },
  { id: 'golden', name: 'The golden hall', line: 'Inspired by the Musikverein, Vienna' },
  { id: 'stone', name: 'The stone theatre', line: 'Inspired by Epidaurus, Greece' },
];

export type Build = (ask: Ask) => Hall;
/** Only the place that was chosen is ever downloaded. */
export const loadPlace = async (id: PlaceId): Promise<Build> =>
  (await (id === 'golden' ? import('./golden') : id === 'stone' ? import('./stone') : import('./wooden'))).default;
