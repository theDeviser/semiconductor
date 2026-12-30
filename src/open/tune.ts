/** Music as it comes out of somebody's file, before our players get it. Times are in quarter notes. */
export interface RawNote { t: number; d: number; pitch: number; v: number; art: 'sus' | 'stac' | 'pizz' | 'trem'; slur: boolean; /** Fermata over it. */ held?: boolean }
export interface RawPart { name: string; /** General MIDI sound, if the file says. */ program: number | null; drums: boolean; notes: RawNote[] }
export interface Tune {
  title: string; composer: string;
  /** Notes were written by a person as notation, not recorded or guessed. */
  printed: boolean;
  parts: RawPart[];
  /** Quarter notes a minute from a place on. */
  tempo: { t: number; bpm: number }[];
  sigs: { t: number; beats: number; unit: number }[];
  /** Bars exactly as printed, when the file has them. */
  bars?: { t: number; beats: number; unit: number }[];
  key: { fifths: number; minor: boolean } | null;
  length: number;
}

/** Something wrong that the person can do something about. The message is shown as it is. */
export class Unreadable extends Error {}

export const LIMIT = { bytes: 12e6, unpacked: 60e6, notes: 60000 };
