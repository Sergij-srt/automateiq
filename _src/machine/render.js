// A small offline renderer: many jittered passes per frame give real depth of field, motion blur, soft light and reflections.
import * as THREE from 'three';

const VERT = `
in vec3 aC, aA; out vec3 vC, vA, vN, vP; out vec2 vUv; out float vZ;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; mat3 R = mat3(modelMatrix); vN = R * normal; vC = R * aC; vA = R * aA; vUv = uv;
 vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`;

const NOISE = `
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h3(vec3 p){ p = fract(p*.3183099+vec3(.1,.2,.3)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

const GBUF = `precision highp float; precision highp sampler2D;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; layout(location=4) out vec4 o4;
in vec3 vC, vA, vN, vP; in vec2 vUv; in float vZ;
uniform vec3 uColor, uEmit, uDir; uniform float uMetal, uRough, uAniso, uBump, uScale, uDust; uniform int uFinish; uniform sampler2D uMap; uniform vec4 uMapT, uPulse; uniform vec3 uInk;
${NOISE}
void main(){
 vec3 N = normalize(gl_FrontFacing ? vN : -vN), A = normalize(vA), alb = uColor, emit = uEmit; float rough = uRough, an = uAniso, metal = uMetal;
 float px = length(fwidth(vP)) * .7;                       // size of one pixel in millimetres
 float hy = dot(vC, A); vec3 rad = vC - A*hy; float r = length(rad); rad /= max(r, 1e-4);
 vec3 T = normalize(cross(A, rad) + 1e-5);
 float face = smoothstep(.6, .8, abs(dot(N, A)));
 if(uFinish == 1){                                          // turned on a lathe: fine rings
  float x = mix(hy, r, face), g = 0.; vec3 across = mix(A, rad, face);
  for(int i=0;i<3;i++){ float f = uScale * pow(2.7, float(i)); g += (n1(x*f + float(i)*17.) - .5) * smoothstep(.9, .25, px*f) * (i==0 ? .5 : 1.); }
  N = normalize(N + across * g * uBump); rough *= 1. + .35*(n1(x*uScale*.37)-.5);
 } else if(uFinish == 2){                                   // brushed in one direction
  vec3 d = normalize(uDir), s = normalize(cross(vec3(.001,1.,.002), d)); float x = dot(vP, s) + dot(vP, vec3(0,1,0))*1.3, l = dot(vP, d), g = 0.;
  for(int i=0;i<3;i++){ float f = uScale * pow(2.7, float(i)); g += (n1(x*f + floor(l*.05 + n1(x*f)*9.)*31.) - .5) * smoothstep(.9, .25, px*f); }
  T = d; N = normalize(N + s * g * uBump);
 } else if(uFinish == 3){                                   // bead blasted
  float f = uScale; vec3 q = vP*f; float k = smoothstep(.55, .15, px*f) * uBump;
  N = normalize(N + (vec3(n3(q), n3(q+31.7), n3(q+71.3)) - .5) * k);
 } else if(uFinish == 4){                                   // Geneva stripes
  vec3 d = normalize(uDir), s = normalize(cross(vec3(0,1,0), d)); float x = dot(vP, s) / uScale, k = fract(x), a = (k-.5);
  T = normalize(d + s*a*1.6); N = normalize(N + s * a * uBump * step(.8, N.y)); rough *= .9 + .25*n1(dot(vP, d)*9. + floor(x)*7. + k*40.);
 } else if(uFinish == 5){                                   // perlage: overlapping polished spots
  if(N.y > .8){ vec2 q = vP.xz / uScale; vec2 best = vec2(0); float top = -1.;
   for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c = floor(q)+vec2(i,j)+.5; float d = length(q-c), o = h1(dot(c, vec2(1.,57.)))*.2 + c.x*.01; if(d<.78 && c.x*1. + c.y*.013 > top - 1e9 && (best == vec2(0) || c.x + c.y*.1 > best.x + best.y*.1)) { best = c; } }
   vec2 dq = q - best; float d = length(dq); vec3 rr = vec3(dq.x, 0, dq.y)/max(d,1e-4); T = normalize(cross(vec3(0,1,0), rr)+1e-5);
   N = normalize(N + rr * ((n1(d*22.+best.x*3.)-.5)*uBump*smoothstep(.9,.25,px*22./uScale) + smoothstep(.68,.78,d)*.12)); }
 } else if(uFinish == 6){                                   // printed or engraved label, mapped over uv or over the top face
  vec2 q = uMapT.z > 0. ? vec2(vC.x, vC.z)*uMapT.zw + uMapT.xy : vUv*vec2(1.) ; vec4 m = texture(uMap, q); float on = uMapT.z > 0. ? smoothstep(.8,.9,dot(N,A)) : 1.;
  alb = mix(alb, uInk.r < 0. ? m.rgb : uInk, m.a*on); rough = mix(rough, .5, m.a*on*.6); metal *= 1. - m.a*on;
  float k = n3(vP*uScale) - .5; N = normalize(N + vec3(k, 0., n3(vP*uScale+9.)-.5) * uBump * smoothstep(.9,.25,px*uScale));
 } else if(uFinish == 7){                                   // circuit board: r silkscreen, g bare gold, b copper under the mask
  vec2 q = vC.xz*uMapT.zw + uMapT.xy, e = vec2(.035)*uMapT.zw; float on = smoothstep(.8,.9,dot(N,A)); vec4 m = texture(uMap, q);
  float hx = texture(uMap, q+vec2(e.x,0)).b - texture(uMap, q-vec2(e.x,0)).b, hz = texture(uMap, q+vec2(0,e.y)).b - texture(uMap, q-vec2(0,e.y)).b;
  N = normalize(N - vec3(hx,0,hz)*.32*on); alb = mix(alb, uColor*1.9+vec3(.01,.03,.03), m.b*on*.75);
  float w = n3(vP*30.)-.5; N = normalize(N + vec3(w,0,n3(vP*30.+5.)-.5)*.03);
  alb = mix(alb, vec3(1.,.77,.40), m.g*on); metal = mix(metal, 1., m.g*on); rough = mix(rough, .24, m.g*on);
  alb = mix(alb, vec3(.86,.89,.88), m.r*on); rough = mix(rough, .55, m.r*on);
 } else if(uFinish == 8){                                   // light travelling inside a conductor or a fibre
  float d = uPulse.x - vUv.x*uPulse.w, p = exp(-max(d,0.)/uPulse.y) * smoothstep(-.6, .15, d) ; emit = vec3(uEmit.r, mix(uEmit.r*.36, uEmit.g, clamp(p,0.,1.)), uEmit.b) * p * uPulse.z;
 }
 if(uDust > 0.){ float d = n3(vP*3.1)*n3(vP*.7+3.); rough = clamp(rough + (d-.25)*uDust, .03, 1.); }
 // never let the normal turn away from the camera
 vec3 V = normalize(cameraPosition - vP); float nv = dot(N, V); if(nv < .02) N = normalize(N + V*(.02-nv));
 o0 = vec4(alb, metal); o1 = vec4(N, max(rough, .035)); o2 = vec4(normalize(T - N*dot(N,T)), an); o3 = vec4(emit, 1.); o4 = vec4(vZ,0,0,1);
}`;

// The studio: a cool sky, one big soft light, a warm strip, a cool strip and dark flags for contrast.
export const STUDIO = `
uniform vec3 uKeyDir; uniform float uKey, uWarm, uCool, uFill;
float card(vec3 d, vec3 c, vec3 up, vec2 h, float soft){ float z = dot(d,c); if(z<=.02) return 0.; vec3 u = normalize(cross(up,c)), v = cross(c,u); vec2 q = abs(vec2(dot(d,u),dot(d,v))/z); vec2 e = 1.-smoothstep(h-soft, h+soft, q); return e.x*e.y; }
vec3 studio(vec3 d){
 float e = d.y, s = smoothstep(-.8,.8,d.x);
 vec3 horizon = mix(vec3(.20,.44,.84), vec3(1.15,.52,.34), s), mid = mix(vec3(.50,.74,1.05), vec3(1.18,.84,.68), s)*1.12, high = mix(vec3(.09,.18,.32), vec3(.20,.18,.26), s);
 vec3 back = mix(horizon, mid, smoothstep(.04,.44,e)); back = mix(back, high, smoothstep(.50,.90,e));
 vec3 front = mix(vec3(.19,.24,.31), vec3(.06,.085,.13), smoothstep(-.1,.6,e));
 vec3 c = mix(front, back, smoothstep(.4,-.4,d.z)); c = mix(c, mix(vec3(.10,.14,.19), vec3(.24,.18,.16), s), smoothstep(.03,-.25,e)); c *= uFill;
 vec3 k = normalize(uKeyDir); float z = max(dot(d,k),.02); vec3 u = normalize(cross(vec3(0,1,0),k)), v = cross(k,u); vec2 q = vec2(dot(d,u),dot(d,v))/z;
 c += card(d,k,vec3(0,1,0),vec2(.85,.5),.10) * mix(vec3(1.,.94,.88), vec3(.82,.91,1.), smoothstep(-.9,.9,q.x)) * mix(.45,1.3,smoothstep(-.5,.5,q.y)) * uKey;
 c += card(d,normalize(vec3(.95,.28,-.35)),vec3(0,1,0),vec2(.15,.95),.06) * vec3(1.,.58,.34) * uWarm;
 c += card(d,normalize(vec3(-.9,.42,-.55)),vec3(0,1,0),vec2(.12,1.1),.05) * vec3(.50,.76,1.) * uCool;
 return c; }
