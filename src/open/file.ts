import { readMidi } from './midi';
import { LIMIT, Unreadable } from './tune';
import type { Tune } from './tune';
import { readXml } from './xml';

/** Reads music out of whatever the person gave us. Goes by what is inside, not by the name. */
export async function readMusic(file: { name: string; size: number; arrayBuffer(): Promise<ArrayBuffer> }): Promise<Tune> {
  if (file.size > LIMIT.bytes) throw new Unreadable('That file is too big to be a score. Look for a MIDI or MusicXML file.');
  const b = new Uint8Array(await file.arrayBuffer());
  if (!b.length) throw new Unreadable('That file is empty.');
  const head = String.fromCharCode(...b.subarray(0, 4)), start = b[0] === 0xff || b[0] === 0xfe ? '<' : new TextDecoder().decode(b.subarray(0, 400)).replace(/^\uFEFF/, '').trimStart();
  let tune: Tune;
  if (head === 'MThd' || head === 'RIFF') tune = readMidi(b);
  else if (head.startsWith('PK')) tune = readXml(words(await unzipScore(b)));
  else if (start[0] === '<') tune = readXml(words(b));
  else if (head === '%PDF') throw new Unreadable('A PDF is a picture of the music, so it can’t be played. Look for the MIDI or MusicXML version.');
  else if (/^ID3|^OggS|^fLaC/.test(head) || b[0] === 0xff) throw new Unreadable('That’s a recording. The orchestra needs the notes: a MIDI or MusicXML file.');
  else throw new Unreadable('Open a MIDI file (.mid) or a MusicXML file (.musicxml, .mxl).');
  tune.title ||= file.name.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80);
  return tune;
}

function words(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  return new TextDecoder().decode(b);
}

/** A .mxl is a zip with the score inside. Unpacks that one file, and no more than a score could need. */
async function unzipScore(b: Uint8Array): Promise<Uint8Array> {
  const v = new DataView(b.buffer, b.byteOffset, b.length), u16 = (i: number) => v.getUint16(i, true), u32 = (i: number) => v.getUint32(i, true);
  const bad = () => new Unreadable('This compressed score is damaged.');
  let end = b.length - 22;
  while (end >= 0 && end > b.length - 66000 && u32(end) !== 0x06054b50) end--;
  if (end < 0 || u32(end) !== 0x06054b50) throw bad();
  const files: { name: string; how: number; size: number; at: number }[] = [];
  try {
    for (let i = u32(end + 16), k = u16(end + 10); k > 0 && u32(i) === 0x02014b50; k--) {
      files.push({ name: new TextDecoder().decode(b.subarray(i + 46, i + 46 + u16(i + 28))), how: u16(i + 10), size: u32(i + 20), at: u32(i + 42) });
      i += 46 + u16(i + 28) + u16(i + 30) + u16(i + 32);
    }
    const open = async (f: (typeof files)[0]) => {
      const from = f.at + 30 + u16(f.at + 26) + u16(f.at + 28), raw = b.subarray(from, from + f.size);
      if (f.how === 0) return raw;
      if (f.how !== 8) throw bad();
      const r = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out: Uint8Array[] = []; let n = 0;
      for (;;) { const x = await r.read(); if (x.done) break; n += x.value.length; if (n > LIMIT.unpacked) { void r.cancel(); throw new Unreadable('That score is too big to open here.'); } out.push(x.value); }
      const all = new Uint8Array(n); n = 0; for (const x of out) { all.set(x, n); n += x.length; } return all;
    };
    const box = files.find((f) => f.name === 'META-INF/container.xml'), said = box && /full-path\s*=\s*["']([^"']+)/.exec(words(await open(box)))?.[1];
    const main = files.find((f) => f.name === said) ?? files.find((f) => /\.(xml|musicxml)$/i.test(f.name) && !f.name.startsWith('META-INF'));
    if (!main) throw new Unreadable('There’s no score inside that file.');
    return await open(main);
  } catch (e) { throw e instanceof Unreadable ? e : bad(); }
}
