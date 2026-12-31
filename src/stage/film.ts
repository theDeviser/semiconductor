import type { Inst } from '../types';
import type { Seat } from './players';

type V3 = [number, number, number];
/** One shot: where the camera goes from and to, what it looks at, how long its lens is, and what is sharp. */
export interface Shot { name: string; secs: number; pos: [V3, V3]; look: [V3, V3]; fov: [number, number]; /** Distance that is in focus, at the start and the end. 0 keeps everything sharp. */ focus: [number, number] }

const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * The film behind the title: the shots a director would ask for at a concert, worked out from where the players
 * really sit, so that it fits any piece, orchestra and hall.
 */
export function storyboard(seats: Seat[], R: number, house: { pos: V3; look: V3; fov: number }): Shot[] {
  const near = (inst: Inst, n: number) => seats.filter((s) => s.inst === inst).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, n);
  /** Slides past a few players, seen from the front and a little to one side. */
  const close = (name: string, insts: Inst[], n: number, back: number, slide: number, y: [number, number], fov: number, secs = 5.6): Shot | null => {
    const s = insts.map((i) => near(i, n)).find((x) => x.length); if (!s) return null;
    const c = s.reduce((a, p) => [a[0] + p.x / s.length, a[1] + p.y / s.length, a[2] + p.z / s.length] as V3, [0, 0, 0] as V3);
    const t = Math.atan2(-c[0], -c[2]), f = [Math.sin(t), Math.cos(t)], g = [Math.cos(t), -Math.sin(t)];
    const at = (b: number, sd: number, h: number): V3 => [c[0] + f[0] * b + g[0] * sd, c[1] + h, c[2] + f[1] * b + g[1] * sd], look: V3 = [c[0], c[1] + 1.13, c[2]];
    const pos: [V3, V3] = [at(back, -slide, y[0]), at(back * 0.88, slide, y[1])];
    const sharp = (p: V3) => Math.min(...s.map((q) => dist(p, [q.x, q.y + 1.13, q.z]))) - 0.1; // whoever is nearest
    return { name, secs, pos, look: [[look[0] - g[0] * 0.25, look[1], look[2] - g[1] * 0.25], [look[0] + g[0] * 0.25, look[1], look[2] + g[1] * 0.25]], fov: [fov, fov - 1.5], focus: [sharp(pos[0]), sharp(pos[1])] };
  };
  const [hx, hy, hz] = house.pos, list: (Shot | null)[] = [
    { name: 'arrive', secs: 8, pos: [[hx - 1.4, hy + 1.7, hz + 1.5], [hx + 0.4, hy - 0.2, hz * 0.72]], look: [[0, 2.6, -R * 0.5], [0, 1.7, -R * 0.5]], fov: [house.fov - 5, house.fov - 11], focus: [0, 0] },
    { name: 'face', secs: 6.2, pos: [[-0.85, 1.12, -2.15], [0.55, 1.2, -1.95]], look: [[0, 1.72, 0], [0, 1.72, 0]], fov: [43, 40], focus: [2.25, 2.05] },
    close('violins', ['vn1', 'vn2'], 4, 1.95, 0.95, [1.32, 1.5], 37),
    { name: 'shoulder', secs: 7, pos: [[1.05, 2.12, 1.55], [0.72, 2.02, 1.2]], look: [[-0.5, 1.45, -R * 0.45], [-0.35, 1.4, -R * 0.45]], fov: [38, 36], focus: [1.7, R * 0.72] },
    close('brass', ['tpt', 'hn', 'cl', 'vn2'], 4, 2.0, 0.7, [1.45, 1.55], 36),
    { name: 'wing', secs: 6.4, pos: [[-R * 0.92, 1.55, 1.5], [-R * 0.6, 1.85, 2.5]], look: [[0, 1.2, -R * 0.3], [0.2, 1.2, -R * 0.3]], fov: [42, 40], focus: [R * 0.62, R * 0.9] },
    close('cellos', ['vc', 'va'], 3, 1.95, -0.85, [1.05, 1.25], 38),
    { name: 'baton', secs: 5.2, pos: [[2.15, 1.7, -0.7], [1.95, 1.86, -0.25]], look: [[0.2, 1.72, -0.05], [0.15, 1.75, -0.1]], fov: [35, 33], focus: [2.05, 1.85] },
    close('drums', ['timp', 'cym', 'fl', 'va'], 1, 2.5, 0.75, [1.42, 1.3], 36),
    close('basses', ['db', 'vc'], 3, 2.7, 0.9, [1.5, 1.35], 37),
    { name: 'above', secs: 7, pos: [[-1.6, 6.2, 2.2], [1.4, 5.6, 1.6]], look: [[0, 0.7, -R * 0.42], [0, 0.7, -R * 0.42]], fov: [46, 43], focus: [0, 0] },
  ];
  return list.filter((s): s is Shot => !!s);
}