`;

const LIGHT = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o;
uniform sampler2D g0,g1,g2,g3,g4,prev,noise; uniform mat4 V; uniform vec4 pj; uniform vec2 res; uniform float pass, near, reach; uniform vec3 eye;
uniform vec3 bgA,bgB,bgC; uniform vec4 lampP[6]; uniform vec3 lampC[6];
${STUDIO}
float bn(int d){ return texelFetch(noise, (ivec2(gl_FragCoord.xy) + ivec2(d*23, d*41)) & 63, 0).r; }
float seq(float f){ int d = int(f); float k = d==0||d==3 ? .7548776662 : d==1||d==4 ? .5698402909 : .6180339887; return fract(bn(d) + (pass+.5)*k); }
vec2 toUv(vec3 p){ return (vec2(pj.x*p.x, pj.y*p.y)/-p.z - pj.zw)*.5+.5; }
vec3 at(vec2 uv, float z){ vec2 n = uv*2.-1.; return vec3((n.x+pj.z)/pj.x*z, (n.y+pj.w)/pj.y*z, -z); }
bool march(vec3 p, vec3 d, float maxd, float jit, out vec2 hit){
 float e = maxd; if(p.z + d.z*e > -near) e = (-near - p.z)/d.z; vec3 q = p + d*e; vec2 a = toUv(p), b = toUv(q); float ka = -1./p.z, kb = -1./q.z;
 vec2 dir = b-a; float tm = 1.; if(dir.x>0.) tm=min(tm,(1.-a.x)/dir.x); if(dir.x<0.) tm=min(tm,-a.x/dir.x); if(dir.y>0.) tm=min(tm,(1.-a.y)/dir.y); if(dir.y<0.) tm=min(tm,-a.y/dir.y);
 float len = length(dir*tm*res); if(len < 1.) return false;
 const int S = STEPS; float tp = 0., zp = -p.z;
 for(int i=0;i<S;i++){ float f = (float(i)+jit)/float(S); float t = tm*f*mix(f,1.,.18); t = max(t, 1.2*float(i+1)/len*tm); if(t>tm) return false;
  vec2 uv = a+dir*t; float z = 1./mix(ka,kb,t), s = textureLod(g4, uv, 0.).r, dz = z - s;
  float th = max(1.1, abs(z-zp)*1.5);
  if(dz > .012*z*.02+.02 && dz < th){ float lo=tp, hi=t; for(int k=0;k<4;k++){ float m=(lo+hi)*.5; float zz=1./mix(ka,kb,m); if(zz > textureLod(g4,a+dir*m,0.).r) hi=m; else lo=m; } hit = a+dir*hi; return true; }
  tp = t; zp = z; }
 return false; }
vec3 rad(vec3 P, vec3 L, float maxd, float jit){ vec2 h; if(march(P, mat3(V)*L, maxd, jit, h)) return min(textureLod(prev, h, 0.).rgb, vec3(6.)); return studio(L); }
void main(){
 ivec2 ip = ivec2(gl_FragCoord.xy); float z = texelFetch(g4, ip, 0).r;
 if(z > 9e3 || z <= 0.){ vec2 u = gl_FragCoord.xy/res; vec3 c = mix(mix(bgA,bgB,smoothstep(0.,1.,u.x*.8+u.y*.25)), bgC, smoothstep(.55,0.,u.y)); o = vec4(c,1); return; }
 vec4 a = texelFetch(g0,ip,0), n = texelFetch(g1,ip,0), t = texelFetch(g2,ip,0), em = texelFetch(g3,ip,0);
 vec3 N = normalize(n.xyz), Pv = at(gl_FragCoord.xy/res, z), Vw = normalize(-(transpose(mat3(V))*Pv)), T = normalize(t.xyz - N*dot(N,t.xyz)), B = cross(N,T);
 float rr = n.w*n.w, ax = max(rr*(1.-.92*t.w), .0012), ay = max(rr, .0012); vec3 F0 = mix(vec3(.045), a.rgb, a.w), c = em.rgb;
 vec3 P0 = Pv + mat3(V)*N*(.0009*z+.004);
 // specular: visible normals of an anisotropic GGX
 vec3 v = vec3(dot(Vw,T),dot(Vw,B),max(dot(Vw,N),.02)); vec3 vh = normalize(vec3(ax*v.x, ay*v.y, v.z)); float l2 = vh.x*vh.x+vh.y*vh.y;
 vec3 t1 = l2>0. ? vec3(-vh.y,vh.x,0)/sqrt(l2) : vec3(1,0,0), t2 = cross(vh,t1); float u1 = seq(0.), u2 = seq(1.), rd = sqrt(u1), ph = 6.2831853*u2;
 float p1 = rd*cos(ph), p2 = rd*sin(ph), s = .5*(1.+vh.z); p2 = (1.-s)*sqrt(1.-p1*p1)+s*p2; vec3 nh = p1*t1+p2*t2+sqrt(max(0.,1.-p1*p1-p2*p2))*vh;
 vec3 h = normalize(vec3(ax*nh.x, ay*nh.y, max(0.,nh.z))), l = reflect(-v,h);
 vec3 F = F0 + (1.-F0)*pow(1.-max(dot(v,h),0.),5.);
 if(l.z > 0.){ float la = sqrt(1.+(ax*ax*l.x*l.x+ay*ay*l.y*l.y)/(l.z*l.z)), G = 2./(1.+la); vec3 L = T*l.x+B*l.y+N*l.z; c += F*G*min(rad(P0,L,reach,seq(2.)), vec3(24.)); }
 // diffuse: half the rays look for the key light, half cover the hemisphere
 if(a.w < .95){ vec3 k = normalize(uKeyDir), ku = normalize(cross(vec3(0,1,0),k)), kv = cross(k,ku), L; float e1 = seq(3.), e2 = seq(4.); vec2 H = vec2(.85,.5);
  if(seq(5.) < .5){ L = normalize(k + ku*(e1*2.-1.)*H.x + kv*(e2*2.-1.)*H.y); } else { float q = sqrt(e1), f = 6.2831853*e2; vec3 X = normalize(abs(N.y)<.9 ? cross(N,vec3(0,1,0)) : cross(N,vec3(1,0,0))), Y = cross(N,X); L = X*q*cos(f)+Y*q*sin(f)+N*sqrt(1.-e1); }
  float nl = dot(N,L); if(nl > 0.){ float ck = dot(L,k), pl = 0.; if(ck>.05){ vec2 q = abs(vec2(dot(L,ku),dot(L,kv))/ck); if(q.x<H.x&&q.y<H.y) pl = 1./(4.*H.x*H.y*ck*ck*ck); } float pdf = .5*pl+.5*nl/3.14159265; c += (1.-F)*(1.-a.w)*a.rgb*nl/3.14159265/pdf*min(rad(P0,L,reach,seq(6.)),vec3(16.)); } }
 vec3 Nv = mat3(V)*N, Wv = normalize(-Pv);
 for(int i=0;i<6;i++){ if(lampC[i].r <= 0.) continue; vec3 d = (V*vec4(lampP[i].xyz,1.)).xyz - Pv; float d2 = dot(d,d), dl = sqrt(d2), nl = dot(Nv, d/dl); if(nl <= 0. || d2 > 1600.) continue;
  vec3 H = normalize(d/dl + Wv); float al = clamp(rr + lampP[i].w/(2.*dl), .02, 1.), nh = dot(Nv,H), dn = nh*nh*(al*al-1.)+1., D = rr*rr/(3.14159265*dn*dn) , fall = smoothstep(1600., 100., d2);
  c += lampC[i]*fall/(d2 + lampP[i].w*lampP[i].w)*nl*((1.-a.w)*a.rgb/3.14159265 + F0*D*.25); }
 o = vec4(min(c, vec3(30.)), 1.);
}`;

