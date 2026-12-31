/** The parts of the picture that are light rather than matter. */

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Musicians: dark bodies with a bright edge that burns with their own notes. */
export const BODY_V = /* glsl */ `
uniform sampler2D uSeats; uniform float uTime, uStand, uCount, uChat;
attribute vec3 aMove, aColor, aStand; attribute vec2 aSeat; attribute float aHead;
varying vec3 vN, vV, vC, vP, vW; varying vec4 vS;
void main(){
  vS = texture2D(uSeats, vec2((aSeat.x+.5)/uCount,.5));
  vec3 p = position + aMove*vS.g;
  p += uStand*aStand;
  p.x += (sin(uTime*1.1+aSeat.x*2.3)*.012 + vS.g*.018*vS.r)*smoothstep(.5,1.3,position.y);
  // before the music, and when you worry them, they turn to a neighbour. Then every head comes back to you.
  float pair = mod(aSeat.x,2.)*2.-1., who = fract(sin(aSeat.x*12.9898)*43758.5), nod = sin(uTime*(1.3+who)+who*40.);
  float turn = aHead*uChat*(1.-.8*vS.r)*(.35+.65*smoothstep(-.4,.5,sin(uTime*.45+floor(aSeat.x*.5)*2.1)));
  p.x += pair*turn*.055; p.y -= turn*(.008+.007*nod); p.z += turn*.012*nod;
  vP = position+uStand*aStand*.6;
  vec4 w = instanceMatrix*vec4(p,1.), mv = modelViewMatrix*w; vW = w.xyz;
  vN = normalMatrix*mat3(instanceMatrix)*normal; vV = -mv.xyz; vC = aColor;
  gl_Position = projectionMatrix*mv;
}`;
export const BODY_F = /* glsl */ `
uniform float uDim, uTime, uJoy, uIdle; varying vec3 vN, vV, vC, vP, vW; varying vec4 vS;
float h(vec3 p){ return fract(sin(dot(floor(p*46.),vec3(12.9,78.2,37.7)))*43758.5453); }
void main(){
  if(h(vP) > vS.a*1.05) discard;
  float e = vS.r, f = 1.-abs(dot(normalize(vN),normalize(vV)));
  float rim = pow(f,3.2), ask = max(0.,vS.b), quiet = 1.+min(0.,vS.b)*.62;
  // the light lives in the chest, arms and head, and fades out toward the floor
  float low = .10+.90*smoothstep(.35,1.05,vP.y);
  // threads of light run up through the body while it plays
  float thread = pow(.5+.5*sin(vP.y*34.+sin(vP.x*21.+uTime*1.3)*1.6+sin(vP.z*17.-uTime)*1.4-uTime*5.),7.);
  // and a slow wave of it travels from the heart out to the hands
  float out0 = length(vP-vec3(0.,1.12,0.)), flow = exp(-pow((fract(out0*1.15-uTime*.5+vS.g*.12)-.5)*6.5,2.));
  vec3 deep = mix(vC*vC, vC, .45), hot = mix(vC, vec3(1.,.93,.80), clamp(e*.5-.15,0.,.5));
  e = max(e, uIdle*(.12+.42*pow(.5+.5*sin(uTime*.8-length(vW.xz)*.55+atan(vW.x,-vW.z)*1.5),3.)));
  e = max(e, uJoy*(.30+.10*sin(uTime*2.+vP.y*3.)));
  vec3 c = deep*(.014+.12*e*(1.-f)) + hot*rim*(.62+e*3.4+ask*.8) + vC*thread*e*e*.24 + mix(vC,vec3(1.,.9,.72),.35)*flow*min(e,1.)*(.06+.36*f)*smoothstep(.1,.34,out0) + deep*f*f*(.14+.6*e);
  gl_FragColor = vec4(c*low*quiet*uDim,1.);
  ${OUT}
}`;

/**
 * The conductor: one continuous body of light, found by walking along each line of sight.
 * It has no mesh, so joints never show, and the orchestra stays visible through it.
 */
