const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export const SKY_V = /* glsl */ `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/** Night: deep blue above, a last warmth on the horizon, the Milky Way, a moon, and a falling star or two when the audience cheers. */
export const SKY_F = /* glsl */ `
uniform float uDim, uTime, uJoy; varying vec3 vD;
float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 d = normalize(vD); float y = max(d.y,0.);
  vec3 c = mix(vec3(.030,.050,.095), vec3(.006,.011,.030), smoothstep(0.,.55,y)) + vec3(.085,.040,.022)*exp(-y*9.);
  #ifdef RICH
  // the band follows the same tilt as the stars gathered along it
  float b = d.z+.35-.12*sin(atan(d.y,d.x)*2.), n = ns(d*5.)*.6+ns(d*12.)*.3+ns(d*27.)*.15;
  c += (vec3(.060,.058,.085)+vec3(.05,.025,.02)*n)*exp(-b*b*16.)*smoothstep(.0,.25,y)*(.35+1.1*n*n);
  #endif
  vec3 m = normalize(vec3(.46,.40,-.80)); float a = dot(d,m);
  float disc = smoothstep(.99925,.99945,a), sea = ns(d*46.)*.5+ns(d*110.)*.25;
  c += vec3(1.,.95,.84)*disc*(1.15-.55*sea) + vec3(.42,.50,.72)*(pow(max(a,0.),900.)*.32+pow(max(a,0.),60.)*.085);
  for(int i=0;i<2;i++){
    float k = uTime*.23+float(i)*.47, t = fract(k), s = floor(k); vec2 r = vec2(h(vec3(s,3.,float(i))),h(vec3(s,7.,float(i))));
    vec3 p0 = normalize(vec3(r.x*1.6-.8,.45+r.y*.3,-1.)), p1 = p0+vec3(.35-.7*r.y,-.16,0.)*t*2.2;
    vec3 v = normalize(vec3(.35-.7*r.y,-.16,0.)); vec3 q = d/max(-d.z,.05)*-1.*-1.; vec2 e = q.xy-p1.xy/max(-p1.z,.05); float al = dot(e,-v.xy), ac = length(e+v.xy*al);
    c += vec3(.9,.95,1.)*step(d.z,-.2)*uJoy*exp(-ac*420.)*smoothstep(.22,0.,al)*step(0.,al)*smoothstep(.45,.1,t)*1.4;
  }
  gl_FragColor = vec4(c*uDim,1.); ${OUT}
}`;
export const STAR_V = /* glsl */ `uniform float uTime, uPix; attribute vec3 aColor; attribute vec2 aInfo; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; float low = smoothstep(0.,14.,position.y), tw = .75+.25*sin(uTime*(1.5+aInfo.x*3.)+aInfo.x*80.); vC = aColor*(.22+1.5*aInfo.y)*tw*low; gl_PointSize = clamp(uPix*(.0016+.0032*aInfo.y),1.,5.5); }`;
export const STAR_F = /* glsl */ `uniform float uDim; varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if(d>1.) discard; gl_FragColor = vec4(vC*exp(-d*2.2)*uDim,1.); ${OUT} }`;
export const HILL_F = /* glsl */ `uniform vec3 uColor; uniform float uDim; varying float vY; void main(){ gl_FragColor = vec4((uColor+vec3(.010,.012,.020)*smoothstep(12.,-2.,vY))*uDim,1.); ${OUT} }`;

export const FLAME_V = /* glsl */ `attribute vec4 aAt; varying vec2 vUv; varying float vI; void main(){ vUv = uv; vI = aAt.w; vec4 c = viewMatrix*vec4(aAt.xyz,1.); c.xy += position.xy; gl_Position = projectionMatrix*c; }`;
export const FLAME_F = /* glsl */ `uniform float uTime, uDim; varying vec2 vUv; varying float vI;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p = vec2(vUv.x*2.-1., vUv.y); float t = uTime*1.9+vI*9.;
  float w = n(vec2(p.x*2.2+vI,p.y*3.-t*1.6))*.6+n(vec2(p.x*5.,p.y*6.-t*2.7))*.4; p.x += (w-.5)*.75*p.y;
  float body = 1.-smoothstep(.0,.62*(1.-p.y)*smoothstep(-.12,.16,p.y)+.02, abs(p.x)); float f = clamp(body*(1.25-p.y*1.1)*(.55+w),0.,1.);
  vec3 c = mix(vec3(1.,.22,.03), vec3(1.,.82,.42), f)*f*f*2.6+vec3(1.,.42,.12)*exp(-dot(p-vec2(0.,.25),p-vec2(0.,.25))*5.)*.10*smoothstep(1.,.6,length(vUv*2.-1.));
  gl_FragColor = vec4(c*uDim,1.); ${OUT} }`;
