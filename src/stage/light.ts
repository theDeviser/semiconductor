import * as THREE from 'three';

/**
 * How the hall is lit.
 *  - A light probe, made once from a tiny model of the lamps, gives wood and brass something to reflect.
 *  - Bounced light: each section of the orchestra is a soft lamp whose brightness is its own playing,
 *    and every real surface in the hall picks that up. It stands in for full global illumination.
 *  - Soft shadows under chairs and players are painted once into a map of the floor.
 */

export const LAMPS = 7;

/** Shared by every shader in the hall. */
export function makeUniforms() {
  return {
    uTime: { value: 0 }, uPix: { value: 800 }, uDim: { value: 1 }, uLoud: { value: 0 }, uJoy: { value: 0 }, uStand: { value: 0 }, uIdle: { value: 0 }, uChat: { value: 1 },
    uSeats: { value: null as THREE.Texture | null }, uCount: { value: 1 },
    uLampP: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3(0, -50, 0)) },
    uLampC: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
    uTint: { value: new THREE.Color(0xffb070) },
    uAim: { value: 0 }, uPull: { value: 0 }, uNext: { value: 0 }, uGuide: { value: 0 },
    uBeats: { value: new THREE.Vector4(-99, -99, -99, -99) }, uForce: { value: new THREE.Vector4() },
    uBake: { value: null as THREE.Texture | null }, uSpan: { value: 20 },
    uHouse: { value: 1 },
  };
}
export type Uniforms = ReturnType<typeof makeUniforms>;

interface Patch { /** Beat ripples and baked shadows, for the platform. */ floor?: boolean; /** Drawn once per player and moved by their playing. */ gear?: boolean; /** Chairs and stands: arrive with the player. */ prop?: boolean; glow?: number }

/** Teaches a standard physically based material to live in this hall. */
export function inHall<T extends THREE.MeshStandardMaterial>(m: T, u: Uniforms, p: Patch = {}): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const seat = p.gear || p.prop;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vWP; varying vec4 vSeat;
${seat ? 'uniform sampler2D uSeats; uniform float uCount, uStand, uTime; attribute vec2 aSeat;' : ''}
${p.gear ? 'attribute vec2 aRM; attribute vec4 aMove; varying vec2 vRM;' : ''}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vSeat = vec4(0.,0.,0.,1.);
${seat ? 'vSeat = texture2D(uSeats, vec2((aSeat.x+.5)/uCount,.5)); transformed *= smoothstep(.0,.55,vSeat.a);' : ''}
${p.gear ? 'transformed += aMove.xyz*vSeat.g; transformed.yz += uStand*vec2(.3,.28)*aSeat.y*aMove.w; transformed.x += (sin(uTime*1.1+aSeat.x*2.3)*.012)*aMove.w; vRM = aRM;' : ''}`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
{ vec4 w = vec4(transformed,1.);
#ifdef USE_INSTANCING
w = instanceMatrix*w;
#endif
vWP = (modelMatrix*w).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vWP; varying vec4 vSeat;
uniform vec3 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}]; uniform vec3 uTint; uniform float uDim, uHouse;
${p.gear ? 'varying vec2 vRM;' : ''}
${p.floor ? 'uniform sampler2D uBake; uniform float uSpan, uTime, uNext, uGuide, uAim, uPull; uniform vec4 uBeats, uForce;' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.gear ? 'roughnessFactor = vRM.x;' : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${p.gear ? 'metalnessFactor = vRM.y;' : ''}`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
{ // light bounced from the players
  vec3 Nw = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWP);
  vec3 sum = vec3(0.), gloss = vec3(0.);
  float shine = mix(90., 6., roughnessFactor);
  for(int i=0;i<${LAMPS};i++){
    vec3 L = uLampP[i]-vWP; float d2 = dot(L,L); L *= inversesqrt(d2+1e-4);
    float a = 1./(1.+d2*.30);
    sum += uLampC[i]*a*(max(0.,dot(Nw,L)*.75+.25));
    gloss += uLampC[i]*a*pow(max(0.,dot(Nw,normalize(L+V))), shine)*(1.-roughnessFactor);
  }
  vec3 base = diffuseColor.rgb;
  reflectedLight.indirectDiffuse += base*(1.-metalnessFactor)*sum;
  reflectedLight.indirectSpecular += mix(vec3(.09), base, metalnessFactor)*(gloss*2.2 + sum*metalnessFactor*.5);
}`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
${p.gear ? `totalEmissiveRadiance += diffuseColor.rgb*(.015+.10*vSeat.r*vSeat.r);` : ''}
${p.floor ? `
{ float r = length(vWP.xz); vec3 c = vec3(0.);
  for(int i=0;i<4;i++){
    float age = uTime-uBeats[i]; if(age<0.||age>1.9) continue;
    float R = .6+age*8.5, w = .07+age*.30, q=(r-R)/w;
    c += mix(uTint, vec3(1.,.74,.42), .5)*uForce[i]*exp(-q*q)*pow(1.-age/1.9,2.)*.30;
  }
  float R2 = .72+uNext*1.0;
  c += vec3(1.,.80,.48)*uGuide*(exp(-pow((r-R2)/.02,2.))*(1.-uNext*.7)*.75 + exp(-pow((r-.72)/.012,2.))*.22);
  totalEmissiveRadiance += c; }` : ''}`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