export const RODS = 17;
export const YOU_V = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
export const YOU_F = /* glsl */ `
uniform vec4 uA[${RODS}], uB[${RODS}]; uniform vec3 uLo, uHi, uColor; uniform float uGlow, uTime, uSolid; uniform mat4 uVP; varying vec3 vW;
float sdf(vec3 p){
  float d = 9.;
  for(int i=0;i<${RODS};i++){
    vec3 a = uA[i].xyz, b = uB[i].xyz-a, q = p-a; if(i<4){ q.z *= 1.25; b.z *= 1.25; }
    float h = clamp(dot(q,b)/max(dot(b,b),1e-6),0.,1.), e = length(q-b*h)-mix(uA[i].w,uB[i].w,h);
    float k = .034, w = max(k-abs(d-e),0.)/k; d = min(d,e)-w*w*k*.25;
  }
  return d;
}
void main(){
  vec3 o = cameraPosition, r = normalize(vW-o), t0 = (uLo-o)/r, t1 = (uHi-o)/r, mn = min(t0,t1), mx = max(t0,t1);
  float t = max(max(mn.x,mn.y),max(mn.z,.1)), end = min(mx.x,min(mx.y,mx.z)), near = 9.; bool hit = false; vec3 p = o+r*t, close = p;
  for(int i=0;i<STEPS;i++){ p = o+r*t; float d = sdf(p); if(d<near){ near = d; close = p; } if(d<.0025){ hit = true; break; } t += max(d*.92,.003); if(t>end) break; }
  vec3 at = hit?p:close; float low = .34+.66*smoothstep(.45,1.15,at.y);
  float halo = exp(-max(near,0.)*34.)*.16;
  vec3 c = uColor*halo;
  if(hit){
    vec2 e = vec2(.004,0.); vec3 n = normalize(vec3(sdf(p+e.xyy)-sdf(p-e.xyy),sdf(p+e.yxy)-sdf(p-e.yxy),sdf(p+e.yyx)-sdf(p-e.yyx)));
    float f = 1.-abs(dot(n,r)), thread = pow(.5+.5*sin(p.y*46.+sin(p.x*26.+uTime)*1.5-uTime*4.),9.);
    c = uColor*mix(vec3(1.),uColor,.55)*1.25*(pow(f,2.4)*2.4+f*.2+.03+thread*.12);
  }
  // it dims what is behind it, so that you never get lost among bright players
  float veil = (hit ? .84 : .6*exp(-max(near,0.)*22.))*min(1.,low*1.3);
  gl_FragColor = vec4(c*low*uGlow*mix(.42,1.,uSolid),veil*mix(.3,1.,uSolid)); vec4 q = uVP*vec4(at,1.); gl_FragDepth = clamp(q.z/q.w*.5+.5,0.,1.); ${OUT}
}`;

