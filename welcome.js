(() => {
'use strict';

const SCENES = [
  { id: 'hamon', name: 'Hamon 波紋', h: ['Throw', 'a stone.'], img: '/img/hamon-1.jpg', bg: '#243653', fg: '#F2ECDF', mode: 1, hint: 'Tap the water' },
  { id: 'kumo', name: 'Kumo', h: ['Stir', 'the ink.'], img: '/img/kumo-u5.jpg', bg: '#2B8592', fg: '#F4EEDF', mode: 0, hint: 'Stir with a finger' },
  { id: 'hanabi', name: 'Hanabi 花火', h: ['Light', 'one.'], img: '/img/hanabi-n110.jpg', bg: '#1C1B1F', fg: '#F1E9D6', mode: 2, hint: 'Tap to light it again' },
  { id: 'yosegi', name: 'Yosegi 寄木', h: ['Piece', 'by piece.'], img: '/img/yosegi-1.jpg', bg: '#C8502E', fg: '#FBF1DE', mode: 3, hint: 'Tap to take it apart' },
  { id: 'studio', name: '', h: ['Welcome', 'to the studio.'], img: '', bg: '#F2ECDF', fg: '#1D2A52', mode: 4, hint: '' }
];
const HOLD = 5200, REVEAL = 2.4;

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D uImg;uniform vec2 uRes,uPt;uniform vec4 uRect;uniform vec3 uBg,uInk[5];
uniform float uT,uTime,uMode,uHas,uSeed,uPush;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec4 art(vec2 p){vec2 u=(p-uRect.xy)/uRect.zw;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return vec4(texture2D(uImg,u).rgb,1.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  float k=clamp(uT,0.,1.),e=1.-pow(1.-k,3.),S=1.-e;
  float D=length(uRes),g=fbm(p*.012+uSeed);
  vec2 c=uPt;vec2 q=p;float m=1.;vec3 col=uBg;
  if(uMode<.5){
    vec2 d=q-c;float r=length(d),w=D*.18;
    q=c+rot(-(S*9.+uPush*3.)*w/(r+w))*d;
    q.x+=S*D*.05*sin(q.y*.018+uTime*.6);
    q.y+=S*D*.03*sin(q.x*.011-uTime*.4);
  }else if(uMode<1.5){
    float r=distance(p,c)+(g-.5)*D*.05,f=e*D*1.1;
    m=1.-smoothstep(f-D*.03,f,r);
    float band=sin((r-f)*.045)*exp(-abs(r-f)/(D*.08));
    q+=normalize(p-c+.001)*band*D*.025*(1.-k*.6);
  }else if(uMode<2.5){
    vec2 d=p-c;float r=length(d),a=atan(d.y,d.x);
    float pet=pow(.5+.5*cos(a*11.+uSeed*6.),2.5);
    float rr=r-D*.12*pet*S;
    m=1.-smoothstep(e*D*(.75+.35*pet)-D*.04,e*D*(.75+.35*pet),r+(g-.5)*D*.06);
    q=c+normalize(d+.001)*max(rr,0.);
  }else if(uMode<3.5){
    vec2 u=(p-uRect.xy)/uRect.zw;vec2 N=vec2(7.,5.);vec2 ci=floor(u*N);
    if(u.x>=0.&&u.y>=0.&&u.x<1.&&u.y<1.){
      float dl=h2(ci)*.45+(ci.x+ci.y)*.025,t=clamp((k*1.6-dl)/.7,0.,1.);
      float te=1.-pow(1.-t,4.);
      vec2 cc=(ci+.5)/N*uRect.zw+uRect.xy;vec2 l=p-cc;
      l=rot((1.-te)*(h2(ci+3.)-.5)*3.)*l/max(te,.001);
      vec2 cs=uRect.zw/N*.5;
      if(abs(l.x)>cs.x||abs(l.y)>cs.y){m=0.;}else{q=cc+l;}
      if(t<=0.)m=0.;
    }else m=0.;
  }
  if(uMode>3.5){
    float r=distance(p,c)+(g-.5)*D*.04;
    float w=D*.045,ph=(r-uTime*D*.03)/w;
    float id=floor(ph);float on=step(.5,fract(ph+(vn(vec2(id,p.y*.002))-.5)*.25));
    float reach=e*D*1.2;
    vec3 ink;
    if(mod(id,5.)<.5)ink=uInk[0];else if(mod(id,5.)<1.5)ink=uInk[1];else if(mod(id,5.)<2.5)ink=uInk[2];else if(mod(id,5.)<3.5)ink=uInk[3];else ink=uInk[4];
    float edge=1.-smoothstep(reach-D*.05,reach,r);
    float inner=smoothstep(D*.22,D*.3,r);
    col=mix(uBg,ink,on*edge*inner*(.82+.18*vn(p*.4)));
  }else if(uHas>.5){
    vec4 a=art(q);
    float lift=m*a.a;
    col=mix(uBg,a.rgb,lift);
  }
  float grain=vn(p*.9)*.6+vn(p*.31)*.4;
  col*=1.+(grain-.5)*.07;
  col+=(h2(p)-.5)*.025;
  gl_FragColor=vec4(col,1.);
}`;

function hex(c) { return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); }

function torn(color, seed) {
  let s = seed * 9301 + 49297, r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let d = 'M0 40 L0 ' + (18 + r() * 10).toFixed(1);
  for (let i = 1; i <= 70; i++) d += ' L' + (i / 70 * 100).toFixed(2) + ' ' + (10 + r() * 18 - (i % 9 === 0 ? 6 : 0)).toFixed(1);
  return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L100 40 Z" fill="${color}"/></svg>`;
}

window.Welcome = function (root, onLeave) {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.innerHTML = `<canvas class="wc-cv"></canvas>
  <div class="wc-sheet"><div class="wc-edge"></div></div>
  <a class="wc-mark" href="/" aria-label="Chista"><img src="/seal.png" alt="" width="34" height="35"></a>
  <button class="wc-skip" type="button">Skip</button>
  <div class="wc-tx"><p class="wc-nm"></p><h1 class="wc-h"></h1><div class="wc-row"><button class="wc-go" type="button">Enter the studio</button><span class="wc-hint"></span></div></div>
  <div class="wc-dots"></div>`;
  const cv = root.querySelector('.wc-cv'), sheet = root.querySelector('.wc-sheet'), edge = root.querySelector('.wc-edge');
  const tx = root.querySelector('.wc-tx'), nm = root.querySelector('.wc-nm'), hd = root.querySelector('.wc-h'), hint = root.querySelector('.wc-hint');
  const dots = root.querySelector('.wc-dots');
  SCENES.forEach(() => dots.appendChild(document.createElement('i')));

  const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  let prog, U = {}, tex, imgs = {}, W = 0, H = 0, dpr = 1;
  let si = -1, t0 = 0, now = 0, pt = [0, 0], push = 0, alive = true, timer = 0, raf = 0, sz = [1, 1];

  function load(src) {
    if (!src) return Promise.resolve(null);
    if (imgs[src]) return imgs[src];
    return imgs[src] = new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }
  SCENES.forEach(s => load(s.img));

  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
  }
  if (prog) {
    gl.useProgram(prog);
    ['uImg', 'uRes', 'uPt', 'uRect', 'uBg', 'uInk', 'uT', 'uTime', 'uMode', 'uHas', 'uSeed', 'uPush'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.uniform3fv(U.uInk, [].concat(...['#CA7462', '#E8B54A', '#2B8592', '#1D2A52', '#D9528A'].map(hex)));
  } else root.classList.add('flat');

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.75); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (prog) gl.viewport(0, 0, cv.width, cv.height);
  }
  addEventListener('resize', size); size();

  function rect() {
    const narrow = W < 820 || H > W * 1.1;
    let ax, ay, aw, ah;
    if (narrow) { ax = W * .06; ay = H * .1; aw = W * .88; ah = H * .48; }
    else { ax = W * .44; ay = H * .1; aw = W * .5; ah = H * .8; }
    const r = Math.min(aw / sz[0], ah / sz[1]), w = sz[0] * r, h = sz[1] * r;
    return [ax + (aw - w) / 2, ay + (ah - h) / 2, w, h];
  }

  function frame(ts) {
    raf = 0; if (!alive) return;
    now = ts / 1000; const s = SCENES[si];
    if (prog && s) {
      const r = rect();
      gl.uniform2f(U.uRes, W * dpr, H * dpr);
      gl.uniform4f(U.uRect, r[0] * dpr, r[1] * dpr, r[2] * dpr, r[3] * dpr);
      gl.uniform2f(U.uPt, pt[0] * dpr, pt[1] * dpr);
      gl.uniform3fv(U.uBg, hex(s.bg));
      gl.uniform1f(U.uT, RM ? 1 : (now - t0) / REVEAL);
      gl.uniform1f(U.uTime, now);
      gl.uniform1f(U.uMode, s.mode);
      gl.uniform1f(U.uHas, s.img ? 1 : 0);
      gl.uniform1f(U.uSeed, si * 3.17 + .41);
      push *= .94; gl.uniform1f(U.uPush, push);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    raf = requestAnimationFrame(frame);
  }

  function words(lines) {
    return lines.map((l, i) => `<span class="w"><span style="transition-delay:${.06 + i * .09}s">${l}</span></span>`).join('<br>');
  }

  function origin(s) {
    const r = rect();
    if (s.mode === 0) return [r[0] + r[2] * .5, r[1] + r[3] * .5];
    if (s.mode === 1) return [r[0] + r[2] * .28, r[1] + r[3] * .7];
    if (s.mode === 2) return [r[0] + r[2] * .5, r[1] + r[3] * .45];
    if (s.mode === 4) return [W * .5, H * .5];
    return [r[0] + r[2] / 2, r[1] + r[3] / 2];
  }

  async function go(i) {
    clearTimeout(timer);
    const s = SCENES[i], first = si < 0;
    const im = await load(s.img);
    if (!alive) return;
    const apply = () => {
      si = i;
      if (im && prog) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); sz = [im.naturalWidth, im.naturalHeight]; }
      else sz = [1, 1];
      if (!prog) { root.style.backgroundImage = im ? `url(${s.img})` : 'none'; }
      root.style.setProperty('--bg', s.bg); root.style.setProperty('--fg', s.fg);
      root.classList.toggle('center', s.mode === 4);
      root.classList.toggle('light', luma(s.bg) > .6);
      nm.textContent = s.name; hd.innerHTML = words(s.h); hint.textContent = s.hint;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
      pt = origin(s); t0 = performance.now() / 1000;
      tx.classList.remove('in'); void tx.offsetWidth; tx.classList.add('in');
      if (i < SCENES.length - 1) timer = setTimeout(() => go(i + 1), HOLD);
    };
    if (first || RM) { apply(); return; }
    edge.innerHTML = torn(s.bg, i + 1); sheet.style.background = s.bg;
    sheet.className = 'wc-sheet run';
    setTimeout(() => { if (!alive) return; apply(); sheet.className = 'wc-sheet out'; }, 620);
  }

  function luma(c) { const v = hex(c); return .299 * v[0] + .587 * v[1] + .114 * v[2]; }

  function leave() {
    if (!alive) return; alive = false; clearTimeout(timer);
    root.classList.add('bye');
    setTimeout(() => { cancelAnimationFrame(raf); root.remove(); const lose = gl && gl.getExtension('WEBGL_lose_context'); lose && lose.loseContext(); }, 900);
    removeEventListener('keydown', key); removeEventListener('resize', size);
    onLeave && onLeave();
  }
  const key = e => { if (e.key === 'Enter' || e.key === 'Escape') leave(); if (e.key === 'ArrowRight' && si < SCENES.length - 1) go(si + 1); };
  addEventListener('keydown', key);
  root.querySelector('.wc-go').onclick = leave;
  root.querySelector('.wc-skip').onclick = leave;
  root.querySelector('.wc-mark').onclick = e => { e.preventDefault(); leave(); };
  [...dots.children].forEach((d, k) => d.onclick = () => go(k));

  let drag = null;
  cv.addEventListener('pointerdown', e => {
    const s = SCENES[si]; if (!s) return;
    pt = [e.clientX, e.clientY]; drag = [e.clientX, e.clientY];
    clearTimeout(timer); if (si < SCENES.length - 1) timer = setTimeout(() => go(si + 1), HOLD + 1500);
    if (s.mode === 0) { push = 1; t0 = performance.now() / 1000 - REVEAL * .55; }
    else t0 = performance.now() / 1000 - (s.mode === 3 ? 0 : REVEAL * .1);
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || SCENES[si].mode !== 0) return;
    pt = [e.clientX, e.clientY]; push = Math.min(2.5, push + Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) * .01); drag = [e.clientX, e.clientY];
  });
  addEventListener('pointerup', () => drag = null);

  go(0); raf = requestAnimationFrame(frame);
  return { leave };
};
})();