${p.floor ? 'vec4 bake = texture2D(uBake, vWP.xz/uSpan+.5); diffuseColor.rgb *= bake.r;' : ''}`)
      .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
gl_FragColor.rgb *= uDim;`);
  };
  m.customProgramCacheKey = () => JSON.stringify(p);
  return m;
}

/** A tiny room of glowing panels, seen only by reflections. */
export function lampProbe(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (color: number, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0b0807, side: THREE.BackSide })));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(0xffb469, 9, 1.6, 1.6, [Math.sin(a) * 7, 9, Math.cos(a) * 7]); }
  add(0xffd9a6, 6, 5, 1.2, [0, 11, 0]);
  add(0xff9a4e, 1.6, 16, 1.2, [-12, 3.4, 0]); add(0xff9a4e, 1.6, 16, 1.2, [12, 3.4, 0]);
  add(0x7a92ff, 1.1, 10, 5, [0, 6, 13]); // the dark of the house, slightly blue
  add(0x5a2410, 0.9, 24, 24, [0, -7, 0]); // the floor sends some warmth back up
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, 0.035).texture;
  gen.dispose();
  s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  return t;
}

const canvas = (w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
};

/** Deterministic randomness, so that the hall is the same hall every night. */
export const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Varnished boards: colour and height drawn from the same grain. */
export function boards(size: number, planks: number, seed: number, tone: [number, number, number]): { map: THREE.Texture; bump: THREE.Texture } {
  const [c, g] = canvas(size), [d, h] = canvas(size), rnd = dice(seed);
  h.fillStyle = '#808080'; h.fillRect(0, 0, size, size);
  const w = size / planks;
  for (let p = 0; p < planks; p++) {
    let y = -rnd() * size * 0.5;
    while (y < size) {
      const len = size * (0.45 + rnd() * 0.4), k = 0.78 + rnd() * 0.4, warm = rnd() * 10;
      g.fillStyle = `rgb(${tone[0] * k + warm},${tone[1] * k},${tone[2] * k})`;
      g.fillRect(p * w, y, w, len);
      const cx = p * w + rnd() * w;
      for (let i = 0; i < 26; i++) {
        const x0 = p * w + (i / 26) * w, dark = rnd();
        g.strokeStyle = `rgba(${dark > 0.5 ? '20,8,2' : '255,190,120'},${0.03 + rnd() * 0.1})`;
        g.lineWidth = 0.5 + rnd() * 1.6;
        g.beginPath();
        for (let s = 0; s <= 10; s++) { const yy = y + (len * s) / 10, bend = Math.sin(s * 0.6 + p) * 2 + ((x0 - cx) * 0.12) * Math.exp(-((s - 5) ** 2) / 6); g.lineTo(Math.min(p * w + w, Math.max(p * w, x0 + bend)), yy); }
        g.stroke();
        h.strokeStyle = `rgba(0,0,0,${0.05 + rnd() * 0.06})`; h.lineWidth = 1; h.beginPath(); h.moveTo(x0, y); h.lineTo(x0, y + len); h.stroke();
      }
      g.fillStyle = 'rgba(8,3,1,.75)'; g.fillRect(p * w, y, w, 1.6);
      h.fillStyle = '#000'; h.fillRect(p * w, y, w, 2);
      y += len;
    }
    g.fillStyle = 'rgba(8,3,1,.7)'; g.fillRect(p * w, 0, 1.6, size);
    h.fillStyle = '#000'; h.fillRect(p * w, 0, 2, size);
  }
  const tex = (x: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(x); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(c, true), bump: tex(d, false) };
}

/** Paints the soft shadows of chairs and players, and the falling-off of the lamps, onto a plan of the floor. */
export function bakeFloor(spots: { x: number; z: number; r: number; k: number }[], span: number, stageR: number): THREE.Texture {
  const n = 1024, [c, g] = canvas(n), at = (v: number) => (v / span + 0.5) * n, sc = n / span;
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
  const pool = g.createRadialGradient(at(0), at(-stageR * 0.42), 0, at(0), at(-stageR * 0.42), stageR * 1.25 * sc);
  pool.addColorStop(0, 'rgba(0,0,0,0)'); pool.addColorStop(0.55, 'rgba(0,0,0,.12)'); pool.addColorStop(1, 'rgba(0,0,0,.72)');
  g.fillStyle = pool; g.fillRect(0, 0, n, n);
  for (const s of spots) {
    const gr = g.createRadialGradient(at(s.x), at(s.z), 0, at(s.x), at(s.z), s.r * sc);
    gr.addColorStop(0, `rgba(0,0,0,${s.k})`); gr.addColorStop(0.5, `rgba(0,0,0,${s.k * 0.55})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(at(s.x) - s.r * sc, at(s.z) - s.r * sc, s.r * 2 * sc, s.r * 2 * sc);
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  return t;
}