/** Grains of light over each musician. They gather to make a player, and shake loose when the playing is fierce. */
export const GRAIN_V = /* glsl */ `
uniform sampler2D uSeats; uniform float uTime, uPix, uStand, uCount, uMirror;
attribute vec3 aAxis, aColor, aNormal; attribute vec4 aInfo; attribute vec3 aHome; // seat, random, turn, stands; home = seat place
varying vec3 vColor; varying float vGlow, vShape, vTilt, vPx;
float h(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  vec4 s = texture2D(uSeats, vec2((aInfo.x+.5)/uCount,.5));
  float e = s.r;
  vec3 p = position + aAxis*s.g;
  p += uStand*aInfo.w*vec3(0.,.3,.28)*smoothstep(.3,.62,position.y);
  p.x += (sin(uTime*1.1+aInfo.x*2.3)*.012+s.g*.018*e)*smoothstep(.5,1.3,position.y);
  float life = fract(aInfo.y*13.7+uTime*(.25+aInfo.y*.35));
  p += aNormal*(.012+life*(.03+.20*e*e));
  p.y += life*.16*e;
  float c = cos(aInfo.z), n = sin(aInfo.z);
  p = vec3(p.x*c+p.z*n, p.y, -p.x*n+p.z*c);
  float g = 1.-s.a; g *= g;
  p += vec3(h(aInfo.y*7.)-.5, h(aInfo.y*11.)*1.2, h(aInfo.y*17.)-.5)*g*8.;
  float high = p.y;
  p.y = mix(p.y, -p.y, uMirror);
  vec4 mv = modelViewMatrix*vec4(p+aHome,1.);
  gl_Position = projectionMatrix*mv;
  float tw = .7+.3*sin(uTime*3.+aInfo.y*50.);
  float light = .20+e*1.7+max(0.,s.b)*.25+g*.9;
  vGlow = light*tw*(1.-life*.85)*(1.+min(0.,s.b)*.6)*smoothstep(0.,.12,s.a);
  vGlow *= mix(1., .34*exp(-high*1.3), uMirror);
  vColor = mix(aColor, vec3(1.,.96,.88), clamp(e*.4-.05,0.,.5));
  gl_PointSize = clamp(uPix*(.0085+.008*e)*(1.+uMirror*1.6)/-mv.z, 1., 14.); vShape = 0.; vTilt = sin(uTime*.9+aInfo.y*90.)*.3; vPx = gl_PointSize;
  // a few of them are notes, and only while somebody plays
  if(aInfo.y>.985&&uMirror<.5&&e>.12){ vShape = 1.+floor(h(aInfo.y*31.)*3.99); gl_PointSize = clamp(uPix*(.055+.03*e)/-mv.z,1.,60.); vPx = gl_PointSize; }
}`;
/** The light of music: small notes and hearts, drawn in the point itself. 0 dot, 1 quarter, 2 eighth, 3 a pair of eighths, 4 half, 5 heart. */
export const SHAPE_F = /* glsl */ `
uniform float uDim; varying vec3 vColor; varying float vGlow, vShape, vTilt, vPx;
float head(vec2 p, float hollow){ p = mat2(.94,-.34,.34,.94)*p; float o = 1.-smoothstep(.86,1.06,length(p/vec2(.31,.215))); return o*(1.-hollow*(1.-smoothstep(.72,.98,length(p/vec2(.25,.12))))); }
float box(vec2 p, vec2 lo, vec2 hi){ vec2 a = smoothstep(lo-.035,lo+.035,p)*(1.-smoothstep(hi-.035,hi+.035,p)); return a.x*a.y; }
float glyph(vec2 p, float k){
  if(k>4.5){ p = p*1.28+vec2(0.,.2); float y = p.y*1.12-.62*sqrt(abs(p.x)); return 1.-smoothstep(.50,.66,p.x*p.x+y*y); }
  if(k>2.5&&k<3.5){ float b = max(head(p-vec2(-.46,-.56),0.),head(p-vec2(.34,-.44),0.)); b = max(b,box(p,vec2(-.24,-.52),vec2(-.16,.50))); b = max(b,box(p,vec2(.56,-.40),vec2(.64,.62))); float y = p.y-.15*(p.x+.2); return max(b,box(vec2(p.x,y),vec2(-.24,.36),vec2(.64,.56))); }
  float n = max(head(p-vec2(-.16,-.55),step(3.5,k)),box(p,vec2(.06,-.52),vec2(.14,.78)));
  if(k>1.5&&k<2.5){ float t = clamp((.78-p.y)/.72,0.,1.), x = .10+.42*sqrt(t)*(1.-.45*t*t); n = max(n,(1.-smoothstep(.05,.10,abs(p.x-x)))*step(.06,p.y)*step(p.y,.78)); }
  return n; }
void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if(vGlow<.004) discard; q.y = -q.y;
  float dot0 = d>1.?0.:exp(-d*2.6), k = dot0;
  if(vShape>.5){ float c = cos(vTilt), s = sin(vTilt); vec2 p = mat2(c,-s,s,c)*q*1.12; k = mix(dot0, glyph(p,vShape)+.15*exp(-d*3.2)*max(0.,1.-d), smoothstep(5.,11.,vPx)); }
  if(k<.003) discard; gl_FragColor = vec4(vColor*vGlow*k*uDim,1.); ${OUT} }`;
export const DOT_F = /* glsl */ `
uniform float uDim; varying vec3 vColor; varying float vGlow;
void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if(d>1.||vGlow<.004) discard; gl_FragColor = vec4(vColor*vGlow*exp(-d*2.6)*uDim,1.); ${OUT} }`;

/** Sparks: every note lets one go, and high notes climb higher. */
export const SPARK_V = /* glsl */ `
uniform float uTime, uPix; attribute vec4 aFrom, aHow; attribute vec3 aColor;
varying vec3 vColor; varying float vGlow, vShape, vTilt, vPx;
void main(){
  float age = (uTime-aFrom.w)/aHow.w, a = clamp(age,0.,1.); vec3 p = aFrom.xyz;
  p.y += (1.-pow(1.-a,2.2))*aHow.x;
  float luck = fract(aHow.y), sp = luck*6.283+a*2.6;
  p.x += sin(sp)*.34*a-p.x*.12*a; p.z += cos(sp)*.34*a;
  vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
  vGlow = (age<0.||age>=1.)?0.:aHow.z*pow(1.-a,1.5)*smoothstep(0.,.05,a)*1.3; vColor = aColor;
  vShape = floor(aHow.y); vTilt = (luck-.5)*.7+sin(sp)*.22;
  gl_PointSize = vGlow<=0.?0.:vShape<.5?clamp(uPix*(.026*aHow.z)*(1.-.5*a)/-mv.z,1.,20.):clamp(uPix*(.125+.09*aHow.z)*(vShape>4.5?.62:1.)*(1.-.3*a)/-mv.z,1.,110.); vPx = gl_PointSize; if(vShape>.5) vGlow = min(2.2,vGlow*2.1);
}`;

