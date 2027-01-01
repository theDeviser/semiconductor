/** How a film is cut. Everything here is worked out beforehand, so that the same performance always gives the same film. */
export type Style = 'concert' | 'cinematic' | 'quick';
/** What fills the picture: the hall, you, or both. */
export type Layout = 'both' | 'stage' | 'me';
/** One shot. `view` is a place in the hall, `shot` a moving close-up from the stage's own storyboard. */
export interface Cut { at: number; secs: number; layout: Layout; view?: 'podium' | 'desk' | 'wing' | 'gallery'; shot?: string; /** How near your own picture is, at the start and the end. */ zoom: [number, number]; /** Seconds in which the last picture melts into this one. */ fade: number }
type Look = Pick<Cut, 'layout' | 'view' | 'shot'> & { zoom?: [number, number] };

const ME: Look = { layout: 'me', zoom: [1, 1.1] }, NEAR: Look = { layout: 'me', zoom: [1.3, 1.36] };
const close = (shot: string, layout: Layout = 'stage'): Look => ({ layout, shot });
const from = (view: NonNullable<Cut['view']>, layout: Layout = 'both'): Look => ({ layout, view });

const PLANS: Record<Style, { /** seconds a shot lasts in a short film and in a whole one */ every: [number, number]; fade: number; list: Look[]; best?: Look[] }> = {
  concert: { every: [6.5, 11], fade: 0.9, list: [from('podium'), from('gallery'), from('desk'), from('podium'), from('wing')] },
  cinematic: {
    every: [3.3, 6], fade: 0.45,
    best: [close('shoulder'), ME, close('violins'), close('face')],
    list: [close('arrive'), ME, close('violins'), close('face'), close('brass'), NEAR, close('shoulder'), close('cellos'), close('above'), ME, close('baton'), close('drums'), close('wing'), NEAR, close('basses')],
  },
  quick: { every: [1.5, 2.2], fade: 0, list: [close('face'), ME, close('violins'), from('podium'), NEAR, close('brass'), close('baton'), from('gallery'), ME, close('cellos'), close('shoulder'), NEAR, from('desk'), close('drums')] },
};
/** No shot is ever shorter than this. Cuts that come faster would flicker. */
export const SHORTEST = 1.2;

/**
 * The cuts of the music, in seconds from its start. They wait for a beat of yours, if one is near.
 * @param beats when your beats fell, on the same clock
 */
export function cutting(style: Style, music: number, whole: boolean, me: boolean, beats: number[]): Cut[] {
  const plan = PLANS[style], every = plan.every[whole ? 1 : 0], list = ((!whole && plan.best) || plan.list).filter((l) => me || l.layout !== 'me'), out: Cut[] = [];
  const reach = Math.min(0.7, every * 0.3), last = music - Math.max(SHORTEST, every * 0.5);
  for (let t = 0, i = 0; ; i++) {
    const { layout, zoom = [1, 1], ...rest } = list[i % list.length];
    out.push({ at: t, secs: 0, layout: me ? layout : 'stage', zoom, fade: i ? plan.fade : 0, ...rest });
    const want = t + every; if (want > last) break;
    const beat = beats.filter((b) => Math.abs(b - want) <= reach).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
    t = Math.max(t + SHORTEST, beat ?? want);
  }
  out.forEach((c, i) => { c.secs = (out[i + 1]?.at ?? music) - c.at; });
  return out;
}
