(() => {
'use strict';
const el = document.querySelector('[data-fig="carve"]');
if (!el) return;
const box = el.querySelector('.cv'), out = el.querySelector('.val'), [bAuto, bReset] = el.querySelectorAll('button');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const B = [0.62, 0.80, 0.40];
const GW = 232, GH = 300;
const cut = new Float32Array(GW * GH);
const goal = new Float32Array(GW * GH);
const inFig = new Uint8Array(GW * GH);
let figCount = 0;

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
function capsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
function ellipsoid(px, py, pz, rx, ry, rz) {
  const k0 = len3(px / rx, py / ry, pz / rz), k1 = len3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k0 * (k0 - 1) / k1;
}
function figure(x, y, z) {
  let d = ellipsoid(x - 0.02, y + 0.30, z, 0.36, 0.30, 0.25);
  d = smin(d, capsule(x, y, z, 0.0, -0.20, 0.0, -0.10, 0.28, 0.02, 0.15), 0.22);
  d = smin(d, capsule(x, y, z, -0.10, 0.28, 0.02, -0.24, 0.50, 0.06, 0.085), 0.16);
  d = smin(d, capsule(x, y, z, 0.16, -0.12, -0.02, 0.27, 0.22, 0.0, 0.10), 0.14);
  const hx = x - 0.10, hy = y + 0.26;
  const hole = Math.max(Math.sqrt(hx * hx + hy * hy) - 0.085, Math.abs(z) - 0.5);
  const h = Math.max(0.06 - Math.abs(-hole - d), 0) / 0.06;
  return Math.max(d, -hole) + h * h * 0.06 * 0.25;
}
function bake() {
  const D = 2 * B[2];
  let n = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = ((i + 0.5) / GW * 2 - 1) * B[0], y = (1 - (j + 0.5) / GH * 2) * B[1];
    let z = B[2], hit = -1;
    for (let k = 0; k < 64 && z > -B[2]; k++) { const d = figure(x, y, z); if (d < 0.002) { hit = z; break; } z -= Math.max(d, 0.004); }
    const id = j * GW + i;
    if (hit > -2 && hit !== -1) { inFig[id] = 1; n++; goal[id] = Math.min(1, (B[2] - hit) / D); }
    else { inFig[id] = 0; goal[id] = 1; }
  }
  figCount = n;
}

const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;
const FS = `#version 300 es
precision highp float;
in vec2 v;out vec4 o;
uniform vec2 R;uniform float T;uniform vec2 Cam;uniform sampler2D Cut;uniform vec3 Bx;uniform vec3 Ring;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float fig(vec3 p){
 float d=ell(p-vec3(.02,-.30,0),vec3(.36,.30,.25));
 d=smin(d,cap(p,vec3(0,-.20,0),vec3(-.10,.28,.02),.15),.22);
 d=smin(d,cap(p,vec3(-.10,.28,.02),vec3(-.24,.50,.06),.085),.16);
 d=smin(d,cap(p,vec3(.16,-.12,-.02),vec3(.27,.22,0),.10),.14);
 float hole=max(length(p.xy-vec2(.10,-.26))-.085,abs(p.z)-.5);
 return smax(d,-hole,.06);}
float cutAt(vec2 xy){vec2 uv=vec2(xy.x/Bx.x*.5+.5,.5-xy.y/Bx.y*.5);return texture(Cut,uv).r;}
float sbox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float blockD(vec3 p,out float carved){
 float d=sbox(p,Bx-.03)-.03;carved=0.;
 if(d<.12){d+=(fbm(p*7.)-.5)*.045+(n3(p*31.)-.5)*.008;}
 float c=cutAt(p.xy);
 float plane=p.z-(Bx.z-c*2.3*Bx.z)-.004;
 if(c>.001){float g=(n3(vec3(p.xy*55.,c*8.))-.5)*.006;plane+=g;}
 if(plane>d){carved=1.;}
 return max(d,plane);}
float plinthD(vec3 p){return sbox(p-vec3(0,-Bx.y-.045,0),vec3(Bx.x+.13,.045,Bx.z+.13))-.006;}
float floorD(vec3 p){return p.y+Bx.y+.09;}
vec2 map(vec3 p){
 float cv;float b=blockD(p,cv);float f=fig(p);float fl=floorD(p);
 vec2 r=vec2(f,1.);
 if(b<r.x)r=vec2(b,2.+cv);
 float pl=plinthD(p);if(pl<r.x)r=vec2(pl,4.);
 if(fl<r.x)r=vec2(fl,0.);
 return r;}
float mapS(vec3 p){float cv;return min(min(min(fig(p),blockD(p,cv)),plinthD(p)),floorD(p));}
vec3 nrm(vec3 p){vec2 e=vec2(.0012,0);return normalize(vec3(mapS(p+e.xyy)-mapS(p-e.xyy),mapS(p+e.yxy)-mapS(p-e.yxy),mapS(p+e.yyx)-mapS(p-e.yyx)));}
float shadow(vec3 ro,vec3 rd){float r=1.,t=.02;for(int i=0;i<36;i++){float h=mapS(ro+rd*t);r=min(r,10.*h/t);t+=clamp(h,.015,.2);if(r<.002||t>3.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<6;i++){float h=.025*float(i);s+=w*(h-mapS(p+n*h));w*=.7;}return clamp(1.-3.2*s,0.,1.);}
vec3 marble(vec3 p){
 float v=fbm(p*2.2)*2.;
 float v1=smoothstep(0.,.10,abs(sin(p.x*4.+p.y*7.+p.z*2.+v*4.2)));
 float v2=smoothstep(0.,.35,abs(sin(p.x*-3.+p.y*4.+p.z*5.+v*3.1+1.3)));
 vec3 base=vec3(.86,.84,.80)*(.93+.07*fbm(p*9.));
 vec3 c=mix(vec3(.46,.47,.50),base,.25+.75*v1);
 return mix(base*.9,c,.4+.6*v2);}
void main(){
 vec2 uv=(v*R)/R.y;
 float ya=Cam.x,pa=Cam.y;
 vec3 ta=vec3(0,-.02,0);
 vec3 ro=ta+3.2*vec3(sin(ya)*cos(pa),sin(pa),cos(ya)*cos(pa));
 vec3 fw=normalize(ta-ro),rt=normalize(cross(fw,vec3(0,1,0))),up=cross(rt,fw);
 vec3 rd=normalize(uv.x*rt+uv.y*up+2.55*fw);
 vec3 bg=mix(vec3(.050,.048,.046),vec3(.105,.100,.094),smoothstep(-.9,.6,uv.y));
 bg*=1.-.35*dot(uv*.6,uv*.6);
 float t=0.;vec2 h=vec2(-1);
 vec3 bb=Bx+vec3(.16,.2,.16);
 vec3 inv=1./rd;vec3 t0=(-bb-ro)*inv,t1=(bb-ro)*inv;vec3 tmn=min(t0,t1),tmx=max(t0,t1);
 float tn=max(max(tmn.x,tmn.y),tmn.z),tf=min(min(tmx.x,tmx.y),tmx.z);
 float tfl=(-Bx.y-.09-ro.y)/rd.y;
 vec3 col=bg;
 bool hit=false;
 if(tf>max(tn,0.)){
  t=max(tn,0.);
  for(int i=0;i<150;i++){vec3 p=ro+rd*t;h=map(p);if(h.x<.0005*t){hit=true;break;}t+=h.x*(h.y>2.5?.42:.72);if(t>tf)break;}
 }
 vec3 L=normalize(vec3(-.55,.75,.62));
 vec3 Lc=vec3(1.,.94,.84)*1.25;
 vec3 F=normalize(-rd+vec3(.25,.35,0));
 if(!hit&&tfl>0.&&rd.y<0.){t=tfl;h=vec2(0,0);hit=true;}
 if(hit){
  vec3 p=ro+rd*t;
  vec3 n=h.y<.5?vec3(0,1,0):nrm(p);
  float sh=shadow(p+n*.004,L);
  float oc=h.y<.5?1.:ao(p,n);
  float dif=max(dot(n,L),0.);
  float bac=max(dot(n,normalize(vec3(.6,.2,-.7))),0.);
  float sky=.5+.5*n.y;
  vec3 hv=normalize(L-rd);
  if(h.y<.5){
   float r=length(p.xz);
   vec3 fc=vec3(.075,.072,.068)*(1.-smoothstep(.5,2.6,r));
   float c=0.;for(int i=1;i<5;i++){float k=.06*float(i);c+=max(k-mapS(p+vec3(0,k,0)),0.);}
   float a=clamp(1.-c*3.,0.,1.);
   col=fc*(.25+.75*sh)*a+fc*.15;
   col=mix(col,bg,smoothstep(1.4,3.2,r));
  }else{
   vec3 alb=marble(p);
   float rough;float spec;
   if(h.y<1.5){rough=.12;spec=.5;}
   else if(h.y<2.5){alb*=.82;rough=.9;spec=.05;}
   else if(h.y<3.5){alb*=.9;rough=.55;spec=.14;}
   else{alb=vec3(.075,.074,.072);rough=.35;spec=.25;}
   float sp=pow(max(dot(n,hv),0.),mix(90.,6.,rough))*spec;
   float sss=pow(clamp(1.+dot(rd,n),0.,1.),2.)*.18;
   vec3 amb=vec3(.17,.18,.21)*sky*oc+vec3(.30,.28,.26)*max(dot(n,F),0.)*oc*1.3;
   col=alb*(Lc*dif*sh+amb+vec3(.10,.09,.08)*bac*oc)+Lc*sp*sh+alb*vec3(1.,.82,.66)*sss*oc;
   float rim=pow(1.-max(dot(n,-rd),0.),4.)*.14;col+=rim*vec3(.8,.85,1.)*oc;
  }
 }
 if(Ring.z>0.){
  float tz=(Bx.z-ro.z)/rd.z;vec3 q=ro+rd*tz;
  float dd=abs(length(q.xy-Ring.xy)-Ring.z);
  col=mix(col,vec3(.96,.94,.9),(1.-smoothstep(0.,.006,dd))*.55);
 }
 col=col/(1.+col*.55);
 col=pow(col,vec3(1./2.2));
 col+=(h3(vec3(gl_FragCoord.xy,T))-.5)/255.;
 o=vec4(col,1);}
`;

let gl, prog, tex, U = {}, cv, ov, ox, W = 0, H = 0, scale = 1, glOK = false;
function initGL() {
  cv = document.createElement('canvas'); ov = document.createElement('canvas');
  box.style.position = 'relative'; box.appendChild(cv); box.appendChild(ov);
  cv.style.cssText = 'display:block;width:100%;touch-action:none';
  ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  ox = ov.getContext('2d');
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['R', 'T', 'Cam', 'Cut', 'Bx', 'Ring'].forEach(k => U[k] = gl.getUniformLocation(prog, k));
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, GW, GH, 0, gl.RED, gl.FLOAT, cut);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.Cut, 0); gl.uniform3f(U.Bx, B[0], B[1], B[2]);
  return true;
}

