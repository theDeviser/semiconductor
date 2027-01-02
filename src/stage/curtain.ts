import * as THREE from 'three';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Velvet, worked out rather than photographed: folds that bunch up as it opens, a sheen at their edges, footlights from below and a gold hem. */
const CLOTH_V = /* glsl */ `attribute float aSide; uniform float uOpen, uTime, uAspect; varying vec2 vP; varying float vGather, vSide; varying vec2 vXY;
void main(){ float u = position.x, v = position.y;
  float o = clamp(uOpen*1.3-(1.-v)*.3*(1.-uOpen),0.,1.); o = o*o*(3.-2.*o);
  float w = mix(1.03, .0, o), sway = sin(uTime*.7+u*5.+aSide)*.004*(1.-v) + sin(uTime*1.3+u*11.)*.002*(1.-v);
  float x = 1.-(1.-u)*w; x -= (1.-v)*(1.-u)*.0; x += .1*o*sin(v*3.1416)*(1.-u);
  float y = v + (1.-u)*(1.-v)*o*.55;
  vP = vec2(u,v); vGather = o; vSide = aSide; vXY = vec2(aSide*(x+sway), y*2.-1.);
  gl_Position = vec4(vXY.x, vXY.y*1.02, 0., 1.); }`;
const CLOTH_F = /* glsl */ `uniform float uAspect, uTime; varying vec2 vP, vXY; varying float vGather, vSide;
float h(float n){ return fract(sin(n*91.7)*4375.85); }
void main(){ float u = vP.x, v = vP.y, n = 5.2*uAspect;
  float a = u*n*6.2831 + sin(v*2.4+u*7.+vSide)*.55 + sin(u*17.+vSide*2.)*1.1, deep = mix(.62,1.,vGather);
  float s = sin(a)*.8+sin(a*2.03+1.7)*.2, c = (cos(a)*.8+cos(a*2.03+1.7)*.4)*deep;
  vec3 N = normalize(vec3(c*1.15, .12*sin(v*5.+a*.3), .72));
  float valley = smoothstep(-1.05,.55,s), top = max(0.,dot(N,normalize(vec3(-.25*vSide,.75,.6)))), foot = max(0.,dot(N,normalize(vec3(.35*vSide,-.8,.55))));
  float sheen = pow(1.-N.z,2.2), nap = .94+.06*h(floor(u*n*70.)+floor(v*420.)*.37);
  vec3 red = vec3(.30,.012,.016);
  vec2 q = vec2(vXY.x*uAspect*.62, vXY.y*.9-.02); float pool = exp(-dot(q,q)*1.15);
  vec3 col = red*(.05+.62*top*(.35+.95*pool)+.85*foot*smoothstep(.62,0.,v)*vec3(1.,.72,.5)) + vec3(.55,.05,.05)*sheen*(.10+.30*pool);
  col *= mix(.16,1.,valley)*nap;
  float hem = smoothstep(.062,.058,v)*smoothstep(.010,.014,v), fringe = step(v,.014)*step(.35,fract(u*n*26.));
  float weave = .7+.3*sin(u*n*90.)*sin(v*900.);
  vec3 gold = vec3(.72,.40,.10)*(.10+.9*top+.8*foot)*mix(.3,1.,valley)*weave;
  col = mix(col, gold, max(hem,fringe)); 
  if(v<.014&&fringe<.5) discard;
  gl_FragColor = vec4(col*1.25,1.); ${OUT} }`;
/** The swags along the top. They stay until the curtain is nearly gone. */
const PELMET_F = /* glsl */ `uniform float uOpen, uAspect; varying vec2 vUv2;
void main(){ float up = smoothstep(.55,1.,uOpen)*.36, x = vUv2.x*uAspect, y = 1.-(vUv2.y*.5+.5) + up, w = 1.15, k = fract(x/w+.5)-.5, dip = .175-.42*k*k;
  float edge = dip; if(y>edge) discard; float r = y/edge, a = r*19.+k*k*22.; float s = sin(a), c = cos(a);
  vec3 col = vec3(.27,.010,.014)*(.10+.75*smoothstep(-1.,.8,s))*(.45+.6*r)+vec3(.5,.05,.05)*pow(abs(c),6.)*.05;
  float trim = smoothstep(edge-.022,edge-.019,y); col = mix(col, vec3(.74,.42,.11)*(.55+.45*sin(x*150.)), trim*.85); 
  col *= .35+.65*exp(-pow(vUv2.x,2.)*1.4);
  gl_FragColor = vec4(col*1.2,1.); ${OUT} }`;

export class Curtain {
  readonly group = new THREE.Group();
  /** 0 closed .. 1 open. */
  open = 1;
  private goal = 1; private from = 1; private t0 = 0; private secs = 1; private t = 0;
  private u = { uOpen: { value: 1 }, uTime: { value: 0 }, uAspect: { value: 1.6 } };
  constructor() {
    const over = { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide };
    const cloth = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CLOTH_V, fragmentShader: CLOTH_F, ...over });
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1, 1, 60, 24).translate(0.5, 0.5, 0); g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(s), 1));
      const m = new THREE.Mesh(g, cloth); m.frustumCulled = false; m.renderOrder = 1000; this.group.add(m);
    }
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vUv2; void main(){ vUv2 = position.xy; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: PELMET_F, ...over }));
    p.frustumCulled = false; p.renderOrder = 1001; this.group.add(p);
    this.group.visible = false;
  }
  draw(open: boolean, secs: number): void { this.goal = open ? 1 : 0; this.from = this.open; this.t0 = this.t; this.secs = Math.max(0.01, secs * Math.abs(this.goal - this.from)); }
  /** Nothing behind it can be seen. */
  get shut(): boolean { return this.open < 0.001 && this.goal === 0; }
  /** Runs on real time and not on the hall's, which slows down with the pictures: a computer that draws one a second has to get it open too. */
  update(dt: number, aspect: number): void {
    const now = (this.t += Math.min(dt, 0.35));
    const k = Math.min(1, (now - this.t0) / this.secs), e = k * k * (3 - 2 * k);
    this.open = this.from + (this.goal - this.from) * e;
    this.group.visible = this.open < 0.999;
    this.u.uOpen.value = this.open; this.u.uTime.value = now; this.u.uAspect.value = aspect;
  }
}
