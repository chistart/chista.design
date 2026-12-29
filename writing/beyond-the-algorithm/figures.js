(() => {
'use strict';
const { RM, TAU, clamp, mix, ease, rng, hash, Spring, h, stage, pointer, count, rr } = window.Lab;
const PAPER = '#1D2A52', INK = '#F1E9D6', GOLD = '#D3AC55', NIGHT = '#141D3D', MUTE = '#A3ABC6', PLATE = '#24346A', SOFT = '#CFC6B2';
const CREAM = '#F2ECDF', BLACK = '#17150F';
const SANS = '"Inter Tight","Helvetica Neue",Arial,sans-serif';
const $ = (s, e) => e.querySelector(s);
const F = window.BTA = window.BTA || {};

function noise1(seed) { const r = rng(seed), g = []; for (let i = 0; i < 256; i++) g.push(r() * 2 - 1); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return g[i & 255] * (1 - u) + g[(i + 1) & 255] * u; }; }

/* Cover: a field of lines, from order into waves */
F.hero = function (fig) {
  const box = $('.cv', fig);
  const cv = h('canvas'); box.appendChild(cv); cv.style.cssText = 'display:block;width:100%;height:100%';
  const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return F.heroFlat(fig, cv);
  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = `precision highp float;uniform vec2 R;uniform float T;uniform vec3 P;uniform vec3 BG;
float h(float n){return fract(sin(n)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f)*2.-1.;}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h(i.x+i.y*57.),b=h(i.x+1.+i.y*57.),c=h(i.x+(i.y+1.)*57.),d=h(i.x+1.+(i.y+1.)*57.);return mix(mix(a,b,f.x),mix(c,d,f.x),f.y)*2.-1.;}
float field(vec2 uv,float t){
  float k=uv.y;
  float chaos=pow(max(0.,sin(t*.18+k*2.2)),3.);
  float a=n2(vec2(uv.x*4.+k*3.+t*.15,k*2.))*.5+n2(vec2(uv.x*11.-t*.2,k*31.))*.5;
  float d=a*chaos*.09+sin(uv.x*9.+k*5.)*chaos*.008;
  vec2 q=uv-P.xy;q.x*=R.x/R.y;float r=length(q);
  d+=P.z*exp(-r*r*28.)*sin(r*48.-t*3.)*.018;
  return d;}
void main(){
  vec2 uv=gl_FragCoord.xy/R;uv.y=1.-uv.y;
  float N=96.;
  float y=uv.y-field(uv,T);
  float v=y*(N-1.);
  float fw=fwidth(v)*1.05;
  float d=abs(fract(v+.5)-.5);
  float idx=floor(v+.5);
  float chaos=pow(max(0.,sin(T*.18+uv.y*2.2)),3.);
  float gold=step(abs(idx-61.),.1);
  float w=mix(.09+.18*chaos,.42,gold)*min(1.,1.6/fw);
  float a=1.-smoothstep(w*fw*.5,w*fw*.5+fw,d);
  a*=mix(.32+.5*chaos,1.,gold);
  a*=step(0.,v+.5)*step(v-.5,N-1.);
  vec3 col=mix(vec3(.945,.914,.839),vec3(.827,.675,.333),gold);
  gl_FragColor=vec4(mix(BG,col,a),1.);}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const ext = gl.getExtension('OES_standard_derivatives');
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, (ext ? '#extension GL_OES_standard_derivatives : enable\n' : '') + fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return F.heroFlat(fig, cv);
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  const U = { R: gl.getUniformLocation(pr, 'R'), T: gl.getUniformLocation(pr, 'T'), P: gl.getUniformLocation(pr, 'P'), BG: gl.getUniformLocation(pr, 'BG') };
  const bg = getComputedStyle(box).backgroundColor.match(/\d+/g); const BG = bg && bg.length >= 3 && !(bg[3] === '0') ? bg.slice(0, 3).map(v => v / 255) : [29 / 255, 42 / 255, 82 / 255];
  gl.uniform3f(U.BG, BG[0], BG[1], BG[2]);
  let vis = false, raf = 0, t0 = performance.now(), px = .5, py = .5, pz = new Spring(0, 60, 14);
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect(); cv.width = Math.max(2, r.width * d | 0); cv.height = Math.max(2, r.height * d | 0); gl.viewport(0, 0, cv.width, cv.height); if (!raf) frame(performance.now()); };
  new ResizeObserver(fit).observe(box);
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); px = (e.clientX - r.left) / r.width; py = (e.clientY - r.top) / r.height; pz.set(1); });
  box.addEventListener('pointerleave', () => pz.set(0));
  let last = 0;
  function frame(now) {
    raf = 0; const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; pz.step(dt);
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, RM ? 8 : (now - t0) / 1000 + 6); gl.uniform3f(U.P, px, py, pz.x);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (vis && !RM) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; if (vis && !raf) { last = 0; raf = requestAnimationFrame(frame); } })).observe(box);
};
F.heroFlat = function (fig, cv) {
  const box = $('.cv', fig); cv.remove();
  const nz = noise1(7), nz2 = noise1(19);
  const st = stage(box, { height: () => box.clientHeight || 400, draw(s) {
    const { cx, w, h: H, t } = s; cx.clearRect(0, 0, w, H);
    for (let i = 0; i < 96; i++) { const k = i / 95, chaos = Math.pow(Math.max(0, Math.sin((t + 6) * .18 + k * 2.2)), 3); cx.beginPath(); for (let j = 0; j <= 120; j++) { const u = j / 120, x = u * w, y = k * H + (nz(u * 4 + k * 3 + t * .15) * .5 + nz2(u * 11 - t * .2 + i) * .5) * chaos * H * .09; j ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.strokeStyle = i === 61 ? GOLD : INK; cx.globalAlpha = i === 61 ? .95 : .2 + .5 * chaos; cx.lineWidth = i === 61 ? 1.6 : .8; cx.stroke(); }
    cx.globalAlpha = 1; return !RM;
  } });
};

/* Figure 1: order and disorder */
function strokeField(box, o) {
  const P = { amt: new Spring(o.amt, 40, 12) };
  let geo = null, items = [], push = null, auto = o.auto;
  const st = stage(box, {
    height: o.height,
    resize(s) {
      const n = o.cols(s.w), cell = s.w / n, rows = Math.max(4, Math.floor(s.h / cell)), oy = (s.h - rows * cell) / 2;
      items = []; const r = rng(4242);
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) items.push({ gx: (i + .5) * cell, gy: oy + (j + .5) * cell, j: [r(), r(), r(), r()], dx: new Spring(0, 90, 9), dy: new Spring(0, 90, 9), da: new Spring(0, 70, 8), cut: 0 });
      geo = { cell, n, rows };
    },
    draw(s, dt) {
      const { cx, w, h: H, t } = s; let more = !RM && auto;
      if (auto && !RM) { P.amt.set(.5 - .5 * Math.cos(t * .32)); o.onAuto && o.onAuto(P.amt.t); }
      if (P.amt.step(dt)) more = true;
      const a = clamp(P.amt.x, 0, 1), { cell } = geo;
      cx.clearRect(0, 0, w, H); cx.lineCap = 'round';
      for (const it of items) {
        if (push) { const dx = it.gx - push.x, dy = it.gy - push.y, d = Math.hypot(dx, dy), R = cell * 3.2; if (d < R) { const f = (1 - d / R) ** 2; it.dx.v += dx / (d + 1) * f * push.p * 900; it.dy.v += dy / (d + 1) * f * push.p * 900; it.da.v += (it.j[2] - .5) * f * push.p * 40; if (o.cut && push.down) it.cut = 1; } }
        if (it.dx.step(dt) | it.dy.step(dt) | it.da.step(dt)) more = true;
        const amt = Math.max(a, it.cut * .9), j = it.j;
        if (j[3] < amt * .22 && !it.cut) continue;
        if (it.cut && j[3] < .3) continue;
        const x = it.gx + (j[0] - .5) * cell * amt * .9 + it.dx.x, y = it.gy + (j[1] - .5) * cell * amt * .9 + it.dy.x;
        const ang = (j[2] - .5) * Math.PI * amt * 1.2 + Math.PI / 4 + it.da.x, L = cell * .46;
        const gold = j[3] > 1 - amt * .05;
        cx.strokeStyle = gold ? GOLD : INK; cx.globalAlpha = gold ? 1 : .55 + .4 * (1 - amt * .5); cx.lineWidth = Math.max(1.1, cell * .075);
        cx.beginPath(); cx.moveTo(x - Math.cos(ang) * L, y - Math.sin(ang) * L); cx.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L); cx.stroke();
      }
      cx.globalAlpha = 1;
      if (push) { push.p *= .5; if (push.p < .02 && !push.down) push = null; else more = true; }
      return more;
    }
  });
  pointer(st.cv, {
    down: (x, y) => { push = { x, y, p: 1, down: true }; st.wake(); },
    move: (x, y, dn) => { if (dn) { push = { x, y, p: .6, down: true }; st.wake(); } else if (o.hover) { push = { x, y, p: .08, down: false }; st.wake(); } },
    up: () => { if (push) push.down = false; }
  });
  return { set(v) { auto = false; P.amt.set(v); st.wake(); }, st, reset() { items.forEach(i => i.cut = 0); st.wake(); } };
}
F.order = function (el) {
  const box = $('.cv', el), rg = $('input', el), out = $('.val', el); box.classList.add('lab');
  const f = strokeField(box, { amt: .25, auto: true, hover: true, height: w => w < 640 ? w * 1.05 : w * .5, cols: w => w < 520 ? 22 : 36, onAuto: v => { rg.value = Math.round(v * 100); lab(v); } });
  const lab = v => { out.textContent = v < .15 ? 'Order' : v > .8 ? 'Disorder' : 'In between'; };
  rg.addEventListener('input', () => { f.set(rg.value / 100); lab(rg.value / 100); });
};
F.interrupt = function (el) {
  const box = $('.cv', el), rg = $('input', el);
  const f = strokeField(box, { amt: rg.value / 100 * .6, auto: false, cut: true, height: w => w, cols: () => 14 });
  rg.addEventListener('input', () => f.set(rg.value / 100 * .6));
};

/* Figure 2: a longer history */
F.timeline = function (el) {
  const D = [
    [1925, 'Paul Klee', 'Pedagogical Sketchbook: visual elements taught as forces and relations.'],
    [1959, 'Vera Molnár', 'Works with an “imaginary machine”: procedures by hand, before any computer.'],
    [1960, 'François Morellet', 'Digits from a telephone directory decide where colour falls.'],
    [1965, 'First computer-art exhibitions', 'Nake, Nees and Noll show plotter drawings in Stuttgart and New York.'],
    [1966, 'Systemic Painting', 'Guggenheim, New York: formal systems at the centre of painting.'],
    [1968, 'Cybernetic Serendipity', 'ICA, London: artists, engineers and musicians in one room.'],
    [1970, 'Sol LeWitt', 'Wall Drawing 86 is conceived as instructions; the hand can be delegated.'],
    [1973, 'Harold Cohen', 'Begins AARON, a program that draws.'],
    [2003, 'Philip Galanter', '“What is Generative Art?”: the autonomous system as the defining idea.'],
    [2004, 'Casey Reas', 'Software Structures, Whitney Artport: a dialogue with LeWitt.'],
    [2021, 'NFT markets', 'Long-form generative series meet a speculative market.'],
    [2023, 'Coded, LACMA', 'Museums begin to write the longer history.'],
    [2024, 'AARON and Molnár', 'Whitney and Centre Pompidou retrospectives.'],
    [2025, 'Infinite Images', 'Toledo Museum of Art: the art of algorithms.']];
  const wrap = $('.fwrap', el); wrap.classList.add('tl2wrap');
  const sc = h('div', 'tl2'), ax = h('div', 'tl2-ax'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), list = h('ol', 'tl2-list');
  svg.setAttribute('class', 'tl2-fan'); svg.setAttribute('aria-hidden', 'true');
  const Y0 = 1920, Y1 = 2030, P = y => (y - Y0) / (Y1 - Y0);
  for (let y = 1920; y <= 2030; y += 10) { const t = h('span', 'tl2-tick', y % 50 === 0 ? `<span>${y}</span>` : ''); t.style.left = P(y) * 100 + '%'; ax.append(t); }
  const span = h('div', 'tl2-span'); span.style.left = P(1925) * 100 + '%'; span.style.width = (P(2021) - P(1925)) * 100 + '%'; span.innerHTML = '<span>Ninety-six years before the NFT market</span>'; ax.append(span);
  D.forEach(([y, a, b], i) => {
    const d = h('i', 'tl2-dot' + (y === 2021 ? ' g' : '')); d.style.left = P(y) * 100 + '%'; d.style.setProperty('--i', i); ax.append(d);
    const li = h('li', y === 2021 ? 'g' : ''); li.style.setProperty('--i', i); li.innerHTML = `<b>${y}</b><strong>${a}</strong><span>${b}</span>`; list.append(li);
    li.addEventListener('pointerenter', () => { d.classList.add('on'); paths[i] && paths[i].classList.add('on'); });
    li.addEventListener('pointerleave', () => { d.classList.remove('on'); paths[i] && paths[i].classList.remove('on'); });
  });
  sc.append(ax, svg, list); wrap.append(sc);
  let paths = [];
  function fan() {
    const W = sc.scrollWidth, axb = ax.offsetTop + ax.offsetHeight, lt = list.offsetTop; svg.setAttribute('width', W); svg.setAttribute('height', lt - axb + 2); svg.style.top = axb + 'px';
    svg.innerHTML = ''; paths = [];
    [...list.children].forEach((li, i) => {
      const x0 = P(D[i][0]) * ax.offsetWidth + ax.offsetLeft, x1 = li.offsetLeft + 1, hh = lt - axb;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', `M${x0},0 C${x0},${hh * .55} ${x1},${hh * .45} ${x1},${hh}`); p.style.setProperty('--i', i);
      if (D[i][0] === 2021) p.classList.add('g');
      svg.append(p); paths.push(p);
    });
  }
  new ResizeObserver(fan).observe(sc); fan();
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) wrap.classList.add('on'); }), { threshold: .15 }).observe(wrap);
};

/* Figure 3: four forms of knowledge */
F.venn = function (el) {
  const box = $('.cv', el), cap = $('.vcap', el), ctl = $('.ctl', el); box.classList.add('lab');
  const C = [
    ['Visual intelligence', 'Form and perception', [228, 106, 94], 'Years of drawing and looking: a memory of how forms, rhythm, space and colour behave.'],
    ['Computation', 'Rules and systems', [124, 139, 214], 'The capacity to state a process precisely enough that it can run without you.'],
    ['Concept', 'Meaning and inquiry', [217, 164, 65], 'The question the work is asking: the reason it exists at all.'],
    ['Material research', 'Medium and process', [86, 179, 172], 'Inventing the brush, the paper, the physics: the instrument itself.']];
  const base = cap ? cap.dataset.d || cap.textContent : '';
  const S = C.map(() => ({ x: new Spring(0, 90, 13), y: new Spring(0, 90, 13), r: new Spring(1, 200, 20), on: new Spring(1, 120, 18) }));
  let geo = null, drag = -1, grab = [0, 0], hot = -1, glow = new Spring(0, 80, 14);
  if (ctl) { ctl.innerHTML = ''; C.forEach((c, i) => { const b = h('button', 'bt', c[0]); b.type = 'button'; b.addEventListener('click', () => focus(hot === i ? -1 : i)); ctl.append(b); }); }
  function focus(i) { hot = i; S.forEach((s, k) => { s.on.set(i < 0 || i === k ? 1 : .35); s.r.set(i === k ? 1.07 : 1); }); if (ctl) [...ctl.children].forEach((b, k) => b.classList.toggle('on', k === i)); if (cap) cap.textContent = i < 0 ? base : C[i][0] + '. ' + C[i][3]; st.wake(); }
  const home = i => { const a = i * TAU / 4 - Math.PI * .75; return [geo.cx + Math.cos(a) * geo.off, geo.cy + Math.sin(a) * geo.off]; };
  const st = stage(box, {
    height: w => w < 640 ? w * 1.15 : Math.min(w * .5, 620),
    resize(s) { const R = s.w < 640 ? s.w * .3 : Math.min(s.w * .24, s.h * .3); geo = { R, cx: s.w / 2, cy: s.h / 2, off: R * .62 }; S.forEach((q, i) => { const [x, y] = home(i); q.x.set(x, true); q.y.set(y, true); }); },
    draw(s, dt) {
      const { cx, w, h: H, t } = s; let more = !RM;
      S.forEach((q, i) => { if (drag !== i) { const [x, y] = home(i); q.x.set(x); q.y.set(y); } q.x.step(dt); q.y.step(dt); q.r.step(dt); q.on.step(dt); });
      cx.clearRect(0, 0, w, H);
      cx.globalCompositeOperation = 'lighter';
      S.forEach((q, i) => {
        const [r, g, b] = C[i][2], R = geo.R * q.r.x * (1 + (RM ? 0 : .012 * Math.sin(t * .8 + i * 1.7))), x = q.x.x, y = q.y.x, a = q.on.x;
        const gr = cx.createRadialGradient(x - R * .2, y - R * .25, R * .05, x, y, R);
        gr.addColorStop(0, `rgba(${r},${g},${b},${.30 * a})`); gr.addColorStop(.85, `rgba(${r},${g},${b},${.22 * a})`); gr.addColorStop(1, `rgba(${r},${g},${b},${.05 * a})`);
        cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y, R, 0, TAU); cx.fill();
      });
      cx.globalCompositeOperation = 'source-over';
      S.forEach((q, i) => { const [r, g, b] = C[i][2]; cx.strokeStyle = `rgba(${r},${g},${b},${.75 * q.on.x})`; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(q.x.x, q.y.x, geo.R * q.r.x, 0, TAU); cx.stroke(); });
      let mx = 0, my = 0; S.forEach(q => { mx += q.x.x / 4; my += q.y.x / 4; });
      const inAll = S.every(q => Math.hypot(mx - q.x.x, my - q.y.x) < geo.R * q.r.x * .98);
      glow.set(inAll ? 1 : 0); if (glow.step(dt)) more = true;
      if (glow.x > .01) {
        const pr = geo.R * .2 * (1 + (RM ? 0 : .06 * Math.sin(t * 2.4)));
        const g2 = cx.createRadialGradient(mx, my, 0, mx, my, pr * 2.2); g2.addColorStop(0, `rgba(211,172,85,${.55 * glow.x})`); g2.addColorStop(1, 'rgba(211,172,85,0)');
        cx.fillStyle = g2; cx.beginPath(); cx.arc(mx, my, pr * 2.2, 0, TAU); cx.fill();
        cx.fillStyle = NIGHT; cx.globalAlpha = glow.x; cx.beginPath(); cx.arc(mx, my, pr, 0, TAU); cx.fill(); cx.strokeStyle = GOLD; cx.lineWidth = 1.5; cx.stroke();
        cx.fillStyle = GOLD; cx.textAlign = 'center'; cx.font = `600 ${Math.max(12, geo.R * .075)}px ${SANS}`; cx.fillText('Artistic', mx, my - 1); cx.fillText('discovery', mx, my + Math.max(12, geo.R * .075) + 1); cx.globalAlpha = 1;
      }
      const fs = Math.max(14, Math.min(20, w / 44));
      S.forEach((q, i) => {
        const a = Math.atan2(q.y.x - my, q.x.x - mx), R = geo.R * q.r.x, lx = q.x.x + Math.cos(a) * R * .45, ly = q.y.x + Math.sin(a) * R * .45;
        cx.globalAlpha = .4 + .6 * q.on.x; cx.textAlign = 'center';
        cx.fillStyle = INK; cx.font = `600 ${fs}px ${SANS}`; cx.fillText(C[i][0], lx, ly);
        cx.fillStyle = SOFT; cx.font = `500 ${fs * .74}px ${SANS}`; cx.fillText(C[i][1], lx, ly + fs * 1.05);
      });
      cx.globalAlpha = 1;
      return more || drag >= 0;
    }
  });
  const hit = (x, y) => { let best = -1, bd = 1e9; S.forEach((q, i) => { const d = Math.hypot(x - q.x.x, y - q.y.x); if (d < geo.R * q.r.x && d < bd) { bd = d; best = i; } }); return best; };
  let moved = false;
  pointer(st.cv, {
    down: (x, y) => { drag = hit(x, y); moved = false; if (drag >= 0) grab = [S[drag].x.x - x, S[drag].y.x - y]; st.wake(); },
    move: (x, y, dn) => { if (dn && drag >= 0) { moved = true; S[drag].x.set(x + grab[0]); S[drag].y.set(y + grab[1]); st.wake(); } else st.cv.style.cursor = hit(x, y) >= 0 ? 'grab' : ''; },
    up: (x, y, mv) => { const i = drag; drag = -1; if (!mv && i >= 0) focus(hot === i ? -1 : i); else if (!mv) focus(-1); st.wake(); }
  });
  st.cv.style.touchAction = 'pan-y';
};

const PI = '14159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706798214808651328230664709384460955058223172535940812848111745028410270193852110555964462294895493038196442881097566593344612847564823378678316527120190914564856692346034861045432664821339360726024914127372458700660631558817488152092096282925409171536436789259036001133053054882046652138414695194151160943305727036575959195309218611738193261179310511854807446237996274956735188575272489122793818301194912';
/* Figure 4: chance, read from a list */
F.chance = function (el) {
  const box = $('.cv', el), btn = $('button', el); box.classList.add('paperbox');
  const n = 14, N = n * n; let off = 0, read = 0, flip = new Spring(0, 70, 14), from = -1;
  const pop = new Float32Array(N);
  const st = stage(box, {
    height: w => w * 1.12,
    draw(s, dt) {
      const { cx, w, h: H } = s; let more = false;
      if (read < N) { read = RM ? N : Math.min(N, read + dt * 26); more = true; }
      for (let i = 0; i < N; i++) if (i < read && pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 5); more = true; }
      if (flip.step(dt)) more = true;
      cx.clearRect(0, 0, w, H);
      const m = w * .08, c = (w - 2 * m) / n, sh = (1 - clamp(flip.x, 0, 1)) * w * .2, ry = m;
      cx.save(); cx.translate(-sh, 0); cx.globalAlpha = clamp(flip.x * 1.4, 0, 1);
      cx.fillStyle = CREAM; cx.fillRect(m * .5, ry * .5, w - m, w - m * .25);
      for (let i = 0; i < N; i++) {
        const d = +PI[(i + off) % PI.length], x = m + (i % n) * c, y = ry + Math.floor(i / n) * c;
        if (i < read) {
          if (d % 2) { const p = ease.back(pop[i]), q = (c - 2) * (.6 + .4 * p); cx.fillStyle = d === 1 || d === 7 ? '#B0322A' : BLACK; cx.globalAlpha = clamp(flip.x * 1.4, 0, 1) * Math.min(1, pop[i] * 2) * .92; cx.fillRect(x + c / 2 - q / 2, y + c / 2 - q / 2, q, q); cx.globalAlpha = clamp(flip.x * 1.4, 0, 1); }
          else { cx.fillStyle = 'rgba(23,21,15,.10)'; cx.fillRect(x + c * .46, y + c * .46, c * .08, c * .08); }
        }
      }
      cx.restore();
      const tY = ry + n * c + m * .9, cur = Math.min(N - 1, Math.floor(read));
      cx.font = `500 ${Math.max(12, c * .55)}px ui-monospace,Menlo,monospace`; cx.textAlign = 'left';
      const span = 18, st0 = Math.max(0, cur - 8);
      for (let k = 0; k < span; k++) { const i = st0 + k, d = +PI[(i + off) % PI.length]; cx.fillStyle = i === cur && read < N ? GOLD : i < read ? (d % 2 ? INK : MUTE) : 'rgba(163,171,198,.35)'; cx.fillText(String(d), m + k * c * .7, tY); }
      return more;
    }
  });
  btn.addEventListener('click', () => { off = (off + N) % PI.length; read = 0; pop.fill(0); flip.set(0, true); flip.set(1); st.wake(); });
  flip.set(1, true);
};

/* Figure 4b: an instruction, delegated */
F.instruction = function (el) {
  const box = $('.cv', el), btn = $('button', el); box.classList.add('paperbox');
  const HANDS = [['#17150F', 1.6, .6], ['#B0322A', 1.3, 1], ['#2F5C8F', 1.1, 1.4], ['#3F6E55', 1.4, .8], ['#8A5A2B', 1.2, 1.2]];
  let lines = [], hand = 0, seed = 3;
  function curve(r, x, y, w, H, hd) {
    const pts = [[x, y]], len = (.35 + r() * .35) * w, steps = 60; let a = r() * TAU, cur = (r() - .5) * .08;
    for (let i = 1; i <= steps; i++) { cur += (r() - .5) * .02 * hd[2]; cur = clamp(cur, -.09, .09); a += cur; let nx = x + Math.cos(a) * len / steps, ny = y + Math.sin(a) * len / steps; if (nx < w * .06 || nx > w * .94) a = Math.PI - a; if (ny < H * .06 || ny > H * .94) a = -a; x = clamp(nx, w * .06, w * .94); y = clamp(ny, H * .06, H * .94); pts.push([x, y]); }
    return pts;
  }
  function add(w, H, x, y) {
    const r = rng(seed * 977 + lines.length * 31), hd = HANDS[hand % HANDS.length];
    if (x == null) { if (!lines.length) { x = w * (.3 + r() * .4); y = H * (.3 + r() * .4); } else { const L = lines[(r() * lines.length) | 0].pts; const p = L[(r() * L.length) | 0]; x = p[0]; y = p[1]; } }
    else if (lines.length) { let best = null, bd = 1e9; lines.forEach(L => L.pts.forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } })); x = best[0]; y = best[1]; }
    lines.push({ pts: curve(r, x, y, w, H, hd), hd, p: 0 });
  }
  const st = stage(box, {
    height: w => w * 1.12,
    resize(s) { lines = []; for (let i = 0; i < 6; i++) add(s.w, s.h); },
    draw(s, dt) {
      const { cx, w, h: H } = s; let more = false;
      cx.clearRect(0, 0, w, H); cx.fillStyle = CREAM; cx.fillRect(w * .04, H * .035, w * .92, H * .93);
      cx.lineCap = 'round'; cx.lineJoin = 'round';
      let active = lines.findIndex(L => L.p < 1);
      lines.forEach((L, k) => {
        if (k === active) { L.p = RM ? 1 : Math.min(1, L.p + dt * .9); more = true; }
        const n = Math.max(1, Math.floor(L.pts.length * L.p)); if (L.p <= 0) return;
        for (let i = 1; i < n; i++) { const [x0, y0] = L.pts[i - 1], [x1, y1] = L.pts[i], pr = Math.sin(i / L.pts.length * Math.PI); cx.strokeStyle = L.hd[0]; cx.globalAlpha = .85; cx.lineWidth = L.hd[1] * (.55 + .7 * pr); cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }
        if (k === active && L.p < 1) { const [x, y] = L.pts[n - 1]; cx.globalAlpha = 1; cx.fillStyle = L.hd[0]; cx.beginPath(); cx.arc(x, y, 3.2, 0, TAU); cx.fill(); }
      });
      cx.globalAlpha = 1;
      return more;
    }
  });
  btn.addEventListener('click', () => { seed++; hand++; lines = []; for (let i = 0; i < 6; i++) add(st.w, st.h); st.wake(); });
  pointer(st.cv, { up: (x, y, mv) => { if (mv) return; hand++; add(st.w, st.h, x, y); st.wake(); } });
};
})();

(() => {
'use strict';
const { RM, TAU, clamp, mix, ease, rng, hash, Spring, h, stage, pointer, count, rr } = window.Lab;
const PAPER = '#1D2A52', INK = '#F1E9D6', GOLD = '#D3AC55', NIGHT = '#141D3D', MUTE = '#A3ABC6', PLATE = '#24346A', SOFT = '#CFC6B2';
const CREAM = '#F2ECDF';
const SANS = '"Inter Tight","Helvetica Neue",Arial,sans-serif';
const $ = (s, e) => e.querySelector(s);
const F = window.BTA = window.BTA || {};

/* Figure 5: one colour, two identities */
F.colour = function (el) {
  const box = $('.cv', el), rg = $('input', el), btn = $('button', el), val = $('.val', el); box.classList.add('lab');
  const hue = new Spring(+rg.value, 80, 16), join = new Spring(0, 70, 14);
  const hsl = (H, s, l) => `hsl(${(H % 360 + 360) % 360},${s}%,${l}%)`;
  function hex(H) { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = hsl(H, 34, 52); return c.fillStyle.toUpperCase(); }
  const foot = h('div', 'lab-foot'); foot.innerHTML = '<span class="chip"></span><span class="lab-k">Both inner squares are painted with this one value.</span>'; box.append(foot);
  const chip = foot.querySelector('.chip');
  const st = stage(box, {
    height: w => w < 640 ? w * 1.1 : w * .42,
    draw(s, dt) {
      const { cx, w, h: H } = s; let more = false; if (hue.step(dt)) more = true; if (join.step(dt)) more = true;
      const n = w < 640, Hh = hue.x, g = n ? 12 : 16, pw = n ? w : (w - g) / 2, ph = n ? (H - g) / 2 : H;
      const A = [0, 0], B = n ? [0, ph + g] : [pw + g, 0];
      cx.clearRect(0, 0, w, H);
      cx.fillStyle = hsl(Hh + 180, 46, 22); cx.fillRect(A[0], A[1], pw, ph);
      cx.fillStyle = hsl(Hh + 20, 60, 80); cx.fillRect(B[0], B[1], pw, ph);
      const q = Math.min(pw, ph) * .32, inner = hsl(Hh, 34, 52);
      const ca = [A[0] + pw / 2 - q / 2, A[1] + ph / 2 - q / 2], cb = [B[0] + pw / 2 - q / 2, B[1] + ph / 2 - q / 2];
      cx.fillStyle = inner; cx.fillRect(ca[0], ca[1], q, q); cx.fillRect(cb[0], cb[1], q, q);
      const j = clamp(join.x, 0, 1);
      if (j > .001) {
        cx.fillStyle = inner;
        if (n) { const bw = q * .34, x = ca[0] + q / 2 - bw / 2, y0 = ca[1] + q, y1 = cb[1]; cx.fillRect(x, y0, bw, (y1 - y0) * ease.io(j)); }
        else { const bh = q * .34, y = ca[1] + q / 2 - bh / 2, x0 = ca[0] + q, x1 = cb[0]; cx.fillRect(x0, y, (x1 - x0) * ease.io(j), bh); }
      }
      const hx = hex(Hh); if (chip.textContent !== hx) { chip.textContent = hx; chip.style.setProperty('--c', inner); }
      if (val) val.textContent = j > .5 ? 'Joined: one colour' : 'Two colours?';
      return more;
    }
  });
  rg.addEventListener('input', () => { hue.set(+rg.value); st.wake(); });
  btn.addEventListener('click', () => { const on = join.t < .5; join.set(on ? 1 : 0); btn.textContent = on ? 'Separate them again' : 'Join the two squares'; btn.classList.toggle('on', on); st.wake(); });
  let dragX = null;
  pointer(st.cv, { down: x => { dragX = x; }, move: (x, y, dn) => { if (dn && dragX != null) { const v = (+rg.value + (x - dragX) * .6 + 360) % 360; rg.value = v; dragX = x; hue.set(v); st.wake(); } }, up: () => { dragX = null; } });
};

/* Figure 6: a cube in four dimensions */
F.hyper = function (el) {
  const box = $('.cv', el), bs = [...el.querySelectorAll('.ctl .bt')]; box.classList.add('lab');
  const V = []; for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  const E = []; for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) { const j = i ^ (1 << k); if (j > i) E.push([i, j, k]); }
  const pick = new Set([0, 3, 5, 6, 9, 10, 12, 15, 17, 18, 20, 23, 24, 27, 29, 30]);
  const DC = ['#F1E9D6', '#D3AC55', '#7C8BD6', '#E46A5E'];
  let mode = 0; const alpha = E.map(() => new Spring(1, 120, 18)), tint = new Spring(0, 120, 18);
  let ry = .5, rx = .35, vy = .25, vx = 0, a4 = 0, drag = null;
  function setMode(m) { mode = m; bs.forEach((b, k) => b.classList.toggle('on', k === m)); E.forEach((e, k) => alpha[k].set(m === 1 ? (pick.has(k) ? 1 : .06) : 1)); tint.set(m === 2 ? 1 : 0); st.wake(); }
  bs.forEach((b, k) => b.addEventListener('click', () => setMode(+b.dataset.m || k)));
  const st = stage(box, {
    height: w => w < 640 ? w : Math.min(w * .5, 600),
    draw(s, dt) {
      const { cx, w, h: H } = s;
      if (!drag) { ry += vy * dt; rx += vx * dt; vy += (.25 - vy) * dt * .8; vx *= 1 - dt * 1.5; }
      if (!RM) a4 += dt * .5;
      alpha.forEach(a => a.step(dt)); tint.step(dt);
      cx.clearRect(0, 0, w, H);
      const S = Math.min(w, H) * .22, P = V.map(v => {
        let [x, y, z, ww] = v; const c1 = Math.cos(a4), s1 = Math.sin(a4), c2 = Math.cos(a4 * .7), s2 = Math.sin(a4 * .7);
        [x, ww] = [x * c1 - ww * s1, x * s1 + ww * c1]; [y, z] = [y * c2 - z * s2, y * s2 + z * c2];
        const k4 = 2.6 / (3.2 - ww); x *= k4; y *= k4; z *= k4;
        const cy = Math.cos(ry), sy = Math.sin(ry), cxr = Math.cos(rx), sxr = Math.sin(rx);
        [x, z] = [x * cy + z * sy, -x * sy + z * cy]; [y, z] = [y * cxr - z * sxr, y * sxr + z * cxr];
        const k3 = 4 / (5.5 - z); return [w / 2 + x * S * k3, H / 2 + y * S * k3, z, ww];
      });
      const order = E.map((e, k) => k).sort((a, b) => (P[E[a][0]][2] + P[E[a][1]][2]) - (P[E[b][0]][2] + P[E[b][1]][2]));
      cx.lineCap = 'round';
      for (const k of order) {
        const [i, j, d] = E[k], A = P[i], B = P[j], z = (A[2] + B[2]) / 2, dep = clamp((z + 2.4) / 4.8, 0, 1);
        const col = tint.x > .5 ? DC[d] : INK, al = alpha[k].x * (.25 + .75 * dep);
        cx.strokeStyle = col; cx.globalAlpha = al; cx.lineWidth = .8 + dep * 2.2;
        cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke();
      }
      P.forEach(p => { const dep = clamp((p[2] + 2.4) / 4.8, 0, 1); cx.globalAlpha = .4 + .6 * dep; cx.fillStyle = p[3] > 0 ? GOLD : INK; cx.beginPath(); cx.arc(p[0], p[1], 1.5 + dep * 3, 0, TAU); cx.fill(); });
      cx.globalAlpha = 1;
      return true;
    }
  });
  st.live = true;
  let lx = 0, ly = 0;
  pointer(st.cv, { down: (x, y) => { drag = 1; lx = x; ly = y; vy = vx = 0; }, move: (x, y, dn) => { if (dn && drag) { const dx = (x - lx) / 140, dy = (y - ly) / 140; ry += dx; rx += dy; vy = dx * 50; vx = dy * 50; lx = x; ly = y; } }, up: () => { drag = null; } });
  st.cv.style.touchAction = 'pan-y';
  setMode(0);
};

/* Figure 7: one circle, four materials */
F.material = function (el) {
  const box = $('.cv', el), bs = [...el.querySelectorAll('.ctl .bt')]; box.classList.add('lab', 'nightbox');
  let mode = 0, fade = new Spring(1, 120, 20), next = -1, cx0 = new Spring(0, 40, 10), cy0 = new Spring(0, 40, 10), px = .5, py = .5, inside = false;
  let parts = [], cells = null, cw = 0, chh = 0, cellSz = 6, tick = 0, field = [];
  function init(s) {
    const r = rng(11); parts = []; for (let i = 0; i < 2600; i++) { const a = r() * TAU, d = .2 + r() * .9; parts.push({ x: s.w / 2 + Math.cos(a) * d * s.h * .5, y: s.h / 2 + Math.sin(a) * d * s.h * .5, vx: 0, vy: 0, c: r() < .06 ? 1 : 0 }); }
    cellSz = s.w < 640 ? 5 : 6; cw = Math.ceil(s.w / cellSz); chh = Math.ceil(s.h / cellSz); cells = new Uint8Array(cw * chh); seedRing(s);
    field = []; for (let i = 0; i < 900; i++) field.push({ x: r() * s.w, y: r() * s.h, l: r() * 80 });
  }
  function seedRing(s, x, y) {
    const R = Math.min(s.w, s.h) * .3 / cellSz, X = (x == null ? s.w / 2 : x) / cellSz, Y = (y == null ? s.h / 2 : y) / cellSz, r = rng(tick + 5);
    if (x == null) cells.fill(0);
    for (let a = 0; a < TAU; a += .01) { const rr2 = x == null ? R : R * .25; const i = Math.round(X + Math.cos(a) * rr2), j = Math.round(Y + Math.sin(a) * rr2); if (i >= 0 && j >= 0 && i < cw && j < chh && r() < .7) cells[j * cw + i] = 1; }
  }
  function stepCA() {
    const nx = new Uint8Array(cw * chh);
    for (let j = 1; j < chh - 1; j++) for (let i = 1; i < cw - 1; i++) {
      const id = j * cw + i; let n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && cells[id + b * cw + a] === 1) n++;
      const c = cells[id];
      nx[id] = c === 1 ? (n >= 3 && n <= 5 ? 1 : 2) : c > 1 && c < 9 ? c + 1 : (c === 0 && (n === 2) ? 1 : c === 9 ? 0 : c);
    }
    cells = nx;
  }
  function setMode(m) { if (m === mode && next < 0) return; next = m; fade.set(0); bs.forEach((b, k) => b.classList.toggle('on', k === m)); st.wake(); }
  bs.forEach((b, k) => b.addEventListener('click', () => setMode(+b.dataset.m || k)));
  const CA = ['#141D3D', '#F1E9D6', '#E7CF93', '#D3AC55', '#B98A3E', '#8E6A3A', '#5E5A6E', '#3D4670', '#2C3762', '#212B52'];
  const st = stage(box, {
    height: w => w < 640 ? w : Math.min(w * .5, 600),
    resize: init,
    draw(s, dt) {
      const { cx, w, h: H, t } = s;
      fade.step(dt); if (next >= 0 && fade.x < .03) { mode = next; next = -1; fade.set(1); if (mode === 2) seedRing(s); cx.clearRect(0, 0, w, H); }
      cx0.set(inside ? (px - .5) * w * .3 : 0); cy0.set(inside ? (py - .5) * H * .3 : 0); cx0.step(dt); cy0.step(dt);
      const X = w / 2 + cx0.x, Y = H / 2 + cy0.x, R = Math.min(w, H) * .3, A = clamp(fade.x, 0, 1);
      if (mode === 0) {
        cx.fillStyle = 'rgba(20,29,61,.22)'; cx.fillRect(0, 0, w, H);
        cx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          const dx = p.x - X, dy = p.y - Y, d = Math.hypot(dx, dy) || 1, f = (d - R) / R;
          p.vx += (-dx / d * f * 140 + -dy / d * 60) * dt; p.vy += (-dy / d * f * 140 + dx / d * 60) * dt; p.vx *= .985; p.vy *= .985;
          p.x += p.vx * dt; p.y += p.vy * dt;
          cx.fillStyle = p.c ? `rgba(211,172,85,${.8 * A})` : `rgba(241,233,214,${.33 * A})`; cx.fillRect(p.x, p.y, 1.4, 1.4);
        }
        cx.globalCompositeOperation = 'source-over';
      } else if (mode === 1) {
        cx.clearRect(0, 0, w, H);
        const kids = 3 + Math.round(clamp(px, 0, 1) * 5), sc = .3 + clamp(1 - py, 0, 1) * .25, rot = RM ? 0 : t * .15;
        const rec = (x, y, r, d, a) => {
          cx.globalAlpha = A * (.35 + .65 * (1 - d / 5)); cx.strokeStyle = d === 0 ? GOLD : INK; cx.lineWidth = Math.max(.6, 2 - d * .35);
          cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.stroke();
          if (d >= 4 || r < 3) return;
          for (let k = 0; k < kids; k++) { const aa = a + k / kids * TAU; rec(x + Math.cos(aa) * r, y + Math.sin(aa) * r, r * sc, d + 1, aa * 1.3 + rot); }
        };
        rec(X, Y, R * .82, 0, rot); cx.globalAlpha = 1;
      } else if (mode === 2) {
        tick += dt; if (tick > .06) { tick = 0; stepCA(); }
        const img = cx.createImageData(cw, chh);
        for (let i = 0; i < cw * chh; i++) { const c = CA[cells[i]], v = parseInt(c.slice(1), 16); img.data[i * 4] = v >> 16; img.data[i * 4 + 1] = v >> 8 & 255; img.data[i * 4 + 2] = v & 255; img.data[i * 4 + 3] = 255 * A; }
        if (!F._ca) F._ca = document.createElement('canvas'); const o = F._ca; o.width = cw; o.height = chh; o.getContext('2d').putImageData(img, 0, 0);
        cx.clearRect(0, 0, w, H); cx.imageSmoothingEnabled = false; cx.drawImage(o, 0, 0, cw * cellSz, chh * cellSz); cx.imageSmoothingEnabled = true;
      } else {
        cx.fillStyle = 'rgba(20,29,61,.1)'; cx.fillRect(0, 0, w, H);
        cx.lineCap = 'round';
        for (const p of field) {
          const dx = p.x - X, dy = p.y - Y, d = Math.hypot(dx, dy) || 1, toward = (R - d) / R;
          const ax = -dy / d + dx / d * toward * .9, ay = dx / d + dy / d * toward * .9, sp = 70;
          const nx = p.x + ax * sp * dt, ny = p.y + ay * sp * dt;
          cx.strokeStyle = Math.abs(d - R) < 12 ? `rgba(211,172,85,${.8 * A})` : `rgba(241,233,214,${.28 * A})`; cx.lineWidth = 1;
          cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(nx, ny); cx.stroke();
          p.x = nx; p.y = ny; p.l -= dt * 20;
          if (p.l < 0 || p.x < 0 || p.y < 0 || p.x > w || p.y > H) { p.x = Math.random() * w; p.y = Math.random() * H; p.l = 40 + Math.random() * 60; }
        }
      }
      return true;
    }
  });
  st.live = true;
  pointer(st.cv, {
    move: (x, y) => { px = x / st.w; py = y / st.h; inside = true; },
    up: (x, y, mv) => { if (!mv && mode === 2) seedRing(st, x, y); },
    leave: () => { inside = false; }
  });
  st.cv.style.touchAction = 'pan-y';
  bs.forEach((b, k) => b.classList.toggle('on', k === 0));
};

/* Figure 8: research as a loop, drawn as a spiral */
F.process = function (el) {
  const box = $('.cv', el); box.classList.add('lab');
  const S = [['Question', 'Intention'], ['Invent', 'Instrument'], ['Experiment', 'Behaviour'], ['Evaluate', 'Refinement'], ['Discover', 'New language']];
  let u = 0; const hot = S.map(() => new Spring(0, 160, 14));
  const st = stage(box, {
    height: w => w < 640 ? w * 1.05 : Math.min(w * .48, 560),
    draw(s, dt) {
      const { cx, w, h: H } = s, n = w < 640;
      if (!RM) u += dt * .16; if (u > 3.2) u = 0;
      const X = w / 2, Y = H / 2, R0 = Math.min(w, H) * .1, R1 = Math.min(w * (n ? .26 : .3), H * .36), turns = 3.2;
      const sx = n ? 1 : 1.35;
      const pt = k => { const a = k * TAU - Math.PI / 2, r = R0 + (R1 - R0) * (k / turns); return [X + Math.cos(a) * r * sx, Y + Math.sin(a) * r]; };
      cx.clearRect(0, 0, w, H);
      cx.strokeStyle = 'rgba(241,233,214,.18)'; cx.lineWidth = 1; cx.setLineDash([2, 5]); cx.beginPath();
      for (let i = 0; i <= 600; i++) { const [x, y] = pt(i / 600 * turns); i ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke(); cx.setLineDash([]);
      cx.lineCap = 'round';
      const tail = .35;
      for (let i = 0; i < 60; i++) { const k0 = u - tail * i / 60, k1 = u - tail * (i + 1) / 60; if (k1 < 0) break; const [x0, y0] = pt(k0), [x1, y1] = pt(k1); cx.strokeStyle = GOLD; cx.globalAlpha = 1 - i / 60; cx.lineWidth = 3 * (1 - i / 70); cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }
      cx.globalAlpha = 1; const [hx, hy] = pt(u); cx.fillStyle = GOLD; cx.beginPath(); cx.arc(hx, hy, 5, 0, TAU); cx.fill();
      const fs = n ? 14 : Math.max(14, Math.min(21, w / 46)), ring = Math.floor(u);
      S.forEach(([a, b], i) => {
        const fr = i / S.length, near = Math.abs(((u - fr) % 1 + 1) % 1) < .06 || Math.abs(((u - fr) % 1 + 1) % 1) > .97;
        hot[i].set(near ? 1 : 0); hot[i].step(dt);
        const k = Math.min(turns, ring + fr + (u % 1 > fr ? 0 : 0)), ang = fr * TAU - Math.PI / 2;
        const [x, y] = pt(ring + fr <= turns ? ring + fr : fr), lx = X + Math.cos(ang) * (R1 * sx + 18), ly = Y + Math.sin(ang) * (R1 + 18);
        const hv = clamp(hot[i].x, 0, 1.3);
        for (let q = 0; q < ring; q++) { const [ox, oy] = pt(q + fr); cx.globalAlpha = .35; cx.fillStyle = INK; cx.beginPath(); cx.arc(ox, oy, 3, 0, TAU); cx.fill(); } cx.globalAlpha = 1;
        cx.fillStyle = PLATE; cx.beginPath(); cx.arc(x, y, 6 + hv * 4, 0, TAU); cx.fill(); cx.strokeStyle = hv > .3 ? GOLD : INK; cx.lineWidth = 1.4; cx.stroke();
        cx.textAlign = Math.cos(ang) > .3 ? 'left' : Math.cos(ang) < -.3 ? 'right' : 'center';
        const ty = Math.sin(ang) < -.6 ? ly - 14 : Math.sin(ang) > .6 ? ly + fs + 4 : ly + 6;
        cx.fillStyle = hv > .3 ? GOLD : INK; cx.font = `600 ${fs}px ${SANS}`; cx.fillText(a, lx, ty);
        cx.fillStyle = MUTE; cx.font = `500 ${fs * .7}px ${SANS}`; cx.fillText(b, lx, ty + fs * .95);
      });
      cx.textAlign = 'center'; cx.fillStyle = SOFT; cx.font = `500 ${Math.max(13, fs * .72)}px ${SANS}`; cx.fillText(`Loop ${ring + 1}`, X, Y + 5);
      return !RM;
    }
  });
  st.live = !RM;
};

/* Figure 9: two kinds of repetition */
F.repetition = function (el) {
  const box = $('.cv', el); box.classList.add('lab');
  const PAL = [['#E46A5E', '#D9A441', '#F1E9D6'], ['#7C8BD6', '#E46A5E', '#F1E9D6'], ['#56B3AC', '#D9A441', '#141D3D'], ['#D9A441', '#7C8BD6', '#F1E9D6'], ['#E3A9A0', '#56B3AC', '#141D3D'], ['#8FB07A', '#E46A5E', '#F1E9D6']];
  function formula(cx, s, k) { const p = PAL[k]; cx.fillStyle = CREAM; cx.fillRect(0, 0, s, s); cx.fillStyle = p[0]; cx.beginPath(); cx.arc(s * .5, s * .47, s * .3, Math.PI, 0); cx.fill(); cx.fillStyle = p[1]; cx.fillRect(s * .14, s * .5, s * .72, s * .12); cx.fillStyle = p[2] === '#141D3D' ? '#141D3D' : '#1D2A52'; for (let i = 0; i < 4; i++) cx.fillRect(s * .14, s * (.68 + i * .05), s * .72, s * .012); }
  function question(cx, s, k, t) {
    cx.fillStyle = '#141D3D'; cx.fillRect(0, 0, s, s); cx.strokeStyle = INK; cx.fillStyle = INK; cx.lineWidth = Math.max(1, s * .008); const c = s / 2;
    if (k === 0) { cx.beginPath(); cx.arc(c, c, s * .3, 0, TAU); cx.stroke(); }
    else if (k === 1) for (let i = 0; i < 7; i++) { cx.globalAlpha = .4 + i * .08; cx.beginPath(); cx.arc(c, c, s * (.06 + i * .04), 0, TAU); cx.stroke(); }
    else if (k === 2) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * .2; cx.beginPath(); cx.arc(c + Math.cos(a) * s * .18, c + Math.sin(a) * s * .18, s * .12, 0, TAU); cx.stroke(); }
    else if (k === 3) for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r1 = s * .1, r2 = s * (.22 + .12 * Math.sin(i * 1.7 + t)); cx.beginPath(); cx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); cx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); cx.stroke(); }
    else if (k === 4) { cx.fillStyle = GOLD; for (let i = 0; i < 300; i++) { const a = i * 2.399963, r = s * .32 * Math.sqrt(i / 300); cx.beginPath(); cx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, s * .009 * (1 + (i % 3)), 0, TAU); cx.fill(); } }
    else { cx.beginPath(); for (let i = 0; i < 500; i++) { const a = i * .23 + t * .3, r = s * .33 * Math.sqrt(i / 500) * (1 + .1 * Math.sin(i * .07)); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; i ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke(); }
    cx.globalAlpha = 1;
  }
  const pop = Array.from({ length: 12 }, () => new Spring(0, 140, 15));
  let shown = 0, timer = 0, vis = false;
  const st = stage(box, {
    height: w => w < 640 ? w * 1.25 : w * .32,
    draw(s, dt) {
      const { cx, w, h: H, t } = s, n = w < 640;
      if (RM) shown = 6; else { timer += dt; if (timer > .7) { timer = 0; shown++; if (shown > 9) { shown = 0; pop.forEach(p => p.set(0)); } } }
      const cols = n ? 3 : 6, lab = n ? 0 : w * .17, gap = n ? 8 : 12, sz = (w - lab - gap * (cols - 1)) / cols;
      cx.clearRect(0, 0, w, H);
      const rowsY = n ? [26, H / 2 + 26] : [0, H / 2 + 6];
      ['Repetition as formula', 'Repetition as research'].forEach((L, r) => {
        cx.fillStyle = r ? GOLD : INK; cx.font = `600 ${n ? 15 : 17}px ${SANS}`; cx.textAlign = 'left';
        if (n) cx.fillText(L, 0, rowsY[r] - 10); else { cx.fillText(L, 0, rowsY[r] + 22); cx.fillStyle = MUTE; cx.font = `500 14px ${SANS}`; cx.fillText(r ? 'The question moves' : 'The palette changes', 0, rowsY[r] + 42); }
        for (let k = 0; k < 6; k++) {
          const id = r * 6 + k, p = pop[id]; p.set(k < shown ? 1 : 0); p.step(dt);
          const col = k % cols, row = Math.floor(k / cols), x = lab + col * (sz + gap), y = rowsY[r] + row * (sz + gap) * (n ? 1 : 0);
          if (n && k >= 3) continue;
          cx.save(); const e = clamp(p.x, 0, 1.2), sc = .88 + .12 * e; cx.translate(x + sz / 2, y + sz / 2); cx.scale(sc, sc); cx.translate(-sz / 2, -sz / 2); cx.globalAlpha = clamp(e, 0, 1) * .95 + .05;
          if (e > .02) (r ? question : formula)(cx, sz, k, t); else { cx.fillStyle = 'rgba(241,233,214,.05)'; cx.fillRect(0, 0, sz, sz); }
          cx.restore();
          if (r === 1 || n) { cx.fillStyle = MUTE; cx.font = `500 13px ${SANS}`; cx.textAlign = 'center'; if (r === 1 && !n) cx.fillText('Year ' + (k + 1), x + sz / 2, y + sz + 18); }
        }
      });
      return !RM;
    }
  });
  st.live = !RM;
};

/* Figure 10: who held the volume */
F.share = function (el) {
  el.querySelectorAll('.dots').forEach(d => { const pct = +d.dataset.p; let s = ''; for (let i = 0; i < 100; i++) { const col = i % 10, row = 9 - Math.floor(i / 10); s += `<i class="${i < pct ? 'on' : ''}" style="--k:${row * 10 + col};grid-row:${10 - Math.floor(i / 10)};grid-column:${col + 1}"></i>`; } d.innerHTML = s; });
  const bs = [...el.querySelectorAll('.share b')]; bs.forEach(b => { b.dataset.to = parseInt(b.textContent); b.textContent = '0%'; });
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { el.classList.add('on'); bs.forEach(b => count(b, +b.dataset.to, v => Math.round(v) + '%', 1400)); } }), { threshold: .35 }).observe(el);
};

/* Figure 11: a loop that rewards itself */
F.market = function (el) {
  const box = $('.cv', el); box.classList.add('lab');
  const N = ['Recognizable aesthetic', 'Attention', 'Recognition', 'Incentive to repeat'];
  const P = []; const r = rng(3); for (let i = 0; i < 220; i++) P.push({ u: r(), sp: .06 + r() * .05, o: (r() - .5) * 2 });
  let k = 0, pulse = N.map(() => new Spring(0, 200, 12));
  const st = stage(box, {
    height: w => w < 640 ? w * 1.0 : Math.min(w * .46, 540),
    draw(s, dt) {
      const { cx, w, h: H, t } = s, n = w < 640;
      if (!RM) k += dt / 22; if (k > 1.15) k = 0;
      const tight = clamp(k, 0, 1), sp = 1 + tight * 3.5, rx = mix(w * (n ? .36 : .34), w * .03, ease.io(tight)), ry = mix(H * .34, H * .03, ease.io(tight));
      const X = w / 2, Y = H / 2, pos = u => [X + Math.cos(u * TAU - Math.PI / 2) * rx, Y + Math.sin(u * TAU - Math.PI / 2) * ry];
      cx.fillStyle = 'rgba(20,29,61,.35)'; cx.fillRect(0, 0, w, H);
      cx.strokeStyle = 'rgba(241,233,214,.14)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(X, Y, Math.max(1, rx), Math.max(1, ry), 0, 0, TAU); cx.stroke();
      P.forEach(p => { const pu = p.u; p.u = (p.u + p.sp * sp * dt) % 1; const [x, y] = pos(p.u), off = p.o * (1 - tight) * 10; cx.fillStyle = p.o > .8 ? GOLD : INK; cx.globalAlpha = .7; cx.fillRect(x + off, y + off * .5, 1.8, 1.8);
        N.forEach((_, i) => { const f = i / 4; if ((pu < f && p.u >= f) || (pu > p.u && f === 0)) pulse[i].v += 1.2; }); });
      cx.globalAlpha = 1;
      const fs = Math.max(13, Math.min(19, w / 52));
      N.forEach((L, i) => {
        pulse[i].step(dt); const [x, y] = pos(i / 4), e = clamp(pulse[i].x, 0, 1.5), op = 1 - clamp((tight - .75) * 4, 0, 1);
        cx.globalAlpha = op; cx.font = `600 ${fs}px ${SANS}`; const tw = cx.measureText(L).width + 24;
        cx.fillStyle = PLATE; rr(cx, x - tw / 2, y - fs * .95, tw, fs * 1.9, 3); cx.fill(); cx.strokeStyle = e > .1 ? GOLD : 'rgba(241,233,214,.4)'; cx.lineWidth = 1 + e; cx.stroke();
        cx.fillStyle = e > .1 ? GOLD : INK; cx.textAlign = 'center'; cx.fillText(L, x, y + fs * .35);
      });
      cx.globalAlpha = 1;
      if (tight > .85) { const a = clamp((tight - .85) * 6, 0, 1); cx.globalAlpha = a; cx.fillStyle = GOLD; cx.beginPath(); cx.arc(X, Y, 4 + a * 4, 0, TAU); cx.fill(); cx.fillStyle = SOFT; cx.font = `500 ${fs}px ${SANS}`; cx.textAlign = 'center'; cx.fillText('Only what it already recognizes', X, Y + 34); cx.globalAlpha = 1; }
      else { cx.fillStyle = MUTE; cx.font = `500 ${Math.max(13, fs * .8)}px ${SANS}`; cx.textAlign = 'center'; cx.fillText('The loop tightens as it is rewarded', X, Y + 5); }
      return !RM;
    }
  });
  st.live = !RM;
};

/* Figure 12: new seeds, new systems */
F.diversity = function (el) {
  const box = $('.cv', el), bSeed = $('[data-a=seed]', el), bSys = $('[data-a=sys]', el); box.classList.add('lab');
  const C = ['#E46A5E', '#D9A441', '#7C8BD6', '#56B3AC', '#E3A9A0', '#8FB07A'];
  const SYS = [
    (x, s, R) => { x.strokeStyle = INK; x.lineWidth = 1; const n = 8 + (R() * 8 | 0); for (let i = 0; i < n; i++) { const y = s * (.12 + .76 * i / n); x.beginPath(); for (let k = 0; k <= 40; k++) { const xx = s * (.1 + .8 * k / 40), yy = y + Math.sin(k * .45 + R() * .3 + i) * s * .018; k ? x.lineTo(xx, yy) : x.moveTo(xx, yy); } x.stroke(); } },
    (x, s, R) => { for (let i = 0; i < 7; i++) { x.fillStyle = C[(R() * 4) | 0]; x.globalAlpha = .85; x.beginPath(); x.arc(s * (.22 + R() * .56), s * (.22 + R() * .56), s * (.06 + R() * .16), 0, TAU); x.fill(); } x.globalAlpha = 1; },
    (x, s, R) => { const n = 5 + (R() * 3 | 0), c = s * .8 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = R(); x.fillStyle = k < .15 ? GOLD : INK; if (k < .55) { x.save(); x.translate(s * .1 + (i + .5) * c, s * .1 + (j + .5) * c); x.rotate(((R() * 4) | 0) * Math.PI / 2); x.beginPath(); x.moveTo(-c / 2, -c / 2); x.lineTo(c / 2, -c / 2); x.lineTo(-c / 2, c / 2); x.fill(); x.restore(); } } },
    (x, s, R) => { x.strokeStyle = C[3]; x.lineWidth = 1.3; let px = s / 2, py = s / 2, a = R() * TAU; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < 220; i++) { a += (R() - .5) * 1.1; px = clamp(px + Math.cos(a) * s * .025, s * .08, s * .92); py = clamp(py + Math.sin(a) * s * .025, s * .08, s * .92); x.lineTo(px, py); } x.stroke(); },
    (x, s, R) => { const sub = (x0, y0, w0, h0, d) => { if (d > 4 || (d > 1 && R() < .3)) { x.fillStyle = R() < .2 ? C[(R() * 6) | 0] : 'rgba(241,233,214,.12)'; x.fillRect(x0 + 1, y0 + 1, w0 - 2, h0 - 2); return; } if (w0 > h0) { const k = w0 * (.3 + R() * .4); sub(x0, y0, k, h0, d + 1); sub(x0 + k, y0, w0 - k, h0, d + 1); } else { const k = h0 * (.3 + R() * .4); sub(x0, y0, w0, k, d + 1); sub(x0, y0 + k, w0, h0 - k, d + 1); } }; sub(s * .08, s * .08, s * .84, s * .84, 0); },
    (x, s, R) => { x.fillStyle = C[2]; for (let i = 0; i < 420; i++) { const a = R() * TAU, r = s * .36 * Math.pow(R(), .5 + R()); x.globalAlpha = .7; x.fillRect(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, 1.6, 1.6); } x.globalAlpha = 1; },
    (x, s, R) => { x.strokeStyle = GOLD; x.lineWidth = 1; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(s * .5, s * (.86 + R() * .04), s * (.08 + i * .05), Math.PI * 1.08, Math.PI * 1.92); x.stroke(); } },
    (x, s, R) => { const n = 3 + (R() * 4 | 0); for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? INK : C[0]; x.beginPath(); const px = s * (.2 + R() * .6), py = s * (.2 + R() * .6), r = s * (.06 + R() * .12); x.moveTo(px, py - r); x.lineTo(px + r, py + r); x.lineTo(px - r, py + r); x.fill(); } }];
  let base = 1, gen = 0;
  const flips = Array.from({ length: 24 }, () => ({ p: 1, d: 0, a: [0, 0], b: [0, 0] }));
  const key = (side, k) => side ? [(k + base) % SYS.length, gen * 131 + k * 7 + 999] : [base % SYS.length, gen * 131 + k * 7 + 1];
  flips.forEach((f, i) => { f.b = key(i >= 12 ? 1 : 0, i % 12); f.a = f.b; });
  function retarget(which) { flips.forEach((f, i) => { const side = i >= 12 ? 1 : 0; if (which !== 'both' && which !== side) return; f.a = f.b; f.b = key(side, i % 12); f.p = RM ? 1 : 0; f.d = (i % 12) * .035; }); st.wake(); }
  const cache = new Map();
  function tile(k, S) { const id = k[0] + ':' + k[1] + ':' + Math.round(S); let c = cache.get(id); if (c) return c; const d = Math.min(devicePixelRatio || 1, 2); c = document.createElement('canvas'); c.width = c.height = Math.round(S * d); const x = c.getContext('2d'); x.scale(d, d); x.fillStyle = NIGHT; x.fillRect(0, 0, S, S); SYS[k[0]](x, S, rng(k[1])); if (cache.size > 300) cache.clear(); cache.set(id, c); return c; }
  const st = stage(box, {
    height: w => w < 640 ? w * 1.72 : w * .4,
    draw(s, dt) {
      const { cx, w, h: H } = s, n = w < 640; let more = false;
      const cols = 4, gap = n ? 6 : 8, half = n ? w : (w - 48) / 2, sz = (half - gap * (cols - 1)) / cols;
      cx.clearRect(0, 0, w, H);
      [0, 1].forEach(side => {
        const ox = n ? 0 : side * (half + 48), oy = n ? side * (H / 2) + 30 : 34;
        cx.fillStyle = side ? GOLD : SOFT; cx.font = `600 ${n ? 15 : 16}px ${SANS}`; cx.textAlign = 'left'; cx.fillText(side ? 'Different systems, different questions' : 'Many outputs, one system', ox, oy - 14);
        for (let k = 0; k < 12; k++) {
          const f = flips[side * 12 + k]; if (f.d > 0) { f.d -= dt; more = true; } else if (f.p < 1) { f.p = Math.min(1, f.p + dt * 3.4); more = true; }
          const x = ox + (k % cols) * (sz + gap), y = oy + Math.floor(k / cols) * (sz + gap), p = ease.io(f.p), sx = Math.abs(Math.cos(p * Math.PI));
          cx.save(); cx.translate(x + sz / 2, y + sz / 2); cx.scale(Math.max(.02, sx), 1); cx.drawImage(tile(p < .5 ? f.a : f.b, sz), -sz / 2, -sz / 2, sz, sz); cx.restore();
        }
      });
      return more;
    }
  });
  bSeed.addEventListener('click', () => { gen++; retarget('both'); });
  bSys.addEventListener('click', () => { base++; retarget(1); retarget(0); });
  st.cv.addEventListener('click', () => { gen++; retarget('both'); });
};

const boot = () => document.querySelectorAll('[data-fig]').forEach(el => { const f = F[el.dataset.fig]; if (f) try { f(el); } catch (e) { console.error(el.dataset.fig, e); } });
(document.fonts ? document.fonts.ready : Promise.resolve()).then(boot);
})();