/** Dust that only shows where a beam crosses it. */
export const DUST_V = /* glsl */ `
uniform float uTime, uPix, uLoud; uniform vec3 uTint; attribute vec4 aInfo; uniform vec4 uBeam[6]; uniform vec3 uBeamC[6]; uniform float uTop;
varying vec3 vColor; varying float vGlow;
void main(){
  vec3 p = position; float t = uTime*.05;
  p += vec3(sin(t*3.+aInfo.y*40.), sin(t*2.+aInfo.x*31.)*.6, cos(t*2.6+aInfo.z*23.))*.5;
  vec3 c = vec3(0.);
  for(int i=0;i<6;i++){ vec3 a = vec3(uBeam[i].x*.35, uTop, uBeam[i].z*.35+1.); float k = clamp((uTop-p.y)/uTop,0.,1.); vec2 m = mix(a.xz,uBeam[i].xz,k); float d = length(p.xz-m)/(.25+k*uBeam[i].w); c += uBeamC[i]*exp(-d*d*1.6); }
  vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
  vColor = c+uTint*.05; vGlow = (.5+.5*sin(uTime*.7+aInfo.x*60.))*.9;
  gl_PointSize = clamp(uPix*.007*(.5+aInfo.w)/-mv.z,1.,6.);
}`;

/** Beams through haze: a cone drawn once, bright where you look along it, with drifting smoke. */
export const BEAM_V = /* glsl */ `
attribute vec4 aBeam; attribute float aWhich; uniform float uTop; uniform vec3 uBeamC[6];
varying float vK; varying vec3 vN, vV, vC, vW; 
void main(){
  float k = position.y; // 0 at the lamp, 1 on the floor
  vec3 a = vec3(aBeam.x*.35, uTop, aBeam.z*.35+1.), b = vec3(aBeam.x, aBeam.y, aBeam.z);
  float r = mix(.12, aBeam.w, k);
  vec3 p = mix(a,b,k) + vec3(position.x,0.,position.z)*r;
  vK = k; vW = p; vC = uBeamC[int(aWhich+.5)];
  vec4 mv = viewMatrix*vec4(p,1.); vN = mat3(viewMatrix)*vec3(position.x,0.,position.z); vV = -mv.xyz;
  gl_Position = projectionMatrix*mv;
}`;
export const BEAM_F = /* glsl */ `
uniform float uTime, uDim; varying float vK; varying vec3 vN, vV, vC, vW;
#ifdef HAZE
float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
#endif
void main(){
  float edge = pow(abs(dot(normalize(vN),normalize(vV))),2.6);
  float smoke = 1.;
  #ifdef HAZE
  vec3 q = vW*vec3(.7,.5,.7)+vec3(uTime*.10,-uTime*.05,uTime*.04); smoke = .45+1.1*ns(q)*(.6+.8*ns(q*2.7+4.));
  #endif
  float fade = smoothstep(0.,.05,vK)*pow(1.-vK,.9)*(1.+2.2*exp(-vK*7.));
  gl_FragColor = vec4(vC*edge*fade*smoke*.24*uDim,1.); ${OUT}
}`;

/** The people listening. */
export const CROWD_V = /* glsl */ `
uniform float uTime, uJoy; attribute vec2 aSeat; attribute vec3 aColor;
varying vec3 vN, vV, vC; varying float vR;
void main(){
  vec3 p = position; float r = aSeat.y;
  float beat = uTime*(8.+3.*fract(r*7.31))+r*40., up = uJoy*step(.25,fract(r*3.17));
  p.y += up*(.34+abs(sin(beat*.5))*.05);
  if(position.z<-.12){ p.x += sign(position.x)*-.035*uJoy*(1.+sin(beat*1.4)); p.y += uJoy*.25; }
  p.x += sin(uTime*.5+r*20.)*.015;
  vec4 mv = modelViewMatrix*instanceMatrix*vec4(p,1.); vN = normalMatrix*mat3(instanceMatrix)*normal; vV=-mv.xyz; vC=aColor; vR=r;
  gl_Position = projectionMatrix*mv;
}`;
export const CROWD_F = /* glsl */ `
uniform float uDim, uJoy, uLoud, uHouse; uniform vec3 uTint; varying vec3 vN, vV, vC; varying float vR;
void main(){ vec3 n = normalize(vN); float f = 1.-abs(dot(n,normalize(vV)));
  vec3 c = vC*vC*(.008+.020*uJoy*uHouse)+mix(vC,uTint,.6)*pow(f,3.4)*(.07+.26*uLoud+.55*uJoy)+uTint*.006*(1.-f);
  gl_FragColor = vec4(c*uDim,1.); ${OUT} }`;

