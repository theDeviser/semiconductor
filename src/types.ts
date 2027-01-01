export type Inst =
  | 'vn1' | 'vn2' | 'svn' | 'va' | 'vc' | 'db'
  | 'fl' | 'picc' | 'ob' | 'cl' | 'bn'
  | 'hn' | 'tpt' | 'tbn' | 'tba'
  | 'timp' | 'cym' | 'bd' | 'tri' | 'harp' | 'hpsi';

export type Group = 'high strings' | 'low strings' | 'woodwinds' | 'brass' | 'percussion' | 'harp';

export const GROUP: Record<Inst, Group> = {
  vn1: 'high strings', vn2: 'high strings', svn: 'high strings', va: 'low strings', vc: 'low strings', db: 'low strings',
  fl: 'woodwinds', picc: 'woodwinds', ob: 'woodwinds', cl: 'woodwinds', bn: 'woodwinds',
  hn: 'brass', tpt: 'brass', tbn: 'brass', tba: 'brass',
  timp: 'percussion', cym: 'percussion', bd: 'percussion', tri: 'percussion', harp: 'harp', hpsi: 'low strings',
};

export const NAME: Record<Inst, string> = {
  vn1: 'first violins', vn2: 'second violins', svn: 'solo violin', va: 'violas', vc: 'cellos', db: 'basses',
  fl: 'flutes', picc: 'piccolo', ob: 'oboes', cl: 'clarinets', bn: 'bassoons', hn: 'horns', tpt: 'trumpets', tbn: 'trombones', tba: 'tuba',
  timp: 'timpani', cym: 'cymbals', bd: 'bass drum', tri: 'triangle', harp: 'harp', hpsi: 'harpsichord',
};

/** One written note. Times are in quarter notes from the start of the cut. */
export interface Note {
  t: number;
  d: number;
  pitch: number;
  /** Printed loudness, 0..1. */
  v: number;
  art: 'sus' | 'stac' | 'pizz' | 'trem';
  /** Carries on from the note before without a new bow or breath. */
  slur: boolean;
  /** Which player of the section, or 9 for all of them. */
  desk: number;
}

export interface Part { inst: Inst; notes: Note[] }

export interface PieceInfo {
  id: string; composer: string; title: string; part: string; year: number;
  bpm: number; pulse: number; inbar: number; tonic: string; mode: 'major' | 'minor';
  mood: string; note: string; credit: string; licence: string; seconds: number; /** Music to play for somebody. */ romantic?: boolean;
}

export interface Score extends PieceInfo {
  /** Opened from a file that holds real notation. */
  printed?: boolean;
  length: number;
  bars: { t: number; beats: number; unit: number }[];
  tempo: { t: number; f: number }[];
  /** Fermatas: where they begin and where the held note ends on paper. */
  holds: { t: number; end: number }[];
  cues: { t: number; group: Group }[];
  parts: Part[];
}

export type SizeId = 0 | 1 | 2 | 3;
export const SIZES = [
  { name: 'Chamber', line: 'One player to a part' },
  { name: 'Small orchestra', line: 'A theatre pit' },
  { name: 'Classical', line: 'As Mozart knew it' },
  { name: 'Full symphony', line: 'Everyone' },
] as const;

/** Where one hand is, in shoulder widths from the chest. x grows to the right as you see yourself, y grows upward. */
export interface Hand { x: number; y: number; seen: boolean }

export interface Frame {
  /** Seconds, on the audio clock. */
  t: number;
  left: Hand;
  right: Hand;
  /** How far the whole body has sunk below where it started, in shoulder widths. */
  crouch: number;
  /** Which way the body leans, in shoulder widths. */
  lean: number;
  /** Which way the head looks, from -1 (left) to 1 (right). Only the camera knows. */
  look?: number;
  /** Joints for drawing, same units as the hands. Missing for mouse and keyboard. */
  joints?: Float32Array;
}