const cam = { yaw: -0.32, pitch: 0.16, ty: -0.32, tp: 0.16 };
let ring = null, texDirty = true, chips = [], dust = [], vis = false, raf = 0, last = 0, T = 0, frameMs = 16, pct = 0, shown = -1;

function size() {
  const r = box.getBoundingClientRect();
  W = Math.max(10, Math.round(r.width)); H = Math.round(W < 600 ? W * 1.22 : Math.min(W * 0.62, innerHeight * 0.82));
  cv.style.height = H + 'px';
  const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * d * scale); cv.height = Math.round(H * d * scale);
  ov.width = Math.round(W * d); ov.height = Math.round(H * d); ox.setTransform(d, 0, 0, d, 0, 0);
}

function camPos() {
  const ro = [3.2 * Math.sin(cam.yaw) * Math.cos(cam.pitch), -0.02 + 3.2 * Math.sin(cam.pitch), 3.2 * Math.cos(cam.yaw) * Math.cos(cam.pitch)];
  const ta = [0, -0.02, 0], f = norm([ta[0] - ro[0], ta[1] - ro[1], ta[2] - ro[2]]), rt = norm(cross(f, [0, 1, 0])), up = cross(rt, f);
  return { ro, f, rt, up };
}
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function rayAt(px, py) {
  const c = camPos(), ux = (px / W * 2 - 1) * (W / H), uy = 1 - py / H * 2;
  const rd = norm([ux * c.rt[0] + uy * c.up[0] + 2.55 * c.f[0], ux * c.rt[1] + uy * c.up[1] + 2.55 * c.f[1], ux * c.rt[2] + uy * c.up[2] + 2.55 * c.f[2]]);
  return { ro: c.ro, rd };
}
function frontHit(px, py) {
  const { ro, rd } = rayAt(px, py), t = (B[2] - ro[2]) / rd[2];
  return [ro[0] + rd[0] * t, ro[1] + rd[1] * t];
}
function project(x, y, z) {
  const c = camPos(), d = [x - c.ro[0], y - c.ro[1], z - c.ro[2]];
  const zf = d[0] * c.f[0] + d[1] * c.f[1] + d[2] * c.f[2];
  const sx = (d[0] * c.rt[0] + d[1] * c.rt[1] + d[2] * c.rt[2]) / zf * 2.55, sy = (d[0] * c.up[0] + d[1] * c.up[1] + d[2] * c.up[2]) / zf * 2.55;
  return [(sx / (W / H) + 1) * W / 2, (1 - sy) * H / 2];
}

