import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { Struck } from '../audio/orchestra';
import type { Frame, Inst, SizeId } from '../types';
import { GROUP } from '../types';
import { ConductorFigure } from './conductor';
import { ConductorDesk } from './desk';
import { block, merge, of, rod, STUFF, turned } from './geometry';
import type { P3 } from './geometry';
import { loadPlace } from '../places';
import type { Build, PlaceId } from '../places';
import type { Hall, Mood } from '../places/kit';
import { Curtain } from './curtain';
import { storyboard } from './film';
import type { Shot } from './film';
import { dice, inHall, lampProbe, makeUniforms } from './light';
import { COLOR, figure, seatPlan } from './players';
import type { Seat } from './players';
import { BEAM_F, BEAM_V, BODY_F, BODY_V, DOT_F, DUST_V, FINISH, GRAIN_V, PETAL_F, PETAL_V, SHAPE_F, SPARK_V } from './shaders';

export type Quality = 'full' | 'balanced' | 'light';
/** Lets the page answer whoever is using it before the work goes on. */
const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const UP = new THREE.Vector3(0, 1, 0);
interface Tier { pixels: number; bloom: boolean; shadows: boolean; haze: boolean; mirror: boolean; grains: number; people: number; dust: number; petals: number; msaa: number; /** Fineness of the bodies, in metres. */ cell: number }
/** What each kind of machine is asked to draw. */
export const TIERS: Record<Quality, Tier> = {
  full: { pixels: 2, bloom: true, shadows: true, haze: true, mirror: true, grains: 300, people: 620, dust: 900, petals: 420, msaa: 4, cell: 0.024 },
  balanced: { pixels: 1.25, bloom: true, shadows: true, haze: false, mirror: true, grains: 160, people: 380, dust: 400, petals: 260, msaa: 0, cell: 0.028 },
  light: { pixels: 1.25, bloom: false, shadows: false, haze: false, mirror: true, grains: 90, people: 200, dust: 160, petals: 160, msaa: 0, cell: 0.036 },
};

/** Is the processor standing in for the graphics card? Windows does that when hardware acceleration is off or the driver is blocked. */
export const SOFT = /swiftshader|basic render|llvmpipe|softpipe|software/i;
function drawnByHand(g: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const e = g.getExtension('WEBGL_debug_renderer_info');
  return SOFT.test(String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)));
}

/** For a processor that draws by itself: everybody is there, and nothing that only shines. */
const BARE: Tier = { ...TIERS.light, pixels: 0.5, mirror: false, grains: 24, people: 60, dust: 20, petals: 60, cell: 0.06 };

export type View = 'house' | 'setup' | 'podium' | 'curtain' | 'desk' | 'wing' | 'gallery' | 'bow' | 'film';
export interface Now { level: number; aim: number; pull: number; next: number; guide: number; loud: number; frame: Frame | null }

type Lamp = 0 | 1 | 2 | 3 | 4 | 5 | 6;
const LAMP: Record<Inst, Lamp> = { vn1: 0, svn: 0, vn2: 1, va: 2, vc: 2, db: 3, fl: 4, picc: 4, ob: 4, cl: 4, bn: 4, hn: 5, tpt: 5, tbn: 5, tba: 5, timp: 6, cym: 6, bd: 6, tri: 6, harp: 6, hpsi: 2 };
const BEAM: Record<string, number> = { 'high strings': 0, 'low strings': 1, woodwinds: 2, brass: 3, percussion: 4, harp: 4 };
const BOWED = new Set<Inst>(['vn1', 'vn2', 'svn', 'va', 'vc', 'db']);
const STRUCK = new Set<Inst>(['timp', 'bd', 'tri', 'harp', 'hpsi']);
const SPARKS = 900, ROSES = 44;
const HUES = [0.085, 0.62, 0.12, 0.7, 0.045, 0.5, 0.8, 0.1, 0.92, 0.03, 0.56, 0.15];

