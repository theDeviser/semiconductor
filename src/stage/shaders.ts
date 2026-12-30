/** Musicians: points along glowing lines, breathing with their own notes. */
export const PLAYER_V = /* glsl */ `
precision highp float;
uniform sampler2D uSeats; uniform float uTime, uPix, uStand, uDim, uCount;
attribute vec3 aAxis, aColor; attribute vec4 aInfo; // seat, random, weight, along
varying vec3 vColor; varying float vGlow;
float h(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  vec4 s = texture2D(uSeats, vec2((aInfo.x+.5)/uCount, .5)); // energy, bow, favour, here
  float e = s.r, here = s.a;
  vec3 p = position + aAxis * s.g;
  float sway = sin(uTime*1.1 + aInfo.x*2.3)*.012 + s.g*.02*e;
  p.x += sway * smoothstep(.4, 1.4, p.y);
  p.y += uStand*.27*smoothstep(.25,.6, fract(position.y*.0+1.)*position.y);
  p += (vec3(h(aInfo.y*91.), h(aInfo.y*37.), h(aInfo.y*13.))-.5) * .022 * e;
  // players gather out of loose light
  float g = 1.-here; g = g*g;
  p += (vec3(h(aInfo.y*7.)-.5, h(aInfo.y*11.)*1.4, h(aInfo.y*17.)-.5)) * g * 7.;
  vec4 mv = modelViewMatrix * vec4(p,1.);
  gl_Position = projectionMatrix * mv;
  float tw = .82 + .18*sin(uTime*3. + aInfo.y*50.);
  float light = (.30 + e*1.55 + max(0.,s.b)*.42) * (1.+min(0.,s.b)*.6);
  vGlow = light * tw * aInfo.z * smoothstep(0.,.25,here) * uDim;
  vColor = mix(aColor, vec3(1.,.97,.9), clamp(e*.42-.05,0.,.5));
  gl_PointSize = clamp(uPix * (.0105 + .0085*e) * (.75+.35*aInfo.z) / -mv.z, 1.1, 16.);
}`;
export const DOT_F = /* glsl */ `
precision highp float;
varying vec3 vColor; varying float vGlow;
void main(){
  vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if(d>1.) discard;
  float a = exp(-d*2.6);
  gl_FragColor = vec4(vColor * vGlow * a, 1.);
}`;

/** Sparks: every note lets one go. High notes climb higher. */
export const SPARK_V = /* glsl */ `
precision highp float;
uniform float uTime, uPix;
attribute vec4 aFrom, aHow; attribute vec3 aColor; // from+birth, height, spin, size, life
varying vec3 vColor; varying float vGlow;
void main(){
  float age = (uTime-aFrom.w)/aHow.w;
  vec3 p = aFrom.xyz; float a = clamp(age,0.,1.);
  float up = 1.-pow(1.-a,2.2);
  p.y += up*aHow.x;
  float sp = aHow.y*6.283 + a*2.4;
  p.x += sin(sp)*.28*a - p.x*.10*a; p.z += cos(sp)*.28*a;
  vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
  vGlow = (age<0.||age>1.) ? 0. : aHow.z*pow(1.-a,1.4)*smoothstep(0.,.04,a)*1.25;
  vColor = aColor;
  gl_PointSize = vGlow<=0. ? 0. : clamp(uPix*(.026*aHow.z)*(1.-.5*a)/-mv.z,1.,22.);
}`;

/** The hall and the audience. */
export const HALL_V = /* glsl */ `
precision highp float;
uniform float uTime, uPix, uLoud, uJoy, uDim; uniform vec3 uTint;
attribute vec4 aInfo; attribute vec3 aColor; // kind (0 wall, 1 star, 2 person), random, weight, person
varying vec3 vColor; varying float vGlow;
void main(){
  vec3 p = position; float r = aInfo.y; float b = 1.;
  if(aInfo.x>1.5){
    float beat = uTime*(7.+3.*fract(aInfo.w*7.31)) + aInfo.w*9.;
    p.y += abs(sin(beat*.5))*.07*uJoy + uJoy*.18*step(.35,fract(aInfo.w*3.17));
    b = .55+uJoy*(.8+.5*sin(beat));
  } else if(aInfo.x>.5) { b = .5+.5*sin(uTime*(.4+r)+r*40.); }
  else b = .62+uLoud*1.15;
  vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
  vColor = aInfo.x>1.5 ? aColor : mix(aColor, uTint, .75);
  vGlow = b*aInfo.z*uDim;
  gl_PointSize = clamp(uPix*.013*(.7+.5*aInfo.z)/-mv.z,1.,9.);
}`;

/** The platform: quiet rings, a ripple for every beat, and light on whoever is asked for. */
export const FLOOR_V = /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const FLOOR_F = /* glsl */ `
precision highp float;
uniform float uTime, uAim, uPull, uNext, uLoud, uDim, uGuide; uniform vec4 uBeats, uForce; uniform vec3 uTint;
varying vec3 vP;
float line(float d, float w){ return exp(-d*d/(w*w)); }
void main(){
  float r = length(vP.xz), a = atan(vP.x, -vP.z);
  vec3 c = vec3(0.);
  float edge = smoothstep(15.,6.,r);
  for(int i=0;i<9;i++) c += uTint*.05*line(r-(1.2+float(i)*1.15), .018)*edge;
  c += uTint*(.035+.10*uLoud)*exp(-r*r/60.);
  for(int i=0;i<4;i++){
    float age = uTime-uBeats[i]; if(age<0.||age>1.9) continue;
    float R = .5+age*8.5;
    c += (uTint*.6+vec3(.55,.42,.25))*uForce[i]*line(r-R,.10+age*.35)*pow(1.-age/1.9,2.)*.62;
  }
  float d = a-uAim*.92; 
  c += vec3(1.,.78,.46)*uPull*exp(-d*d/.09)*smoothstep(1.,3.,r)*smoothstep(13.,5.,r)*.17;
  // the ring that closes on the next beat
  float R2 = .55+uNext*.95;
  c += vec3(1.,.86,.6)*uGuide*line(r-R2,.022)*(1.-uNext*.75)*.9;
  c += vec3(1.,.86,.6)*uGuide*line(r-.55,.016)*.35;
  gl_FragColor = vec4(c*uDim,1.);
}`;
export const TRAIL_V = /* glsl */ `attribute float aAge; varying float vA; void main(){ vA=aAge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const TRAIL_F = /* glsl */ `precision highp float; uniform vec3 uColor; varying float vA; void main(){ gl_FragColor=vec4(uColor*pow(1.-vA,2.2)*.95,1.); }`;