const R0 = 0.08;
function stamp(x, y, dx, dy, amt, cap) {
  const gx = (x / B[0] * 0.5 + 0.5) * GW, gy = (0.5 - y / B[1] * 0.5) * GH, rr = R0 / (2 * B[0]) * GW;
  const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const i0 = Math.max(0, Math.floor(gx - rr)), i1 = Math.min(GW - 1, Math.ceil(gx + rr)), j0 = Math.max(0, Math.floor(gy - rr)), j1 = Math.min(GH - 1, Math.ceil(gy + rr));
  let removed = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const ex = i + 0.5 - gx, ey = j + 0.5 - gy, d = Math.hypot(ex, ey) / rr;
    if (d >= 1) continue;
    const f = (1 - d * d) * (1 - d * d), teeth = 0.72 + 0.28 * Math.cos((ex * nx + ey * ny) * 2.1);
    const id = j * GW + i, lim = cap ? Math.min(1, cap[id]) : 1, c0 = cut[id];
    const c1 = Math.min(lim, c0 + amt * f * teeth);
    if (c1 > c0) { cut[id] = c1; removed += c1 - c0; }
  }
  if (removed > 0) texDirty = true;
  return removed;
}
function spawn(x, y, z, n) {
  const p = project(x, y, z);
  for (let k = 0; k < n && chips.length < 220; k++) chips.push({ x: p[0], y: p[1], vx: (Math.random() - .5) * 320, vy: -80 - Math.random() * 260, s: 1.6 + Math.random() * 4.2, r: Math.random() * 6.28, w: (Math.random() - .5) * 18, l: 1, a: .5 + Math.random() * .5 });
  for (let k = 0; k < 2 && dust.length < 90; k++) dust.push({ x: p[0], y: p[1], vx: (Math.random() - .5) * 40, vy: -10 - Math.random() * 30, s: 10 + Math.random() * 22, l: 1 });
}