/** Lights that would change more often than this many seconds apart are smoothed over. */
const CALM_GAP = 0.42;
interface Player { seat: Seat; amp: number; until: number; way: number; pace: number; art: string; since: number; gap: number; from: number }

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 260);
  readonly you: ConductorFigure;
  /** Which way you look, from -1 (left) to 1 (right), and how far your view has turned, in radians. */
  gaze = 0; turned = 0; private turning = 0;
  /** Whose eyes the performance is seen through: from behind the conductor, or the conductor's own. */
  eyes: 'behind' | 'own' = 'behind';
  readonly desk: ConductorDesk;
  /** A second figure that shows the moves during practice. */
  readonly teacher: ConductorFigure;
  lesson: Frame | null = null;
  /** While you watch yourself, the camera stays outside. */
  replaying = false;
  view: View = 'house';
  /** Fades the whole picture, 0 dark .. 1 lit. */
  light = 1;
  fps = 60;
  quality: Quality;
  /** The processor draws, because the browser has no graphics card to use. */
  soft = false;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The velvet in front of it all. */
  readonly curtainCloth = new Curtain();
  private scene = new THREE.Scene();
  private u = makeUniforms();
  private tier: Tier;
  private composer: EffectComposer | null = null;
  private finish: ShaderPass | null = null;
  private glare: UnrealBloomPass | null = null;
  private hall!: Hall;
  private build!: Build;
  private mood!: Mood;
  place: PlaceId | null = null;
  private sky = new THREE.HemisphereLight(0x55638f, 0x3a1a0c, 0.16);
  private band = new THREE.Group();
  private bandOwn: { dispose(): void }[] = [];
  private players: Player[] = [];
  private byInst = new Map<Inst, Player[]>();
  private data = new Float32Array(4);
  private tex!: THREE.DataTexture;
  private queue: { when: number; n: Struck }[] = [];
  private lamps = Array.from({ length: 7 }, () => ({ p: new THREE.Vector3(), c: new THREE.Color(), n: 0, e: 0 }));
  private spark!: { from: THREE.InstancedBufferAttribute | THREE.BufferAttribute; how: THREE.BufferAttribute; color: THREE.BufferAttribute; next: number };
  private beams!: { mesh: THREE.Mesh; spot: THREE.InstancedBufferAttribute; at: THREE.Vector4[]; c: THREE.Vector3[]; power: number[] };
  private dust!: THREE.Points;
  private petals!: THREE.Mesh;
  private roses!: THREE.InstancedMesh;
  private rose: { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3; when: number; down: boolean }[] = [];
  private key: THREE.SpotLight;
  private keyPower = 100;
  private t = 0;
  private gatherAt = 0;
  private beatNo = 0;
  private standing = 0;
  private stand = 0;
  private joy = 0;
  private joyGoal = 0;
  private houseLight = 1;
  private houseGoal = 1;
  private tint = new THREE.Color(0xffb070);
  private flight: { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; t0: number; secs: number } | null = null;
  private look = new THREE.Vector3(0, 1.5, -4);
  private follow = { loud: 0, aim: 0 };
  private slow = 0;
  private watched = 0;
  private lift = { value: 0 };

  constructor(readonly canvas: HTMLCanvasElement, quality?: Quality) {
    const small = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    this.quality = quality ?? (small ? 'light' : 'full');
    this.tier = { ...TIERS[this.quality] };
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.tier.bloom, powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking would make the page wait for the graphics card
    // without a graphics card the processor draws every dot, so it gets the simplest hall from the start
    if (!quality && drawnByHand(this.renderer.getContext())) { this.soft = true; this.quality = 'light'; this.tier = { ...BARE }; }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.tier.bloom ? 1.22 : 1.02;
    this.renderer.shadowMap.enabled = this.tier.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new THREE.Color(0x050304);
    this.scene.environmentIntensity = 0.55;

    this.key = new THREE.SpotLight(0xffd2a0, 260, 0, 0.72, 0.75, 1.7);
    this.key.castShadow = this.tier.shadows;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.03; this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 3; this.key.shadow.camera.far = 40;
    this.scene.add(this.key, this.key.target, this.sky, this.band);

    this.you = new ConductorFigure(this.quality === 'light' ? 30 : 48);
    this.teacher = new ConductorFigure(this.quality === 'light' ? 26 : 40);
    this.teacher.own = new THREE.Color(0x8fc4ff);
    this.desk = new ConductorDesk(this.u);
    this.scene.add(this.you.group, this.teacher.group, this.desk.group, this.curtainCloth.group);
    this.makeAir();
    this.resize(); this.watchCard();
    addEventListener('resize', () => this.resize());
  }

  /** How much of the screen the open score covers. The players move up to stay in sight above it. */
  shelf = 0; private shelfNow = 0;
  /** While a clip is filmed, the picture has the size of the film and not of the window. */
  film: [number, number] | null = null;
  resize(): void {
    const [w, h] = this.film ?? [this.canvas.clientWidth || innerWidth, this.canvas.clientHeight || innerHeight];
    const ratio = this.film ? 1 : Math.min(devicePixelRatio || 1, this.tier.pixels);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.tier.bloom) {
      if (!this.composer) {
        const target = new THREE.WebGLRenderTarget(w * ratio, h * ratio, { type: THREE.HalfFloatType, samples: this.tier.msaa, depthTexture: new THREE.DepthTexture(w * ratio, h * ratio) });
        this.composer = new EffectComposer(this.renderer, target);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.42, 0.7, 0.72), sift = bloom.materialHighPassFilter;
        // one stray glint can be thousands of times brighter than all else, and would bloom into a white flash
        const tamed = sift.fragmentShader.replace('0.0, 65504.0', '0.0, 6.0');
        if (tamed === sift.fragmentShader) throw new Error('the bloom shader has changed: the glare limit is gone');
        sift.fragmentShader = tamed;
        this.glare = bloom; this.composer.addPass(bloom);
        this.composer.addPass(new OutputPass());
        this.composer.addPass((this.finish = new ShaderPass(FINISH)));
      }
      this.composer.setPixelRatio(ratio);
      this.composer.setSize(w, h);
    } else if (this.composer) { this.composer.dispose(); this.composer = null; this.finish = null; }
    this.u.uPix.value = (h * ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  /** Dust, beams, sparks, petals and roses: made once and reused for every piece. */
  private makeAir(): void {
    const u = this.u as any, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const at = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1)), c = Array.from({ length: 6 }, () => new THREE.Vector3());
    const shared = { ...u, uBeam: { value: at }, uBeamC: { value: c }, uTop: this.lift };
    // beams
    const cone = new THREE.CylinderGeometry(1, 1, 1, 28, 8, true).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
    g.index = cone.index; g.setAttribute('position', cone.attributes.position);
    const spot = new THREE.InstancedBufferAttribute(new Float32Array(24), 4);
    g.setAttribute('aBeam', spot); g.setAttribute('aWhich', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5]), 1));
    g.instanceCount = 6;
    const beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: BEAM_V, fragmentShader: BEAM_F, side: THREE.FrontSide, defines: this.tier.haze ? { HAZE: 1 } : {}, ...add }));
    beam.frustumCulled = false; beam.renderOrder = 4;
    this.beams = { mesh: beam, spot, at, c, power: [0, 0, 0, 0, 0, 0] };
    // dust
    const rnd = dice(9), n = this.tier.dust, dp = new Float32Array(n * 3), di = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { dp.set([(rnd() - 0.5) * 18, rnd() * 8, (rnd() - 0.7) * 16], i * 3); di.set([rnd(), rnd(), rnd(), rnd()], i * 4); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aInfo', new THREE.BufferAttribute(di, 4));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: DUST_V, fragmentShader: DOT_F, ...add }));
    this.dust.frustumCulled = false; this.dust.renderOrder = 4;
    // sparks
    const sg = new THREE.BufferGeometry(), from = new THREE.BufferAttribute(new Float32Array(SPARKS * 4).fill(-99), 4), how = new THREE.BufferAttribute(new Float32Array(SPARKS * 4).fill(1), 4), color = new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3);
    for (const a of [from, how, color]) a.setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3)); sg.setAttribute('aFrom', from); sg.setAttribute('aHow', how); sg.setAttribute('aColor', color);
    const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPARK_V, fragmentShader: SHAPE_F, ...add }));
    sparks.frustumCulled = false; sparks.renderOrder = 4;
    this.spark = { from, how, color, next: 0 };
    // petals
    const leaf = new THREE.PlaneGeometry(1, 1.25, 3, 3).rotateX(-Math.PI / 2), pg = new THREE.InstancedBufferGeometry(), m = this.tier.petals;
    { const p = leaf.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i); p.setX(i, x * (1 - 0.55 * Math.max(0, z) - 0.25 * Math.max(0, -z))); } }
    pg.index = leaf.index; pg.setAttribute('position', leaf.attributes.position);
    const ps = new Float32Array(m * 4), pc = new Float32Array(m * 3), col = new THREE.Color();
    for (let i = 0; i < m; i++) { ps.set([rnd(), rnd(), rnd(), rnd()], i * 4); col.set([0xd9203c, 0xf04a62, 0xffa7b0, 0xffe0d2][(rnd() * 4) | 0]); pc.set([col.r, col.g, col.b], i * 3); }
    pg.setAttribute('aSeat', new THREE.InstancedBufferAttribute(ps, 4)); pg.setAttribute('aColor', new THREE.InstancedBufferAttribute(pc, 3)); pg.instanceCount = m;
    this.petals = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: { ...u, uFall: { value: 1e9 } }, vertexShader: PETAL_V, fragmentShader: PETAL_F, side: THREE.DoubleSide }));
    this.petals.frustumCulled = false; this.petals.visible = false;
    // roses
    const bits = [of(rod([0, -0.42, 0], [0, 0, 0], 0.006, 0.007, 6), { color: 0x2f5a26, rough: 0.7, metal: 0 }), of(turned([[0.006, 0], [0.03, 0.012], [0.02, 0.03]], [0, -0.01, 0], [0, 1, 0], 8), { color: 0x35682b, rough: 0.7, metal: 0 })];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, r = 0.007 + i * 0.0032, h = 0.075 - i * 0.0022, p = new THREE.SphereGeometry(0.03 + i * 0.0014, 7, 5, -0.9, 1.8, 0.5, 1.5);
      p.scale(1, h / 0.05, 1).rotateX(i * 0.035).translate(0, 0.028, r - 0.022).rotateY(a);
      bits.push(of(p, { color: i % 3 ? 0xc4122e : 0xe0304a, rough: 0.55, metal: 0 }));
    }
    const rg = merge(bits); rg.scale(1.35, 1.35, 1.35);
    rg.setAttribute('aSeat', new THREE.InstancedBufferAttribute(new Float32Array(ROSES * 2), 2));
    this.roses = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 1.6 }), ROSES);
    this.roses.count = 0; this.roses.frustumCulled = false;
    this.scene.add(beam, this.dust, sparks, this.petals, this.roses);
  }

  /** Fetches a place. Call setOrchestra afterwards to raise it. */
  async setPlace(id: PlaceId): Promise<void> { this.build = await loadPlace(id); this.place = id; }

  /** Nothing is drawn while this is above 0, and the last picture stays. */
  private warming = 0; private last = 0;
  /** Lets the graphics card prepare everything by itself, so that the page stays quick meanwhile. Call it after setOrchestra, in the dark. */
  async warm(): Promise<void> {
    this.warming++;
    try {
      await breathe();
      const was = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(this.composer?.readBuffer ?? null); // what is drawn into decides which programs are needed
      const done = this.renderer.compileAsync(this.scene, this.camera);
      this.renderer.setRenderTarget(was);
      await Promise.race([done, new Promise((r) => setTimeout(r, 8000))]);
    } finally { this.warming--; }
  }

  /** Shapes the players one instrument at a time, with a pause in between, so that setOrchestra finds them ready. */
  async prepare(insts: Inst[]): Promise<void> {
    if (!this.scene.environment) { await breathe(); this.scene.environment = lampProbe(this.renderer); await breathe(); }
    for (const i of new Set(insts)) { figure(i, this.tier.cell); await breathe(); }
  }

  /** Builds the hall and seats the players. Call again for another piece, size or key. */
  setOrchestra(insts: Inst[], size: SizeId): void {
    const { seats, steps } = seatPlan(insts, size), u = this.u;
    if (this.hall) { this.scene.remove(this.hall.group); this.hall.dispose(); }
    this.hall = this.build({ size, seats, steps, u, people: this.tier.people, rich: this.quality !== 'light' });
    const mood = (this.mood = this.hall.mood);
    (this.scene.background as THREE.Color).set(mood.sky);
    this.sky.color.set(mood.hemi[0]); this.sky.groundColor.set(mood.hemi[1]); this.sky.intensity = mood.hemi[2];
    this.scene.add(this.hall.group);
    this.band.clear(); this.bandOwn.forEach((o) => o.dispose()); this.bandOwn = [];
    this.queue = [];
    const own = <T extends { dispose(): void }>(x: T): T => { this.bandOwn.push(x); return x; };

    this.players = seats.map((seat) => ({ seat, amp: 0, until: 0, way: seat.desk % 2 ? 1 : -1, pace: 0, art: 'sus', since: 9, gap: 9, from: 0 }));
    this.byInst.clear();
    for (const p of this.players) { if (!this.byInst.has(p.seat.inst)) this.byInst.set(p.seat.inst, []); this.byInst.get(p.seat.inst)!.push(p); }
    this.data = new Float32Array(seats.length * 4);
    this.tex = own(new THREE.DataTexture(this.data, seats.length, 1, THREE.RGBAFormat, THREE.FloatType));
    this.tex.needsUpdate = true;
    u.uSeats.value = this.tex; u.uCount.value = seats.length;

    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const bodyM = own(new THREE.ShaderMaterial({ uniforms: u as any, vertexShader: BODY_V, fragmentShader: BODY_F }));
    const gearM = own(inHall(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.35, side: THREE.DoubleSide }), u, { gear: true }));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    const place = (s: Seat) => M.compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromAxisAngle(Y, s.turn), one);
    const rnd = dice(3), grain = { p: [] as number[], n: [] as number[], a: [] as number[], c: [] as number[], i: [] as number[], h: [] as number[] };

    let index = 0;
    const order = new Map(this.players.map((p, i) => [p, i]));
    void index;
    for (const [inst, ps] of this.byInst) {
      const f = figure(inst, this.tier.cell), n = ps.length;
      own(f.body); own(f.gear);
      const seat = new Float32Array(n * 2), col = new Float32Array(n * 3);
      const body = own(new THREE.InstancedMesh(f.body, bodyM, n)), gear = own(new THREE.InstancedMesh(f.gear, gearM, n));
      c.set(COLOR[inst]);
      ps.forEach((p, i) => {
        place(p.seat); body.setMatrixAt(i, M); gear.setMatrixAt(i, M);
        seat.set([order.get(p)!, f.standing ? 0 : 1], i * 2);
        const k = 0.88 + rnd() * 0.24; col.set([c.r * k, c.g * k, c.b * k], i * 3);
      });
      for (const g of [f.body, f.gear]) g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seat, 2));
      f.body.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3));
      body.castShadow = gear.castShadow = true; gear.receiveShadow = true;
      body.frustumCulled = gear.frustumCulled = false;
      this.band.add(body, gear);
      // grains sit on the body's surface
      const P = f.body.attributes.position, N = f.body.attributes.normal, A = f.body.attributes.aMove, count = P.count;
      for (const p of ps) for (let i = 0; i < this.tier.grains; i++) {
        const v = (rnd() * count) | 0;
        grain.p.push(P.getX(v), P.getY(v), P.getZ(v)); grain.n.push(N.getX(v), N.getY(v), N.getZ(v)); grain.a.push(A.getX(v), A.getY(v), A.getZ(v));
        grain.c.push(c.r, c.g, c.b); grain.i.push(order.get(p)!, rnd(), p.seat.turn, f.standing ? 0 : 1); grain.h.push(p.seat.x, p.seat.y, p.seat.z);
      }
    }
    const gg = own(new THREE.BufferGeometry()), attr = (k: string, a: number[], s: number) => gg.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    attr('position', grain.p, 3); attr('aNormal', grain.n, 3); attr('aAxis', grain.a, 3); attr('aColor', grain.c, 3); attr('aInfo', grain.i, 4); attr('aHome', grain.h, 3);
    for (const mirror of this.tier.mirror ? [0, 1] : [0]) {
      const m = own(new THREE.ShaderMaterial({ uniforms: { ...(u as any), uMirror: { value: mirror } }, vertexShader: GRAIN_V, fragmentShader: SHAPE_F, ...add, depthTest: !mirror }));
      const pts = new THREE.Points(gg, m); pts.frustumCulled = false; pts.renderOrder = mirror ? 1 : 3; this.band.add(pts);
    }
    this.furnish(seats, own, rnd);

    // where the light comes from
    const beam = this.beams.at.map(() => ({ x: 0, z: 0, y: 0, n: 0, far: 0, c: new THREE.Color(0) }));
    this.lamps.forEach((l) => { l.p.set(0, 0, 0); l.c.setRGB(0, 0, 0); l.n = 0; l.e = 0; });
    for (const { seat: s } of this.players) {
      const l = this.lamps[LAMP[s.inst]]; c.set(COLOR[s.inst]);
      l.p.add(new THREE.Vector3(s.x, s.y + 1.15, s.z)); l.c.add(c); l.n++;
      const b = beam[BEAM[GROUP[s.inst]]]; b.x += s.x; b.z += s.z; b.y += s.y; b.n++; b.c.add(c);
    }
    this.lamps.forEach((l, i) => { if (l.n) { l.p.divideScalar(l.n); l.c.multiplyScalar(1 / l.n); } u.uLampP.value[i].copy(l.n ? l.p : new THREE.Vector3(0, -60, 0)); });
    for (const b of beam) if (b.n) { b.x /= b.n; b.z /= b.n; b.y /= b.n; b.c.multiplyScalar(1 / b.n); }
    for (const { seat: s } of this.players) { const b = beam[BEAM[GROUP[s.inst]]]; b.far = Math.max(b.far, Math.hypot(s.x - b.x, s.z - b.z)); }
    beam.forEach((b, i) => {
      if (i === 5) { this.beams.at[5].set(0, 0.2, 0, 0.85); this.beams.spot.setXYZW(5, 0, 0.2, 0, 0.85); this.beamTint[5].set(0xffe0b0); return; }
      const w = b.n ? Math.min(3.2, b.far + 0.6) : 0; this.beams.at[i].set(b.x, b.y, b.z, Math.max(w, 0.01)); this.beams.spot.setXYZW(i, b.x, b.y, b.z, w); this.beamTint[i].copy(b.c);
    });
    this.beams.spot.needsUpdate = true;
    this.lift.value = this.hall.lampTop;
    this.key.position.set(...mood.keyFrom);
    this.key.target.position.set(0, 0, -this.hall.radius * 0.42);
    this.keyPower = 13 * mood.keyPower * this.key.position.distanceTo(this.key.target.position) ** 1.02;
    this.key.angle = Math.min(0.95, Math.atan2(this.hall.radius * 1.05, this.key.position.distanceTo(this.key.target.position)) + 0.08);
    this.renderer.shadowMap.needsUpdate = true;
    this.gatherAt = this.t; this.shots = [];
    if (this.view === 'film') { this.board(); this.shotNo %= this.shots.length; }
    if (!this.flight) this.snap();
  }
  private beamTint = Array.from({ length: 6 }, () => new THREE.Color());

  /** Chairs, and music stands with a small lamp over the page. */
  private furnish(seats: Seat[], own: <T extends { dispose(): void }>(x: T) => T, rnd: () => number): void {
    const order = new Map(this.players.map((p, i) => [p.seat, i]));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const legs = (xs: P3[]) => xs.map((p) => of(rod([p[0] * 1.12, 0, p[2] * 1.12], [p[0], 0.43, p[2]], 0.009, 0.011, 6), STUFF.steel));
    const chair = merge([of(block([0, 0.445, -0.02], [0.4, 0.045, 0.4]), STUFF.velvet), of(block([0, 0.76, -0.225], [0.38, 0.3, 0.035]), STUFF.velvet), of(rod([-0.17, 0.43, -0.2], [-0.17, 0.9, -0.24], 0.01), STUFF.steel), of(rod([0.17, 0.43, -0.2], [0.17, 0.9, -0.24], 0.01), STUFF.steel), ...legs([[0.17, 0, 0.15], [-0.17, 0, 0.15], [0.17, 0, -0.19], [-0.17, 0, -0.19]])]);
    const page = (x: number) => { const g = new THREE.PlaneGeometry(0.2, 0.28, 1, 1).rotateY(x > 0 ? -0.1 : 0.1).translate(x, 0, 0.008); return g; };
    const tilt = (g: THREE.BufferGeometry) => g.rotateX(-0.85).rotateY(Math.PI).translate(0, 0.8, 0);
    const stand = merge([of(rod([0, 0.02, 0], [0, 0.78, 0], 0.011), STUFF.lacquer), ...[0, 2.1, 4.2].map((a) => of(rod([0, 0.12, 0], [Math.sin(a) * 0.22, 0.01, Math.cos(a) * 0.22], 0.008), STUFF.lacquer)), of(tilt(block([0, 0, 0], [0.44, 0.3, 0.012])), STUFF.lacquer), of(tilt(block([0, -0.15, 0.02], [0.44, 0.012, 0.04])), STUFF.lacquer)]);
    const paper = merge([tilt(page(-0.105)), tilt(page(0.105))]);
    const wood = own(inHall(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.u, { prop: true }));
    const ownPaper = own(inHall(new THREE.MeshStandardMaterial({ color: 0xffe9c4, emissive: 0xffb866, emissiveIntensity: 0.24, side: THREE.DoubleSide }), this.u, { prop: true, glow: 1 }));
    const lay = (g: THREE.BufferGeometry, m: THREE.Material, list: { s: Seat; p: P3; turn: number }[], shade: boolean) => {
      const mesh = own(new THREE.InstancedMesh(own(g), m, list.length)), info = new Float32Array(list.length * 2);
      list.forEach((q, i) => { mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...q.p), Q.setFromAxisAngle(Y, q.turn), one)); info.set([order.get(q.s)!, 0], i * 2); });
      g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(info, 2));
      mesh.castShadow = mesh.receiveShadow = shade; mesh.frustumCulled = false; this.band.add(mesh);
    };
    const sits = seats.filter((s) => !['db', 'svn', 'timp', 'cym', 'bd', 'tri'].includes(s.inst));
    lay(chair, wood, sits.map((s) => ({ s, p: [s.x, s.y, s.z], turn: s.turn })), true);
    const reads = seats.filter((s) => !['svn', 'hpsi', 'timp', 'cym'].includes(s.inst)).map((s) => {
      const d = s.inst === 'vc' ? 1.05 : s.inst === 'harp' ? 0.95 : s.inst === 'db' ? 0.95 : 0.85, off = s.inst === 'harp' ? -0.6 : s.inst === 'tbn' ? -0.35 : (rnd() - 0.5) * 0.06, a = s.turn;
      return { s, p: [s.x + Math.sin(a) * d + Math.cos(a) * off, s.y, s.z + Math.cos(a) * d - Math.sin(a) * off] as P3, turn: a };
    });
    lay(stand, wood, reads, true); lay(paper, ownPaper, reads, false);
  }

  /** The key of the piece colours the room. */
  setKey(tonic: number, minor: boolean): void { this.tint.setHSL(HUES[((tonic % 12) + 12) % 12], minor ? 0.62 : 0.78, minor ? 0.5 : 0.62); }

  /** Hearts among the notes, for romantic pieces and for people somebody plays for. */
  love = false;
  strike(n: Struck, delay: number): void { this.queue.push({ when: this.t + Math.max(0, delay), n }); }

  private beatAt = -9;
  beat(strength: number): void {
    const i = this.beatNo++ % 4;
    const gap = this.t - this.beatAt; this.beatAt = this.t;
    this.u.uBeats.value.setComponent(i, this.t);
    // rings that follow each other very fast are fainter
    this.u.uForce.value.setComponent(i, (0.35 + 0.65 * Math.min(1, strength)) * Math.min(1, Math.max(0.2, gap / CALM_GAP) ** 2));
  }

  /** They are pleased, for a moment, and it shows in the light. */
  beam(k: number): void { this.glad = Math.max(this.glad, k); }
  /** They look at each other. */
  glance(secs = 2.4): void { this.glanceTill = this.t + secs; }
  /** Heads turn from their neighbours to you. */
  attentive = false;
  private glad = 0; private glanceTill = -9;

  /** A section you brought in answers with a shower of light. */
  greet(insts: Inst[]): void {
    for (const i of insts) for (const p of this.byInst.get(i) ?? []) {
      p.amp = Math.max(p.amp, 1); p.since = 0; p.until = Math.max(p.until, this.t + 0.5);
      if (this.quality === 'light' && p.seat.desk % 2) continue;
      const s = this.spark, k = s.next++ % SPARKS, c = new THREE.Color(COLOR[i]).lerp(new THREE.Color(0xffe2b0), 0.35);
      s.from.setXYZW(k, p.seat.x + (Math.random() - 0.5) * 0.4, p.seat.y + 1.35, p.seat.z, this.t); s.how.setXYZW(k, 2.4 + Math.random() * 1.6, (this.love && Math.random() < 0.4 ? 5 : 1 + Math.floor(Math.random() * 3)) + Math.random() * 0.99, 1.15, 2 + Math.random() * 1.2); s.color.setXYZ(k, c.r, c.g, c.b);
      s.from.needsUpdate = s.how.needsUpdate = s.color.needsUpdate = true;
    }
    this.beam(0.16);
  }

  /** @param joy 0 a polite hand, 1 a standing ovation */
  curtain(joy: number): void {
    this.standing = 1; this.joyGoal = joy; this.houseGoal = 1.6;
    if (joy > 0.35) { (this.petals.material as THREE.ShaderMaterial).uniforms.uFall.value = this.t + 2.6; this.petals.visible = true; }
    const n = Math.round(ROSES * Math.max(0, joy - 0.15) * 1.18);
    for (let i = 0; i < Math.min(ROSES, n); i++) {
      const T = 1.25 + Math.random() * 0.5, from = new THREE.Vector3((Math.random() - 0.5) * 9, 1 + Math.random() * 2.5, 6 + Math.random() * 5);
      const a = Math.random() * 6.283, r = 0.75 + Math.random() * 1.7, to = new THREE.Vector3(Math.sin(a) * r * 1.4, 0.03, Math.cos(a) * r * 0.75 + 0.6);
      const v = to.clone().sub(from).divideScalar(T); v.y += 0.5 * 9.8 * T;
      this.rose.push({ p: from, v, q: new THREE.Quaternion().random(), spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 9), when: this.t + 1.8 + i * 0.16 + Math.random() * 0.4, down: false });
    }
  }

  reset(): void {
    this.standing = 0; this.joyGoal = 0; this.houseGoal = this.view === 'podium' ? 0.55 : 1; this.rose = []; this.roses.count = 0; this.petals.visible = false;
    this.queue = []; this.lesson = null; this.replaying = false; this.attentive = false; this.glad = 0; this.glanceTill = -9; this.you.facing = 1; this.you.bow = 0;
    for (const p of this.players) { p.amp = 0; p.until = 0; }
  }

  // --- camera -----------------------------------------------------------

  private spot(view: View): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
    const { radius: R, deep, high } = this.hall, tall = Math.max(0, Math.min(1, (1.25 - this.camera.aspect) / 0.75));
    const L = THREE.MathUtils.lerp, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const own = view === 'house' ? this.hall.spots.house : view === 'curtain' ? this.hall.spots.curtain : view === 'gallery' ? this.hall.spots.gallery : undefined;
    if (own) return { pos: v(...own.pos), look: v(...own.look).add(v(0, view === 'house' ? -3.4 * tall : 0, 0)), fov: own.fov + 15 * tall };
    if (view === 'podium' && this.eyes === 'own' && !this.replaying) return { pos: v(0, 1.93, 0.1), look: v(0, L(0.98, 0.86, tall), -R * 0.5), fov: L(62, 80, tall) };
    if (view === 'house') return { pos: v(0, L(3.1, 3.8, tall), deep * 0.62), look: v(0, L(3.0, -1.4, tall), -R * 0.5), fov: L(50, 62, tall) };
    if (view === 'setup') return { pos: v(0, 2.0, L(3.3, 4.2, tall)), look: v(0, 1.45, -2), fov: L(44, 58, tall) };
    if (view === 'curtain') return { pos: v(0, L(2.5, 3.4, tall), L(10.5, 12, tall)), look: v(0, L(1.55, 1.9, tall), -R * 0.4), fov: L(42, 62, tall) };
    // for watching yourself afterwards: from among the players, from the violins' side, and from above
    if (view === 'bow') return { pos: v(0, L(2.05, 2.5, tall), L(5.4, 6.6, tall)), look: v(0, L(1.75, 2.0, tall), -R * 0.3), fov: L(40, 54, tall) };
    if (view === 'desk') return { pos: v(-0.9, 1.75, -Math.min(4.4, R * 0.5)), look: v(0.1, 1.55, 1), fov: L(40, 58, tall) };
    if (view === 'wing') return { pos: v(-R * 0.72, 2.3, 1.7), look: v(R * 0.05, 1.05, -R * 0.24), fov: L(44, 62, tall) };
    if (view === 'gallery') return { pos: v(R * 0.6, high * 0.52, 7), look: v(-0.5, 0.6, -R * 0.32), fov: L(42, 60, tall) };
    return { pos: v(0, L(2.95, 4.6, tall), L(4.5, 6.4, tall)), look: v(0, L(0.95, 0.7, tall), -R * L(0.5, 0.42, tall)), fov: L(50, 66, tall) };
  }

  // --- the film behind the title ----------------------------------------

  private shots: Shot[] = []; private shotNo = 0; private shotAt = 0; private lensNow = 0;
  /** Starts the film, or joins it at another shot. */
  roll(from = 0): void { this.held = 0; this.view = 'film'; this.flight = null; this.houseGoal = 0.55; this.board(); this.shotNo = from % this.shots.length; this.shotAt = this.t; }
  /** One shot of that film by itself, as slow as it has to be. It stays on its last picture. False if nobody sits there. */
  close(name: string, secs: number): boolean {
    this.board(); const no = this.shots.findIndex((s) => s.name === name); if (no < 0) return false;
    this.view = 'film'; this.flight = null; this.houseGoal = 0.55; this.shotNo = no; this.shotAt = this.t; this.held = secs; return true;
  }
  private held = 0;
  get shot(): string { return this.shots[this.shotNo]?.name ?? ''; }
  private board(): void { const h = this.spot('house'); this.shots = storyboard(this.players.map((p) => p.seat), this.hall.radius, { pos: h.pos.toArray(), look: h.look.toArray(), fov: h.fov }); }
  private shoot(): void {
    if (!this.shots.length) this.board();
    let s = this.shots[this.shotNo], k = (this.t - this.shotAt) / (this.held || s.secs);
    if (this.held) k = this.calm ? 0.5 : Math.min(1, k);
    else if (this.calm) { s = this.shots.find((x) => x.name === 'shoulder') ?? s; k = 1; } // one still picture for those who asked for less movement
    else if (k >= 1) { this.shotNo = (this.shotNo + 1) % this.shots.length; this.shotAt = this.t; s = this.shots[this.shotNo]; k = 0; }
    const L = THREE.MathUtils.lerp, e = k * 0.82 + 0.18 * k * k * (3 - 2 * k), tall = Math.max(0, Math.min(1, (1.25 - this.camera.aspect) / 0.75)), t = this.t, m = this.calm ? 0 : 0.012;
    for (const [to, [a, b]] of [[this.camera.position, s.pos], [this.look, s.look]] as const) to.set(L(a[0], b[0], e), L(a[1], b[1], e), L(a[2], b[2], e));
    this.look.x += (Math.sin(t * 1.1) + Math.sin(t * 2.3)) * m; this.look.y += Math.sin(t * 1.7) * m; // held by a person, not a rail
    this.setFov(L(s.fov[0], s.fov[1], e) + 14 * tall);
    const pull = Math.min(1, Math.max(0, (k - 0.35) / 0.35)), f = L(s.focus[0], s.focus[1], s.name === 'shoulder' || s.name === 'wing' ? pull * pull * (3 - 2 * pull) : e);
    this.focus = f; this.lensNow = f && this.sharp ? 1.15 : 0;
  }
  /** The long lens is the first thing to go on a slow machine. */
  private sharp = true;
  private focus = 3; private nearFar = new THREE.Vector2();
  get time(): number { return this.t; }
  /** Moves the picture aside, to leave room for the words. */
  private aside(): [number, number] { return this.view !== 'film' || this.film ? [0, 0] : this.camera.aspect > 1.1 ? [-0.15, 0] : [0, 0.17]; }

  private snap(): void { this.turned = this.turning = 0; if (this.view === 'film') return; const s = this.spot(this.view); this.camera.position.copy(s.pos); this.look.copy(s.look); this.setFov(s.fov); this.camera.lookAt(this.look); }
  /** Turns your own eyes toward the side you look at, and back. It starts and stops gently. */
  private turnHead(dt: number): void {
    const own = this.view === 'podium' && this.eyes === 'own' && !this.replaying && !this.shelf && !this.film && !this.calm;
    const tall = Math.max(0, Math.min(1, (1.25 - this.camera.aspect) / 0.75)), goal = own ? this.gaze * (0.62 + 0.2 * tall) : 0, d = Math.min(dt, 0.05), w = own ? 4.2 : 7;
    this.turning += ((goal - this.turned) * w * w - 2 * w * this.turning) * d; this.turned += this.turning * d;
    if (Math.abs(this.turned) > 1e-4) this.camera.rotateOnWorldAxis(UP, -this.turned);
  }
  private setFov(f: number): void { if (Math.abs(f - this.camera.fov) < 0.01) return; this.camera.fov = f; this.camera.updateProjectionMatrix(); this.u.uPix.value = this.renderer.domElement.height / (2 * Math.tan((f * Math.PI) / 360)); }

  /** Steps into the conductor's own eyes, or back out behind. The music never notices. */
  see(eyes: 'behind' | 'own'): void { if (eyes === this.eyes) return; this.eyes = eyes; if (this.view === 'podium') this.go('podium', 1.1); }

  /** A cut, as in a film. */
  cut(view: View): void { this.go(view, 0); }

  /** Moves to another place along a curve. The walk to the podium passes between the players. */
  go(view: View, secs = 4, scenic = false): void {
    this.view = view;
    this.houseGoal = ['podium', 'wing', 'gallery', 'desk'].includes(view) ? 0.55 : view === 'setup' ? 0.6 : 1;
    if (this.calm || secs <= 0) { this.flight = null; this.snap(); return; }
    const s = this.spot(view), a = this.camera.position.clone(), l = this.look.clone();
    const pos = [a], look = [l];
    if (scenic) {
      pos.push(...this.hall.way.pos.map((p) => new THREE.Vector3(...p))); look.push(...this.hall.way.look.map((p) => new THREE.Vector3(...p)));
    } else if (view === 'curtain') pos.push(new THREE.Vector3(0, 3.7, (a.z + s.pos.z) / 2 + 0.6));
    else if (view === 'podium' && (a.z < 1 || this.eyes === 'own') && secs < 2) pos.push(new THREE.Vector3(0, 2.5, (a.z + s.pos.z) / 2)); // over the shoulder, not through the head
    pos.push(s.pos); look.push(s.look);
    if (look.length < 2) look.unshift(l);
    this.flight = { pos: new THREE.CatmullRomCurve3(pos, false, 'centripetal'), look: new THREE.CatmullRomCurve3(look, false, 'centripetal'), t0: this.t, secs };
  }

  private moveCamera(dt: number, now: Now): void {
    if (this.view === 'film') { this.shoot(); this.camera.lookAt(this.look); return; }
    this.lensNow = 0;
    const s = this.spot(this.view), k = 1 - Math.exp(-dt * 1.1);
    this.follow.loud += (now.loud - this.follow.loud) * (1 - Math.exp(-dt * 0.55));
    this.follow.aim += (now.aim * now.pull - this.follow.aim) * (1 - Math.exp(-dt * 1.6));
    if (this.flight) {
      const x = Math.min(1, (this.t - this.flight.t0) / this.flight.secs), e = x * x * x * (x * (x * 6 - 15) + 10);
      this.flight.pos.getPoint(e, this.camera.position); this.flight.look.getPoint(e, this.look);
      this.setFov(THREE.MathUtils.lerp(this.camera.fov, s.fov, k));
      if (x >= 1) this.flight = null;
    } else {
      const t = this.t, m = this.calm ? 0 : 1, tall = this.camera.aspect < 0.9 ? 2.6 : 1;
      if (this.view === 'house') { s.pos.x += Math.sin(t * 0.09) * this.hall.radius * 0.3 * m; s.pos.y += Math.sin(t * 0.13) * 0.35 * m; s.look.x += Math.sin(t * 0.09 + 0.5) * 0.8 * m; }
      // your own eyes stay still: no drift, no sweeps
      if (this.view === 'podium' && (this.eyes === 'behind' || this.replaying)) {
        // long phrases breathe: a slow drift, a little nearer when the music grows. Left stays left.
        s.pos.x += Math.sin(t * 0.11) * 0.22 * m; s.pos.z += (Math.sin(t * 0.083) * 0.2 - this.follow.loud * 0.75) * m; s.pos.y += (Math.sin(t * 0.07) * 0.1 - this.follow.loud * 0.22) * m;
        s.look.x += this.follow.aim * 0.9 * tall;
      }
      if (this.view === 'curtain') { s.pos.z += Math.min(3.5, Math.max(0, this.t - this.gatherAt) * 0) + Math.sin(t * 0.15) * 0.4 * m; s.pos.x += Math.sin(t * 0.12) * 0.7 * m; }
      const kk = 1 - Math.exp(-dt * 2.2);
      this.camera.position.lerp(s.pos, kk); this.look.lerp(s.look, kk); this.setFov(THREE.MathUtils.lerp(this.camera.fov, s.fov, kk));
    }
    this.camera.lookAt(this.look);
  }

  // --- every frame ------------------------------------------------------

  private land(n: Struck): void {
    const ps = this.byInst.get(n.inst); if (!ps) return;
    const { note } = n, bowed = BOWED.has(n.inst);
    const mine = note.desk === 9 || n.whole ? ps : ps.filter((p) => (bowed ? p.seat.desk % 2 === note.desk % 2 : p.seat.desk === note.desk % ps.length));
    const c = new THREE.Color(COLOR[n.inst]);
    for (const p of mine.length ? mine : ps) {
      p.amp = 0.42 + 0.68 * n.loud; p.art = note.art; if (p.since > 0.03) p.gap = p.since; p.since = 0; p.from = this.t;
      p.until = this.t + (note.art === 'pizz' || note.art === 'stac' ? 0.09 : Math.min(n.seconds, 6));
      if (!note.slur) p.way = -p.way;
      p.pace = Math.min(p.gap < CALM_GAP ? 2.6 : 8, 1.7 / Math.max(0.14, n.seconds)); // quick notes take short bows
      if (n.inst === 'tbn') p.way = ((note.pitch * 5) % 7) / 3 - 1;
    }
    // a spark from someone in the section
    const src = (mine.length ? mine : ps)[(Math.random() * (mine.length || ps.length)) | 0].seat;
    if (Math.random() < 0.35 + 0.65 * n.loud) {
      const s = this.spark, i = s.next++ % SPARKS;
      s.from.setXYZW(i, src.x + (Math.random() - 0.5) * 0.3, src.y + 1.25, src.z + (Math.random() - 0.5) * 0.3, this.t);
      // what rises is the note that was played: long ones are open, quick ones have tails. Some stay sparks
      const heart = this.love && n.loud > 0.42 && Math.random() < 0.16 + 0.2 * n.loud, shape = heart ? 5 : Math.random() < 0.22 ? 0 : n.seconds > 0.85 ? 4 : n.seconds > 0.38 ? 1 : Math.random() < 0.6 ? 2 : 3;
      if (heart) c.set(Math.random() < 0.55 ? 0xffc26e : 0xff5a5f);
      s.how.setXYZW(i, 0.9 + ((note.pitch - 36) / 60) * 3.1, shape + Math.random() * 0.99, 0.35 + 0.75 * n.loud, 1.5 + Math.random() * 1.5 + Math.min(2, n.seconds * 0.6));
      s.color.setXYZ(i, c.r, c.g, c.b);
      s.from.needsUpdate = s.how.needsUpdate = s.color.needsUpdate = true;
    }
    if (GROUP[n.inst] === 'brass' && this.hall.pipes && n.loud > 0.45) {
      const g = this.hall.pipeGlow, mid = (g.length - 1) / 2, k = Math.min(mid, Math.abs(note.pitch - 60) * 0.9 + 1);
      for (const s of [-1, 1]) for (let d = -2; d <= 2; d++) { const i = Math.round(mid + s * k + d); if (i >= 0 && i < g.length) g[i] = Math.max(g[i], n.loud * (1 - Math.abs(d) * 0.28)); }
    }
  }

  update(dt: number, now: Now, favour: (i: Inst) => number): void {
    const ms = performance.now(), real = this.last ? (ms - this.last) / 1000 : dt; this.last = ms; // what really went by, however long a picture took
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const { u, t } = this;
    if (this.queue.length) this.queue = this.queue.filter((q) => { if (q.when > t) return true; if (t - q.when < 0.5) this.land(q.n); return false; });
    const gather = t - this.gatherAt, sum = new Float32Array(7);
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i], o = i * 4, inst = p.seat.inst, d = this.data;
      p.since += dt;
      const held = t < p.until, goal = held ? p.amp * (0.74 + 0.26 * Math.exp(-p.since * 3)) : 0;
      // quick repeated notes hold their glow from one to the next: a flicker faster than three a second can harm people with epilepsy
      const quick = p.gap < CALM_GAP && p.since < p.gap * 1.7;
      d[o] += (goal - d[o]) * (1 - Math.exp(-dt * (goal > d[o] ? (quick ? 12 : 38) : quick ? 0.9 : held ? 5 : 6.5)));
      if (BOWED.has(inst)) {
        if (p.art === 'pizz') d[o + 1] += (-0.8 - d[o + 1]) * (1 - Math.exp(-dt * 6));
        else if (p.art === 'trem' && held) d[o + 1] = 0.35 + Math.sin(t * 44 + i) * 0.16;
        else if (held) d[o + 1] = Math.max(-1, Math.min(1, d[o + 1] + p.way * p.pace * dt));
      } else if (inst === 'tbn') d[o + 1] += (p.way - d[o + 1]) * (1 - Math.exp(-dt * 16));
      else if (inst === 'cym') d[o + 1] = p.since < 6 ? 1 - Math.exp(-p.since * 5) * 0.95 : 1;
      else if (STRUCK.has(inst)) d[o + 1] = p.since < 2 ? p.way * Math.exp(-p.since * 9) : 0;
      d[o + 2] += (favour(inst) - d[o + 2]) * (1 - Math.exp(-dt * 6));
      const wait = 0.15 + Math.hypot(p.seat.x, p.seat.z) * 0.13 + ((i * 0.37) % 0.4);
      d[o + 3] = this.calm ? 1 : Math.max(0, Math.min(1, (gather - wait) / 1.3));
      sum[LAMP[inst]] += d[o];
    }
    if (this.tex) this.tex.needsUpdate = true;
    if (gather > 3.4 && gather - dt <= 3.4) this.renderer.shadowMap.needsUpdate = true;

    this.lamps.forEach((l, i) => {
      const goal = l.n ? (sum[i] / l.n) * Math.min(3, Math.sqrt(l.n)) : 0;
      l.e += (goal - l.e) * (1 - Math.exp(-dt * 9));
      const k = l.e * 1.7 + (l.n ? 0.1 + u.uIdle.value * (0.35 + 0.25 * Math.sin(t * 0.8 - i)) : 0);
      u.uLampC.value[i].set(l.c.r * k, l.c.g * k, l.c.b * k);
    });
    const groupE = [this.lamps[0].e + this.lamps[1].e, this.lamps[2].e + this.lamps[3].e, this.lamps[4].e, this.lamps[5].e, this.lamps[6].e, 0];
    const ask = [favour('vn1'), Math.max(favour('vc'), favour('va')), favour('fl'), favour('hn'), favour('timp'), 0];
    this.beams.c.forEach((c, i) => {
      const w = i === 5 ? 0.42 + now.level * 0.4 : 0.10 + Math.min(0.5, groupE[i] * 0.10) + Math.max(0, ask[i]) * 0.95;
      this.beams.power[i] += (w * (this.beams.at[i].w > 0.02 ? 1 : 0) - this.beams.power[i]) * (1 - Math.exp(-dt * 3.5));
      const q = this.beams.power[i] * (this.mood?.beams ?? 1), b = this.beamTint[i]; c.set((b.r * 0.55 + 0.45) * q, (b.g * 0.55 + 0.34) * q, (b.b * 0.55 + 0.2) * q);
    });

    this.stand += (this.standing - this.stand) * (1 - Math.exp(-dt * 2.2));
    this.glad *= Math.exp(-dt * 0.55);
    this.joy += (Math.max(this.joyGoal, this.glad) - this.joy) * (1 - Math.exp(-dt * 1.3));
    const chat = this.attentive && t > this.glanceTill ? 0 : this.standing ? 0 : 1; u.uChat.value += (chat - u.uChat.value) * (1 - Math.exp(-dt * (chat ? 2 : 4)));
    this.houseLight += (this.houseGoal - this.houseLight) * (1 - Math.exp(-dt * 0.9));
    u.uIdle.value += ((this.view === 'house' ? 1 : 0) - u.uIdle.value) * (1 - Math.exp(-dt * 1.5));
    u.uTime.value = t; u.uStand.value = this.stand; u.uJoy.value = this.joy; u.uHouse.value = this.houseLight; u.uDim.value = this.light;
    u.uLoud.value += (Math.min(1, now.loud) - u.uLoud.value) * (1 - Math.exp(-dt * 3));
    u.uAim.value += (now.aim - u.uAim.value) * (1 - Math.exp(-dt * 6)); u.uPull.value += (now.pull - u.uPull.value) * (1 - Math.exp(-dt * 6));
    u.uNext.value = now.next; u.uGuide.value += (now.guide - u.uGuide.value) * (1 - Math.exp(-dt * 4));
    u.uTint.value.lerp(this.tint, 1 - Math.exp(-dt * 1.2));
    this.scene.environmentIntensity = (0.2 + 0.16 * this.houseLight) * this.light * (this.mood?.env ?? 1);
    this.key.intensity = this.keyPower * (1 + this.joy * 1.6) * this.light;
    this.key.color.set(this.mood?.key ?? 0xffd2a0).lerp(u.uTint.value, 0.18);

    if (this.hall?.pipes) {
      const g = this.hall.pipeGlow, c = new THREE.Color();
      for (let i = 0; i < g.length; i++) { g[i] *= Math.exp(-dt * 0.9); this.hall.pipes.setColorAt(i, c.setRGB(0.7 + g[i] * 1.2, 0.7 + g[i] * 0.75, 0.7 + g[i] * 0.3)); }
      this.hall.pipes.instanceColor!.needsUpdate = true;
    }
    this.hall?.tick?.(t, dt, u.uLoud.value, this.joy);
    this.throwRoses(dt);
    this.moveCamera(dt, now); this.turnHead(dt);
    this.you.first = this.view === 'podium' && this.eyes === 'own' && !this.replaying && Math.hypot(this.camera.position.x, this.camera.position.z) < 0.75;
    // the stand is there for your own eyes; from anywhere else it would only hide you
    this.desk.group.visible = this.view === 'podium' && this.eyes === 'own' && !this.replaying && !this.shelf;
    this.desk.update(dt);
    const shelf = this.view === 'podium' && !this.film ? this.shelf : 0; this.shelfNow += (shelf - this.shelfNow) * (this.calm ? 1 : 1 - Math.exp(-dt * 5));
    const [ax, ay] = this.aside();
    if (this.shelfNow > 0.002 || ax || ay) { const { width: w, height: h } = this.renderer.domElement; this.camera.setViewOffset(w, h, w * ax, h * (this.shelfNow * 0.56 + ay), w, h); } else if (this.camera.view) this.camera.clearViewOffset();
    this.you.tint(u.uTint.value);
    this.camera.updateMatrixWorld();
    this.you.update(now.frame, dt, t, this.camera, now.level);
    const tall = this.camera.aspect < 0.9;
    this.teacher.beside.set(tall ? 0.95 : 1.42, -0.2, tall ? -0.4 : 0.55); this.teacher.glow = 0.8;
    this.teacher.tint(u.uTint.value);
    this.teacher.update(this.lesson, dt, t, this.camera, 0.4);
    this.curtainCloth.update(real, this.camera.aspect);
    // no work for what the curtain hides
    const seen = !this.curtainCloth.shut; for (const g of [this.band, this.hall?.group, this.beams.mesh]) if (g) g.visible = seen;
    if (!seen) this.you.group.visible = false;
    // up close a full orchestra is a lot of light, and it mustn't fog the picture
    if (this.glare) { const goal = this.you.first ? 0.17 : this.view === 'film' ? 0.32 : 0.42; this.glare.strength += (goal - this.glare.strength) * (1 - Math.exp(-dt * 3)); this.renderer.toneMappingExposure += ((this.you.first ? 0.98 : 1.22) - this.renderer.toneMappingExposure) * (1 - Math.exp(-dt * 3)); }
    if (this.finish) { const f = this.finish.uniforms; f.uTime.value = t; f.uFocus.value = this.focus; f.uLens.value = this.curtainCloth.open > 0.98 ? this.lensNow : 0; f.uAspect.value = this.camera.aspect; (f.uNearFar as { value: unknown }).value = this.nearFar.set(this.camera.near, this.camera.far); f.tDepth.value = this.composer?.readBuffer.depthTexture ?? null; }
    if (this.blind) return;
    if (this.warming || this.lost) return;
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.pace(Math.min(real, 2));
  }

  private throwRoses(dt: number): void {
    if (!this.rose.length) return;
    const M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), dq = new THREE.Quaternion(), e = new THREE.Euler();
    let n = 0;
    for (const r of this.rose) {
      if (this.t < r.when) continue;
      if (!r.down) {
        r.v.y -= 9.8 * dt; r.p.addScaledVector(r.v, dt); r.q.multiply(dq.setFromEuler(e.set(r.spin.x * dt, r.spin.y * dt, r.spin.z * dt)));
        if (r.p.y < 0.05 && r.v.y < 0) { r.p.y = 0.05; if (Math.abs(r.v.y) > 2.4) { r.v.multiplyScalar(0.28); r.v.y = Math.abs(r.v.y); r.spin.multiplyScalar(0.5); } else { r.down = true; const a = Math.atan2(r.v.x, r.v.z); r.q.setFromEuler(e.set(Math.PI / 2, 0, a + r.spin.x)); } }
      }
      this.roses.setMatrixAt(n++, M.compose(r.p, r.q, one));
    }
    this.roses.count = n; this.roses.instanceMatrix.needsUpdate = true;
  }

  /** Draws less when a machine cannot keep up. Sound and tracking always come first. */
  private pace(dt: number): void {
    this.fps += (1 / Math.max(dt, 1e-3) - this.fps) * (1 - Math.exp(-dt * 2.5));
    this.watched += dt;
    if (this.locked || this.watched < 3) return;
    this.slow = this.fps < 42 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow < 1.6) return;
    this.slow = 0; this.watched = 1;
    if (this.sharp && this.view === 'film') { this.sharp = false; return; }
    if (!this.simpler(this.fps < 12)) return;
    this.stepsDown++;
    this.resize();
  }
  /** The graphics card gave up, as Windows makes it do when a picture takes too long. It usually comes back a moment later. */
  private watchCard(): void {
    let late = 0;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; late = window.setTimeout(() => this.onGone(), 6000); });
    this.canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(late); this.lost = false; this.simpler(true);
      this.composer?.dispose(); this.composer = null; this.scene.environment = lampProbe(this.renderer); this.renderer.shadowMap.needsUpdate = true;
      this.resize();
    });
  }
  private lost = false;
  /** It didn't come back. */
  onGone: () => void = () => {};
  /** One step less to draw, or everything heavy at once. False when there is nothing left to take away. */
  private simpler(all = false): boolean {
    const T = this.tier; let did = false;
    const less = (yes: boolean, f: () => void) => { if (yes && (all || !did)) { f(); did = true; } };
    less(T.pixels > 1.25, () => { T.pixels = 1.25; });
    less(T.haze, () => { T.haze = false; const m = this.beams.mesh.material as THREE.ShaderMaterial; m.defines = {}; m.needsUpdate = true; });
    less(T.bloom, () => { T.bloom = false; });
    if (did) return true;
    if (T.pixels > 0.8) T.pixels = Math.max(0.8, T.pixels - 0.22);
    else if (T.pixels > 0.5 && this.fps < 12) T.pixels = 0.5;
    else if (this.dust.visible) this.dust.visible = false;
    else return false;
    return true;
  }
  /** Something else covers the whole screen, so nothing has to be drawn. */
  blind = false;
  /** Set when a test or the address bar has chosen a quality. */
  locked = false;
  stepsDown = 0;
}