/** Petals turning over as they fall. */
export const PETAL_V = /* glsl */ `
uniform float uTime, uFall; attribute vec4 aSeat; attribute vec3 aColor; varying vec3 vC; varying float vL;
mat3 rot(float a, float b){ float c=cos(a),s=sin(a),d=cos(b),t=sin(b); return mat3(c,s*t,s*d, 0.,d,-t, -s,c*t,c*d); }
void main(){
  float t = uTime-uFall-aSeat.w*5.; float show = step(0.,t);
  float y = 8.5+aSeat.y*3.-t*(.85+aSeat.z*.5); float land = step(y,.02); y = max(y,.02+aSeat.z*.01);
  float s = (1.-land)*t+land*aSeat.x*9.;
  vec3 p = position*.075; p.y += dot(position.xz,position.xz)*.03; p = rot(s*2.2+aSeat.x*6.,mix(sin(s*1.7+aSeat.y*9.)*1.2,0.,land))*p;
  float w = min(t,9.); p += vec3((aSeat.x-.5)*13.+sin(w*1.1+aSeat.z*20.)*.5, y, (aSeat.z-.5)*8.-1.+cos(w*.9+aSeat.x*20.)*.5);
  vC = aColor; vL = .5+.5*abs(sin(s*2.2+aSeat.x*6.));
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.)*show;
}`;
export const PETAL_F = /* glsl */ `uniform float uDim; varying vec3 vC; varying float vL; void main(){ gl_FragColor = vec4(vC*(.25+.75*vL)*uDim,1.); ${OUT} }`;

export const TRAIL_V = /* glsl */ `attribute float aAge, aSide; varying float vA, vS; void main(){ vA=aAge; vS=aSide; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const TRAIL_F = /* glsl */ `uniform vec3 uColor; uniform float uGlow; varying float vA, vS; void main(){ float e = 1.-vS*vS; gl_FragColor=vec4(uColor*pow(max(0.,1.-vA),2.2)*(e*.55+pow(e,6.)*1.1)*uGlow,1.); ${OUT} }`;

/** Last touch on the picture: a soft vignette and a breath of film grain. */
export const FINISH = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uTime: { value: 0 }, uFade: { value: 1 }, uFocus: { value: 3 }, uLens: { value: 0 }, uNearFar: { value: null as unknown }, uAspect: { value: 1.6 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse, tDepth; uniform float uTime, uFade, uFocus, uLens, uAspect; uniform vec2 uNearFar; varying vec2 vUv;
float far(vec2 p){ float d = texture2D(tDepth,p).x; return uNearFar.x*uNearFar.y/(uNearFar.y-d*(uNearFar.y-uNearFar.x)); }
float soft(float z){ return clamp(abs(z-uFocus)/z*uLens,0.,1.); }
vec3 lens(vec2 p){ // a long lens: sharp where it looks, soft in front and behind
  float z0 = far(p), r0 = soft(z0); vec3 sum = texture2D(tDiffuse,p).rgb; float n = 1.;
  for(int i=1;i<34;i++){ float k = float(i), a = k*2.39996, q = sqrt(k/33.); vec2 o = vec2(cos(a),sin(a)*uAspect)*q*.0135;
    float z = far(p+o), r = soft(z); r = z>z0 ? min(r,r0) : r; float w = smoothstep(q-.12,q+.12,r); vec3 s = texture2D(tDiffuse,p+o).rgb; w *= 1.+dot(s,s)*.8; sum += s*w; n += w; }
  return sum/n; }
void main(){ vec3 c = uLens>.001 ? lens(vUv) : texture2D(tDiffuse,vUv).rgb; vec2 q = vUv-.5; float v = 1.-dot(q,q)*.95; float g = fract(sin(dot(vUv*vec2(1291.,733.)+fract(uTime)*13.,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor = vec4((c*v+g*.018)*uFade,1.); }`,
};