let drag = null, auto = null, hover = null;
function down(e) {
  if (!glOK) return;
  stopAuto();
  const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  const q = frontHit(px, py); drag = { q, px, py }; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  carveAt(q, [1, 0], 0.22);
}
function carveAt(q, dir, amt) {
  if (Math.abs(q[0]) > B[0] + .05 || Math.abs(q[1]) > B[1] + .05) return;
  const rem = stamp(q[0], q[1], dir[0], dir[1], amt, baseCap);
  if (rem > 0.02) { const gi = Math.max(0, Math.min(GW - 1, Math.floor((q[0] / B[0] * .5 + .5) * GW))), gj = Math.max(0, Math.min(GH - 1, Math.floor((.5 - q[1] / B[1] * .5) * GH))); spawn(q[0], q[1], B[2] - cut[gj * GW + gi] * 2.3 * B[2], Math.min(6, 1 + rem * 0.4)); }
}
function move(e) {
  const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  if (!glOK) return;
  if (e.pointerType === 'mouse' && !drag) { cam.ty = -0.32 + (px / W - .5) * 0.34; cam.tp = 0.16 - (py / H - .5) * 0.14; }
  const q = frontHit(px, py);
  hover = (e.pointerType === 'mouse' && Math.abs(q[0]) < B[0] && Math.abs(q[1]) < B[1]) ? q : null;
  if (!drag) return;
  const dx = q[0] - drag.q[0], dy = q[1] - drag.q[1], dist = Math.hypot(dx, dy), n = Math.ceil(dist / 0.018);
  for (let k = 1; k <= n; k++) carveAt([drag.q[0] + dx * k / n, drag.q[1] + dy * k / n], [dx, dy], 0.075);
  drag.q = q;
}
function up() { drag = null; }

