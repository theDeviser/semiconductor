/** Nothing behind the curtain may wait for ever. Everything that can hang on somebody's computer goes through here. */
export class Late extends Error { constructor(readonly what: string) { super(`${what} took too long`); } }

/** The answer, or a `Late` when it takes longer than this many seconds. */
export function within<T>(job: Promise<T>, secs: number, what: string): Promise<T> {
  return new Promise((yes, no) => {
    const late = setTimeout(() => no(new Late(what)), secs * 1000);
    job.then((x) => { clearTimeout(late); yes(x); }, (e) => { clearTimeout(late); no(e); });
  });
}

/** Fetches a file. A slow line may take as long as it needs, but when nothing at all arrives for `still` seconds it asks again. */
export async function steady(url: string, still = 12, tries = 3): Promise<ArrayBuffer> {
  for (let i = 1; ; i++) {
    const stop = new AbortController();
    try {
      const r = await within(fetch(url, { signal: stop.signal }), still, url);
      if (!r.ok) throw new Error(`${r.status} for ${url}`);
      if (!r.body) return await within(r.arrayBuffer(), still * 4, url);
      const reader = r.body.getReader(), bits: Uint8Array[] = []; let size = 0;
      for (;;) { const { done, value } = await within(reader.read(), still, url); if (done) break; bits.push(value); size += value.length; }
      const all = new Uint8Array(size); let at = 0;
      for (const b of bits) { all.set(b, at); at += b.length; }
      return all.buffer;
    } catch (e) {
      stop.abort();
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 250 * 2 ** i));
    }
  }
}
export const steadyJson = async (url: string): Promise<any> => JSON.parse(new TextDecoder().decode(await steady(url)));