// Void and cluster dither, 64 x 64
function blueNoise(n = 64) {
  const N = n * n, e = new Float32Array(N), on = new Uint8Array(N), rank = new Float32Array(N), lut = new Float32Array(N); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.min(x, n - x), b = Math.min(y, n - y); lut[y * n + x] = Math.exp(-(a * a + b * b) / 4.5); }
  const add = (i, s) => { const cx = i % n, cy = i / n | 0; for (let y = 0; y < n; y++) { const r = ((y - cy + n) % n) * n; for (let x = 0; x < n; x++) e[y * n + x] += s * lut[r + (x - cx + n) % n]; } };
  const pick = (want, max) => { let b = -1, v = max ? -1e9 : 1e9; for (let i = 0; i < N; i++) if (on[i] === want && (max ? e[i] > v : e[i] < v)) { v = e[i]; b = i; } return b; };
  const n0 = N / 10 | 0; for (let k = 0; k < n0;) { const i = rnd() * N | 0; if (!on[i]) { on[i] = 1; add(i, 1); k++; } }
  for (let k = 0; k < 2000; k++) { const a = pick(1, true); on[a] = 0; add(a, -1); const b = pick(0, false); on[b] = 1; add(b, 1); if (a === b) break; }
  const on0 = on.slice(), e0 = e.slice(); for (let k = n0 - 1; k >= 0; k--) { const a = pick(1, true); on[a] = 0; add(a, -1); rank[a] = k; }
  on.set(on0); e.set(e0); for (let k = n0; k < N; k++) { const b = pick(0, false); on[b] = 1; add(b, 1); rank[b] = k; }
  for (let i = 0; i < N; i++) rank[i] = (rank[i] + .5) / N;
  const t = new THREE.DataTexture(rank, n, n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

const QUAD = `out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;

const GLASS = `precision highp float; precision highp sampler2D; in vec3 vC, vA, vN, vP; in vec2 vUv; in float vZ; out vec4 o;
uniform sampler2D lit, g4; uniform vec2 res; uniform vec4 pj; uniform mat4 V; uniform vec3 uTint; uniform float uR, uBend, uShell, uGlow; uniform vec3 uColor;
${STUDIO}
void main(){ ivec2 ip = ivec2(gl_FragCoord.xy); if(vZ > texelFetch(g4, ip, 0).r + .03) discard;
 vec3 N = normalize(gl_FrontFacing ? vN : -vN), W = normalize(cameraPosition - vP); float nv = clamp(dot(N,W),0.,1.), F = .04 + .96*pow(1.-nv,5.);
 vec3 R = reflect(-W,N), refl = min(studio(R), vec3(14.));
 if(uShell > 0.){ float edge = pow(1.-nv, 2.2); o = vec4(refl*F + uTint*edge*.10*uShell, clamp(F + edge*.34*uShell, 0., 1.)); return; }
 vec3 Nv = mat3(V)*N; vec2 uv = gl_FragCoord.xy/res; vec2 off = -Nv.xy*uBend*uR*vec2(pj.x,pj.y)/vZ*.5; vec2 q = clamp(uv+off, .001, .999);
 vec3 back = textureLod(lit, q, 0.).rgb; float ch = 2.*uR*nv; vec3 tr = exp(-uTint*ch); vec3 through = refract(-W,N,.68); back = mix(back, studio(normalize(through+vec3(0,.35,0))), .28);
 o = vec4(back*tr + refl*F + uColor*uGlow, 1.); }`;

const BLIT = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float k; void main(){ o = vec4(textureLod(t, vUv, 0.).rgb*k, k); }`;
const ADD = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D t, g4, noise; uniform vec2 res; uniform float pass, focus, lens, gap;
void main(){ ivec2 ip = ivec2(gl_FragCoord.xy); float z = texelFetch(g4, ip, 0).r; if(z <= 0.) z = 1e4; float c = abs(1./focus - 1./z)*lens*gap;
 vec2 b = fract(vec2(texelFetch(noise, (ip+ivec2(11,3))&63, 0).r, texelFetch(noise, (ip+ivec2(37,53))&63, 0).r) + (pass+.5)*vec2(.7548776662,.5698402909));
 vec2 d = sqrt(b.x)*vec2(cos(b.y*6.2831853), sin(b.y*6.2831853)), uv = vUv + d*c/res; float zs = textureLod(g4, uv, 0.).r; if(zs <= 0.) zs = 1e4; float cs = abs(1./focus - 1./zs)*lens*gap;
 if(cs < c*length(d)*.8) uv = vUv; o = vec4(textureLod(t, uv, 0.).rgb, 1.); }`;
const NORM = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ vec4 c = textureLod(t, vUv, 0.); o = vec4(c.rgb/max(c.a,1e-4), 1.); }`;
const SMOOTH = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D t, g4; uniform vec2 res; uniform float amount, focus, lens;
float coc(vec2 uv){ float z = textureLod(g4, uv, 0.).r; if(z <= 0.) z = 1e4; return abs(1./focus - 1./z)*lens; }
void main(){ vec3 c = textureLod(t, vUv, 0.).rgb; if(amount <= 0.){ o = vec4(c,1.); return; } float lc = dot(c, vec3(.3,.6,.1)) + .02, b = coc(vUv), wide = smoothstep(2., 9., b), R = mix(1.6, min(b*.32, 11.), wide); vec3 s = c; float w = 1.;
 for(int i=1;i<44;i++){ float r = sqrt(float(i)/44.), f = float(i)*2.399963; vec2 q = vUv + vec2(cos(f), sin(f))*r*(R+.6)/res; vec3 x = textureLod(t, q, 0.).rgb; float d = length(x-c)/lc, keep = exp(-d*d/(amount*amount)), like = smoothstep(.35, .75, coc(q)/max(b,.01)); float k = mix(keep, like, wide)*exp(-r*r*1.1); s += x*k; w += k; }
 o = vec4(s/w, 1.); }`;
const BLUR = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 d; uniform float cut; void main(){ vec3 c = vec3(0); float w = 0.; for(int i=-10;i<=10;i++){ float k = exp(-float(i*i)/42.); vec3 s = textureLod(t, vUv + d*float(i), 0.).rgb; if(cut>0.){ float l = max(s.r,max(s.g,s.b)); s *= smoothstep(cut, cut*3., l); s = min(s, vec3(12.)); } c += s*k; w += k; } o = vec4(c/w, 1.); }`;
const POST = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, b1, b2; uniform float expo, bloom, vig, sat; uniform vec2 res;
vec3 curve(vec3 x){ x = max(x, 0.); vec3 a = x*(2.45*x+.05), b = x*(2.38*x+.62)+.13; return a/b; }
void main(){ vec3 c = textureLod(t, vUv, 0.).rgb; c += (textureLod(b1, vUv, 0.).rgb*.55 + textureLod(b2, vUv, 0.).rgb*.45)*bloom; c *= expo;
 vec2 q = vUv-.5; c *= 1. - vig*dot(q,q); float l = dot(c, vec3(.2126,.7152,.0722)); vec3 m = curve(c); float ml = curve(vec3(l)).r; m = mix(m, vec3(ml), smoothstep(.75, 1.25, ml)*.35);
 c = pow(clamp(m, 0., 1.), vec3(1./2.2)); c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, sat); c += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))-.5)/255.; o = vec4(c, 1.); }`;

export class Studio {
  constructor(canvas, w, h, { steps = 26 } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(w, h, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    const gl = this.gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    this.w = w; this.h = h;
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }, lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.g = new THREE.WebGLRenderTarget(w, h, { ...near, count: 5, type: THREE.HalfFloatType, depthBuffer: true });
    this.g.textures[4].type = THREE.FloatType; this.g.textures[4].format = THREE.RedFormat; this.g.textures[4].internalFormat = 'R32F';
    this.lit = new THREE.WebGLRenderTarget(w, h, { ...lin, type: THREE.HalfFloatType });
    this.comp = new THREE.WebGLRenderTarget(w, h, { ...lin, type: THREE.HalfFloatType });
    this.acc = new THREE.WebGLRenderTarget(w, h, { ...near, type: THREE.FloatType });
    this.avg = new THREE.WebGLRenderTarget(w, h, { ...lin, type: THREE.HalfFloatType });
    const s = [Math.ceil(w / 4), Math.ceil(h / 4)], s2 = [Math.ceil(w / 12), Math.ceil(h / 12)];
    this.b = [s, s, s2, s2].map(q => new THREE.WebGLRenderTarget(q[0], q[1], { ...lin, type: THREE.HalfFloatType }));
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.look = { uKeyDir: { value: new THREE.Vector3(-.35, 1, .25) }, uKey: { value: 5 }, uWarm: { value: 7 }, uCool: { value: 5 }, uFill: { value: 1 } };
    const T = this.g.textures, q = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    const col = c => ({ value: new THREE.Vector3(...c) });
    this.light = q(LIGHT.replace('STEPS', steps), { ...this.look, g0: { value: T[0] }, g1: { value: T[1] }, g2: { value: T[2] }, g3: { value: T[3] }, g4: { value: T[4] }, prev: { value: this.avg.texture }, noise: { value: blueNoise() }, V: { value: new THREE.Matrix4() }, pj: { value: new THREE.Vector4() }, res: { value: new THREE.Vector2(w, h) }, pass: { value: 0 }, near: { value: 1 }, reach: { value: 70 }, eye: { value: new THREE.Vector3() }, lampP: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1)) }, lampC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, bgA: col([.56, .78, 1.0]), bgB: col([1.06, .78, .63]), bgC: col([.68, .75, .84]) });
    this.blit = q(BLIT, { t: { value: null }, k: { value: 1 } });
    this.add = q(ADD, { t: { value: null }, g4: { value: T[4] }, noise: this.light.uniforms.noise, res: { value: new THREE.Vector2(w, h) }, pass: { value: 0 }, focus: { value: 1 }, lens: { value: 0 }, gap: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    this.norm = q(NORM, { t: { value: this.acc.texture } });
    this.blur = q(BLUR, { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.post = q(POST, { t: { value: this.avg.texture }, b1: { value: this.b[1].texture }, b2: { value: this.b[3].texture }, expo: { value: 1 }, bloom: { value: .12 }, vig: { value: .35 }, sat: { value: 1.12 }, res: { value: new THREE.Vector2(w, h) } });
    this.smooth = q(SMOOTH, { t: { value: this.avg.texture }, g4: { value: T[4] }, focus: { value: 1 }, lens: { value: 0 }, res: { value: new THREE.Vector2(w, h) }, amount: { value: .16 } }); this.clean = new THREE.WebGLRenderTarget(w, h, { ...lin, type: THREE.HalfFloatType }); this.post.uniforms.t.value = this.clean.texture;
    this.scene = new THREE.Scene(); this.glass = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, w / h, 4, 900);
  }
  lamp(i, p, c, k = 1, size = 1.2) { const u = this.light.uniforms; u.lampP.value[i].set(p[0], p[1], p[2], size); u.lampC.value[i].set(c[0] * k, c[1] * k, c[2] * k); }
  metal(o = {}) {
    const f = { color: [.8, .8, .8], emit: [0, 0, 0], dir: [1, 0, 0], ink: [0, 0, 0], metal: 1, rough: .3, aniso: 0, bump: 0, scale: 6, dust: .1, finish: 0, map: null, mapT: [0, 0, 0, 0], pulse: [0, 1, 0, 1], ...o }, v = a => new THREE.Vector3(...a);
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: GBUF, side: o.double ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uColor: { value: v(f.color) }, uEmit: { value: v(f.emit) }, uDir: { value: v(f.dir) }, uInk: { value: v(f.ink) }, uMetal: { value: f.metal }, uRough: { value: f.rough }, uAniso: { value: f.aniso }, uBump: { value: f.bump }, uScale: { value: f.scale }, uDust: { value: f.dust }, uFinish: { value: f.finish }, uMap: { value: f.map }, uMapT: { value: new THREE.Vector4(...f.mapT) }, uPulse: { value: new THREE.Vector4(...f.pulse) } } });
  }
  clear(o = {}) {
    const f = { tint: [.02, .02, .02], r: 1, bend: .8, shell: 0, glow: 0, color: [1, .6, .2], ...o }, shell = f.shell > 0;
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: GLASS, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: shell ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor, side: THREE.FrontSide, uniforms: { ...this.look, lit: { value: this.lit.texture }, g4: { value: this.g.textures[4] }, res: { value: new THREE.Vector2(this.w, this.h) }, pj: this.light.uniforms.pj, V: this.light.uniforms.V, uTint: { value: new THREE.Vector3(...f.tint) }, uR: { value: f.r }, uBend: { value: f.bend }, uShell: { value: f.shell }, uGlow: { value: f.glow }, uColor: { value: new THREE.Vector3(...f.color) } } });
  }
  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  wait() { const b = new Uint8Array(4); this.r.setRenderTarget(null); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, b); }
  // shot: { eye, at, fov, focus (distance or point), aperture (lens radius in mm) }
  async frame(shotAt, animate, t, { spp = 32, shutter = 0, expo = 1, bloom = .12, vig = .35, onpass } = {}) {
    const { r, cam } = this, L = this.light.uniforms, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), eye = new THREE.Vector3(), at = new THREE.Vector3();
    const vdc = i => { let v = 0, f = .5; i++; while (i) { v += f * (i & 1); i >>= 1; f /= 2; } return v; };
    r.setRenderTarget(this.acc); r.setClearColor(0, 0); r.clear();
    for (let i = 0; i < spp; i++) {
      const tt = t + shutter * (vdc(i) - .5), shot = shotAt(tt); animate(tt);
      eye.set(...shot.eye); at.set(...shot.at); cam.fov = shot.fov; cam.position.copy(eye); cam.up.set(shot.roll || 0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      cam.matrixWorld.extractBasis(X, Y, Z); const focus = Array.isArray(shot.focus) ? new THREE.Vector3(...shot.focus).sub(eye).dot(Z.clone().negate()) : shot.focus;
      const rad = Math.sqrt((i + .5) / spp) * shot.aperture, a = i * 2.399963 + .7, lx = rad * Math.cos(a), ly = rad * Math.sin(a), e = cam.projectionMatrix.elements;
      const jx = ((i * .7548776662 + .5) % 1 - .5) * 2 / this.w, jy = ((i * .5698402909 + .5) % 1 - .5) * 2 / this.h;
      cam.position.addScaledVector(X, lx).addScaledVector(Y, ly); cam.matrixAutoUpdate = false; cam.updateMatrix(); cam.updateMatrixWorld(true); cam.matrixAutoUpdate = true;
      e[8] -= e[0] * lx / focus + jx; e[9] -= e[5] * ly / focus + jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      L.V.value.copy(cam.matrixWorldInverse); L.pj.value.set(e[0], e[5], e[8], e[9]); L.pass.value = i; L.near.value = cam.near;
      r.setRenderTarget(this.g); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam);
      this.draw(this.light, this.lit);
      this.blit.uniforms.t.value = this.lit.texture; this.blit.uniforms.k.value = 1; this.draw(this.blit, this.comp);
      r.setRenderTarget(this.comp); r.render(this.glass, cam);
      { const a = this.add.uniforms; a.t.value = this.comp.texture; a.pass.value = i; a.focus.value = focus; a.lens.value = shot.aperture * e[5] * this.h / 2; a.gap.value = 1.25 / Math.sqrt(spp); this.draw(this.add, this.acc); }
      if (i < 4 || i % 6 === 5 || i === spp - 1) this.draw(this.norm, this.avg);
      if (i % 4 === 3) { this.wait(); onpass?.(i); await 0; }
    }
    { // depth through the middle of the lens guides the smoothing
      const shot = shotAt(t); animate(t); eye.set(...shot.eye); at.set(...shot.at); cam.fov = shot.fov; cam.position.copy(eye); cam.lookAt(at); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); cam.matrixWorld.extractBasis(X, Y, Z);
      r.setRenderTarget(this.g); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); const u = this.smooth.uniforms; u.focus.value = Array.isArray(shot.focus) ? new THREE.Vector3(...shot.focus).sub(eye).dot(Z.negate()) : shot.focus; u.lens.value = shot.aperture * cam.projectionMatrix.elements[5] * this.h / 2;
    }
    this.draw(this.smooth, this.clean);
    const B = this.blur.uniforms, go = (src, dst, dx, dy, cut) => { B.t.value = src.texture; B.d.value.set(dx, dy); B.cut.value = cut; this.draw(this.blur, dst); };
    go(this.clean, this.b[0], 1.6 / this.w, 0, 1.15); go(this.b[0], this.b[1], 0, 1.6 / this.h * 1, 0); go(this.b[1], this.b[2], 5 / this.w, 0, 0); go(this.b[2], this.b[3], 0, 5 / this.h, 0);
    const O = this.post.uniforms; O.expo.value = expo; O.bloom.value = bloom; O.vig.value = vig; this.draw(this.post, null); this.wait();
  }
}