function startAuto() {
  auto = { level: 0, t: 0, s: [0, 0] };
  let lo = 1; for (let i = 0; i < cut.length; i += 7) lo = Math.min(lo, cut[i]); auto.level = lo;
  bAuto.classList.add('on'); bAuto.textContent = 'Stop carving'; bAuto.setAttribute('aria-pressed', 'true');
}
function stopAuto() { if (!auto) return; auto = null; bAuto.classList.remove('on'); bAuto.textContent = 'Carve for me'; bAuto.setAttribute('aria-pressed', 'false'); }
const capArr = new Float32Array(GW * GH), baseCap = new Float32Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) baseCap[j * GW + i] = (1 - (j + .5) / GH * 2) * B[1] < -0.585 ? 0.1 : 1;
function hh(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vn(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (hh(ix, iy) * (1 - ux) + hh(ix + 1, iy) * ux) * (1 - uy) + (hh(ix, iy + 1) * (1 - ux) + hh(ix + 1, iy + 1) * ux) * uy; }
function autoStep(dt) {
  auto.t += dt; auto.level = Math.min(1.08, auto.level + dt * 0.06);
  const L = auto.level, band = Math.floor(L / 0.07), ang = band * 1.13, ca = Math.cos(ang), sa = Math.sin(ang);
  let any = false;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const id = j * GW + i, u = i * ca + j * sa, w = -i * sa + j * ca, wob = vn(u * 0.06 + band * 7, w * 0.11) * 5;
    const g = (0.5 + 0.5 * Math.cos((w + wob) * 0.8)) * Math.max(0, vn(u * 0.05, w * 0.4 + band * 3) * 1.6 - 0.5);
    const tg = Math.min(baseCap[id], L - 0.022 * g);
    if (tg > cut[id]) { cut[id] = tg; any = true; }
  }
  if (any) texDirty = true;
  auto.s[0] += dt;
  if (auto.s[0] > 0.05) {
    auto.s[0] = 0;
    for (let k = 0; k < 3; k++) { const i = Math.random() * GW | 0, j = Math.random() * GH | 0, id = j * GW + i; if (cut[id] >= baseCap[id] || cut[id] < L - 0.06) continue; if (inFig[id] && cut[id] > goal[id]) continue; spawn((i / GW * 2 - 1) * B[0], (1 - j / GH * 2) * B[1], B[2] - cut[id] * 2.3 * B[2], 2); }
  }
  if (L >= 1.08) stopAuto();
}

function measure() {
  let n = 0; for (let i = 0; i < GW * GH; i++) if (inFig[i] && cut[i] >= goal[i] - 0.012) n++;
  pct = figCount ? n / figCount : 0;
  const P = Math.round(pct * 100);
  if (P !== shown) {
    shown = P;
    if (out) out.textContent = `${P}% uncovered, ` + (P < 30 ? 'barely begun' : P < 70 ? 'emerging' : P < 97 ? 'almost free' : 'finished?');
  }
}

function reset() {
  stopAuto(); cut.fill(0);
  const r = mulberry(7);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const y = j / GH; let c = 0;
    if (y < 0.06) c = 0.06 * (1 - y / 0.06) + r() * 0.02;
    cut[j * GW + i] = c;
  }
  texDirty = true; chips.length = 0; dust.length = 0; shown = -1; measure();
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function drawOverlay(dt) {
  ox.clearRect(0, 0, W, H);
  const floorY = project(0, -B[1], 0.3)[1];
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 6 * dt; p.s += 18 * dt; p.l -= dt * .55;
    if (p.l <= 0) { dust.splice(i, 1); continue; }
    const g = ox.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); g.addColorStop(0, `rgba(222,216,204,${.10 * p.l})`); g.addColorStop(1, 'rgba(222,216,204,0)');
    ox.fillStyle = g; ox.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
  }
  for (let i = chips.length - 1; i >= 0; i--) {
    const c = chips[i]; c.vy += 1100 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.w * dt;
    if (c.y > floorY && c.vy > 0) { c.y = floorY; c.vy *= -0.28; c.vx *= 0.6; c.w *= .5; if (Math.abs(c.vy) < 40) { c.vy = 0; c.l -= dt * 0.9; } }
    if (c.vy === 0) c.l -= dt * .8;
    if (c.l <= 0 || c.x < -20 || c.x > W + 20) { chips.splice(i, 1); continue; }
    ox.save(); ox.translate(c.x, c.y); ox.rotate(c.r); ox.globalAlpha = Math.min(1, c.l * 1.5) * c.a;
    ox.fillStyle = '#d9d3c7'; ox.beginPath(); ox.moveTo(-c.s * .5, -c.s * .3); ox.lineTo(c.s * .4, -c.s * .45); ox.lineTo(c.s * .55, c.s * .25); ox.lineTo(-c.s * .2, c.s * .4); ox.closePath(); ox.fill();
    ox.fillStyle = 'rgba(0,0,0,.28)'; ox.beginPath(); ox.moveTo(c.s * .55, c.s * .25); ox.lineTo(-c.s * .2, c.s * .4); ox.lineTo(0, 0); ox.closePath(); ox.fill();
    ox.restore();
  }
  ox.globalAlpha = 1;
}

function frame(ts) {
  raf = 0; if (!vis) return;
  const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; T += dt;
  if (auto) autoStep(dt);
  const k = 1 - Math.exp(-dt * 5);
  if (!RM && !drag && !hover) { cam.ty += (Math.sin(T * 0.23) * 0.06 - 0.32 - cam.ty) * 0.01; }
  cam.yaw += (cam.ty - cam.yaw) * k; cam.pitch += (cam.tp - cam.pitch) * k;
  if (texDirty) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RED, gl.FLOAT, cut); texDirty = false; measure(); }
  const t0 = performance.now();
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, T); gl.uniform2f(U.Cam, cam.yaw, cam.pitch);
  const hv = drag ? drag.q : hover; gl.uniform3f(U.Ring, hv ? hv[0] : 0, hv ? hv[1] : 0, hv ? R0 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  drawOverlay(dt);
  frameMs = frameMs * 0.92 + (performance.now() - t0 + dt * 1000) * 0.08;
  adapt();
  raf = requestAnimationFrame(frame);
}
let adaptT = 0;
function adapt() {
  if (++adaptT % 45) return;
  const ns = frameMs > 30 ? Math.max(0.45, scale - 0.12) : frameMs < 18 && scale < 1 ? Math.min(1, scale + 0.08) : scale;
  if (Math.abs(ns - scale) > 0.01) { scale = ns; size(); }
}

function fallback() {
  box.innerHTML = '';
  const img = document.createElement('img'); img.src = el.dataset.src + 'sculpture.webp'; img.alt = 'A smooth marble figure with a hole through it'; img.style.cssText = 'display:block;width:100%;max-width:520px;margin:0 auto';
  box.appendChild(img); el.querySelector('.ctl').hidden = true;
}

function boot() {
  try { glOK = initGL(); } catch (e) { console.error(e); glOK = false; }
  if (!glOK) { fallback(); return; }
  bake(); reset(); size(); scale = innerWidth < 700 ? 0.7 : 0.85; size();
  new ResizeObserver(size).observe(box);
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { hover = null; cam.ty = -0.32; cam.tp = 0.16; });
  bAuto.setAttribute('aria-pressed', 'false');
  bAuto.addEventListener('click', () => auto ? stopAuto() : startAuto());
  bReset.addEventListener('click', reset);
  new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; if (vis && !raf) { last = 0; raf = requestAnimationFrame(frame); } }), { rootMargin: '120px' }).observe(box);
}

boot();
})();
