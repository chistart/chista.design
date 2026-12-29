(() => {
'use strict';
const { RM, TAU, clamp, mix, ease, rng, hash, Spring, h, stage, pointer, count, rr } = window.Lab;
const INK = '#F1E9D6', SOFT = '#CFC6B2', MUTE = '#A3ABC6', GOLD = '#D3AC55', PLATE = '#24346A', NIGHT = '#141D3D';
const fmt = n => Math.round(n).toLocaleString('en-US');

const PALS = [
  { n: 'Ink', bg: '#EEEBE4', ink: '#151412', a: '#C23A2B' },
  { n: 'Tide', bg: '#D3DCDD', ink: '#17323F', a: '#DF9E3C' },
  { n: 'Rust', bg: '#E6D2BF', ink: '#3B2519', a: '#B04A22' },
  { n: 'Night', bg: '#1A1918', ink: '#E7E3DA', a: '#D04434' },
  { n: 'Rose', bg: '#F0D3D8', ink: '#2E2F80', a: '#EDB447' }];
const DENS = ['Sparse', 'Even', 'Dense'], FORMS = ['Disc', 'Arc', 'Bar', 'None'], INTR = ['Unbroken', 'Broken', 'Shattered'];
function pickW(w, u) { const t = w.reduce((a, b) => a + b, 0); let s = 0; for (let i = 0; i < w.length; i++) { s += w[i] / t; if (u < s) return i; } return w.length - 1; }
function genes(seed) {
  const r = rng(seed * 9301 + 49297);
  return { pal: pickW([40, 30, 20, 8, 2], r()), dens: pickW([25, 55, 20], r()), form: pickW([35, 30, 25, 10], r()), intr: pickW([50, 38, 12], r()), empty: r() < .02, s: seed };
}

const GRAIN = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160), r = rng(5);
  for (let i = 0; i < 160 * 160; i++) { const v = 150 + (r() - .5) * 90 + (r() < .02 ? -60 : 0); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
})();
const ART = new Map();
function art(g, S) {
  const d = Math.min(devicePixelRatio || 1, 2), px = Math.max(8, Math.round(S * d / 4) * 4);
  const key = `${g.pal}${g.dens}${g.form}${g.intr}${+g.empty}|${g.s}|${px}`;
  let c = ART.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), s = px, p = PALS[g.pal], r = rng(g.s * 7 + 3);
  x.fillStyle = p.bg; x.fillRect(0, 0, s, s);
  const vg = x.createRadialGradient(s * .5, s * .45, s * .2, s * .5, s * .5, s * .78); vg.addColorStop(0, 'rgba(255,255,255,.05)'); vg.addColorStop(1, 'rgba(0,0,0,.10)'); x.fillStyle = vg; x.fillRect(0, 0, s, s);
  const m = s * .12;
  const blot = (cxp, cyp, R, half) => {
    x.save(); if (half) { x.beginPath(); x.rect(0, 0, s, cyp); x.clip(); }
    for (let L = 0; L < 5; L++) {
      x.beginPath(); const ph = r() * TAU;
      for (let q = 0; q <= 48; q++) { const a = q / 48 * TAU, w = 1 + .07 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 7 + ph * 2) + (r() - .5) * .03; const xx = cxp + Math.cos(a) * R * w, yy = cyp + Math.sin(a) * R * w; q ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
      x.closePath(); x.globalAlpha = L === 0 ? .55 : .16; x.fillStyle = p.a; x.fill();
    }
    x.globalAlpha = .35; x.strokeStyle = p.a; x.lineWidth = Math.max(.6, s * .006); x.stroke(); x.restore(); x.globalAlpha = 1;
  };
  if (g.empty) { blot(m + r() * (s - 2 * m), m + r() * (s - 2 * m), s * .04, false); }
  else {
    const n = [6, 11, 19][g.dens], lw = Math.max(.7, s * [.026, .019, .013][g.dens]);
    x.strokeStyle = p.ink; x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const yy = m + (s - 2 * m) * (i / (n - 1)), gaps = [0, r() < .55 ? 1 : 0, 1 + Math.floor(r() * 3)][g.intr];
      const xs = [m]; for (let k = 0; k < gaps; k++) xs.push(m + (s - 2 * m) * (.1 + r() * .8)); xs.sort((a, b) => a - b); xs.push(s - m);
      for (let k = 0; k < xs.length - 1; k++) {
        const a = xs[k] + (k ? s * .035 : 0), b = xs[k + 1] - (k < xs.length - 2 ? s * .035 : 0); if (b <= a) continue;
        const off = g.intr === 2 ? (r() - .5) * s * .035 : 0, tilt = g.intr === 2 ? (r() - .5) * .05 : 0, steps = Math.max(3, Math.round((b - a) / (s * .03)));
        let jy = 0; x.beginPath();
        for (let q = 0; q <= steps; q++) { const xx = mix(a, b, q / steps); jy += (r() - .5) * s * .0016; const y2 = yy + off + jy + (xx - a) * tilt; q ? x.lineTo(xx, y2) : x.moveTo(xx, y2); }
        x.globalAlpha = .9; x.lineWidth = lw; x.stroke(); x.globalAlpha = .18; x.lineWidth = lw * 1.9; x.stroke(); x.globalAlpha = 1;
      }
    }
    const fx = m + r() * (s - 2 * m), fy = m + r() * (s - 2 * m), fr = s * (.12 + r() * .14);
    if (g.form === 0) blot(fx, fy, fr, false);
    else if (g.form === 1) blot(fx, fy, fr * 1.2, true);
    else if (g.form === 2) {
      const bw = fr * .56, y0 = m * .6, y1 = s - m * .6;
      for (let L = 0; L < 4; L++) { x.beginPath(); x.moveTo(fx - bw / 2 + (r() - .5) * s * .01, y0); for (let q = 0; q <= 16; q++) x.lineTo(fx + bw / 2 + (r() - .5) * s * .012, mix(y0, y1, q / 16)); for (let q = 16; q >= 0; q--) x.lineTo(fx - bw / 2 + (r() - .5) * s * .012, mix(y0, y1, q / 16)); x.closePath(); x.globalAlpha = L ? .2 : .6; x.fillStyle = p.a; x.fill(); }
      x.globalAlpha = 1;
    }
  }
  x.globalCompositeOperation = 'multiply'; x.globalAlpha = g.pal === 3 ? .22 : .17; x.drawImage(GRAIN, (r() * 80) | 0, (r() * 80) | 0, 160, 160, 0, 0, s * 1.6, s * 1.6); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  if (ART.size > 2400) ART.clear();
  ART.set(key, c); return c;
}
function paint(cx, g, x, y, S, a = 1) { if (S < 2) return; cx.globalAlpha = a; cx.drawImage(art(g, S), x, y, S, S); cx.globalAlpha = 1; }

function shell(el) {
  const box = el.querySelector('.cv'); box.classList.add('lab');
  return box;
}

function familyFig(el) {
  const box = shell(el), out = el.querySelector('.val'), [bReset] = el.querySelectorAll('button'), pop = el.querySelector('.pop');
  box.parentNode.appendChild(pop);
  const N = 1000, ALL = []; for (let i = 0; i < N; i++) ALL.push(genes(i + 1));
  const KEYS = [['dens', DENS, 'density'], ['form', FORMS, 'form'], ['pal', PALS.map(p => p.n), 'ground'], ['intr', INTR, 'line']];
  let rules = [], geo = null, hover = -1, sel = -1;
  const fade = Array.from({ length: N }, () => new Spring(0, 120, 22)), wave = new Float32Array(N);
  const head = h('div', 'lab-row'), seenL = h('p', 'lab-k', 'The 48 outputs you have seen'), chips = h('div', 'lab-chips');
  head.append(seenL, chips); box.prepend(head);
  const foot = h('div', 'lab-foot'), big = h('b', 'lab-big', '0'), msg = h('span', 'lab-k', 'of 1,000 possible images removed. Tap an output you would correct.');
  foot.append(big, msg); box.append(foot);
  const banned = g => rules.some(r => g[r.k] === r.v && (!g.empty || r.k === 'pal'));
  function apply(origin) {
    const S = geo;
    for (let i = 0; i < N; i++) {
      const b = banned(ALL[i]) ? 1 : 0;
      if (b !== fade[i].t) {
        let dly = 0;
        if (origin != null && S) { const ox = origin % S.dc, oy = Math.floor(origin / S.dc), ix = i % S.dc, iy = Math.floor(i / S.dc); dly = Math.hypot(ix - ox, (iy - oy) * 1.6) * 0.012; }
        wave[i] = RM ? 0 : dly; fade[i].set(b);
      }
    }
    chips.innerHTML = '';
    rules.forEach((r, k) => { const c = h('button', 'lab-chip', `No ${r.lab}<span aria-hidden="true">×</span>`); c.type = 'button'; c.setAttribute('aria-label', `Remove the rule: no ${r.lab}`); c.addEventListener('click', () => { rules.splice(k, 1); apply(null); }); chips.append(c); });
    const gone = ALL.filter(banned).length, seen = ALL.slice(0, 48).filter(banned).length;
    count(big, gone);
    msg.textContent = rules.length ? `of 1,000 possible images will now never exist. You had seen ${seen} of them.` : 'of 1,000 possible images removed. Tap an output you would correct.';
    if (out) out.textContent = rules.length ? `${rules.length === 1 ? 'One rule' : rules.length + ' rules'}, ${fmt(gone)} removed` : 'No rules yet';
    st.wake();
  }
  function openPop(i, x, y) {
    const g = ALL[i]; sel = i;
    pop.innerHTML = `<p>Remove from the system</p>` + KEYS.map(([k, names, lab]) => `<button class="bt" data-k="${k}" data-v="${g[k]}">${lab[0].toUpperCase() + lab.slice(1)}: ${names[g[k]].toLowerCase()}</button>`).join('') + `<button class="bt x">Cancel</button>`;
    const b = box.getBoundingClientRect(); pop.style.left = clamp(x - 124, 8, b.width - 256) + 'px'; pop.style.top = clamp(y + 16, 8, b.height - 250) + 'px'; pop.hidden = false;
    pop.querySelector('button').focus({ preventScroll: true });
  }
  pop.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; pop.hidden = true; const o = sel; sel = -1; st.wake(); if (t.classList.contains('x')) return;
    const k = t.dataset.k, v = +t.dataset.v;
    if (!rules.some(r => r.k === k && r.v === v)) { const q = KEYS.find(z => z[0] === k); rules.push({ k, v, lab: q[2] + ' ' + q[1][v].toLowerCase() }); }
    apply(o);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; sel = -1; st.wake(); } });
  bReset.addEventListener('click', () => { rules = []; pop.hidden = true; apply(null); });
  const st = stage(box, {
    height: w => { const n = w < 640, cols = n ? 6 : 12, rows = 48 / cols, cs = w / cols, dc = n ? 40 : 100; return rows * cs + 36 + (N / dc) * (w / dc); },
    resize(s) { const n = s.w < 640, cols = n ? 6 : 12, cs = s.w / cols, dc = n ? 40 : 100; geo = { cols, cs, dc, dot: s.w / dc, sy: (48 / cols) * cs + 36 }; },
    draw(s, dt) {
      const { cx, w, h: H } = s, { cols, cs, dc, dot, sy } = geo; let more = false;
      for (let i = 0; i < N; i++) { if (wave[i] > 0) { wave[i] -= dt; more = true; continue; } if (fade[i].step(dt)) more = true; }
      cx.clearRect(0, 0, w, H);
      for (let i = 0; i < 48; i++) {
        const f = clamp(fade[i].x, 0, 1.2), x = (i % cols) * cs, y = Math.floor(i / cols) * cs, lift = i === hover && f < .5 ? 1 : 0, pad = 4 - lift * 2;
        paint(cx, ALL[i], x + pad, y + pad, cs - pad * 2, 1 - f * .78);
        if (f > .01) { cx.strokeStyle = GOLD; cx.lineWidth = 2; cx.beginPath(); const L = clamp(f, 0, 1); cx.moveTo(x + 8, y + cs - 8); cx.lineTo(x + 8 + (cs - 16) * L, y + cs - 8 - (cs - 16) * L); cx.stroke(); }
        if (i === sel) { cx.strokeStyle = INK; cx.lineWidth = 2; cx.strokeRect(x + 2, y + 2, cs - 4, cs - 4); }
      }
      cx.fillStyle = 'rgba(241,233,214,.22)'; cx.fillRect(0, sy - 18, w, 1);
      for (let i = 0; i < N; i++) {
        const f = clamp(fade[i].x, 0, 1), x = (i % dc) * dot, y = sy + Math.floor(i / dc) * dot, q = mix(dot * .42, dot * .82, f);
        cx.fillStyle = f > .02 ? `rgba(211,172,85,${.35 + .65 * f})` : i < 48 ? INK : 'rgba(163,171,198,.38)';
        cx.fillRect(x + (dot - q) / 2, y + (dot - q) / 2, q, q);
      }
      return more;
    }
  });
  const hitAt = (x, y) => { if (!geo) return -1; const c = Math.floor(x / geo.cs), r = Math.floor(y / geo.cs); return c >= 0 && c < geo.cols && r >= 0 && r < 48 / geo.cols ? r * geo.cols + c : -1; };
  pointer(st.cv, {
    move: (x, y) => { const i = hitAt(x, y), v = i >= 0 && !banned(ALL[i]) ? i : -1; if (v !== hover) { hover = v; st.cv.style.cursor = v >= 0 ? 'pointer' : ''; st.wake(); } },
    up: (x, y, moved) => { if (moved) return; const i = hitAt(x, y); if (i >= 0 && !banned(ALL[i])) { const r = st.cv.getBoundingClientRect(), b = box.getBoundingClientRect(); openPop(i, x + r.left - b.left, y + r.top - b.top); st.wake(); } else { pop.hidden = true; sel = -1; st.wake(); } },
    leave: () => { if (hover >= 0) { hover = -1; st.wake(); } }
  });
  apply(null);
}

function breedFig(el) {
  const box = shell(el), out = el.querySelector('.val'), bs = el.querySelectorAll('button'), base = el.dataset.src;
  let MAN = null, fam = 'f1', path = [], P = [null, null], kids = null, pickI = -1, hover = -1, geo = null, cache = {}, busy = false, birth = 0;
  const kidS = Array.from({ length: 8 }, () => ({ a: new Spring(0, 140, 20), y: new Spring(0, 160, 18), s: new Spring(1, 300, 24) }));
  const parS = [0, 1].map(() => ({ x: new Spring(0, 120, 20), y: new Spring(0, 120, 20), s: new Spring(1, 120, 20), a: new Spring(1, 140, 22) }));
  let flyer = null;
  const foot = h('div', 'lab-foot'), hint = h('span', 'lab-k', 'Tap a child to make it a parent'), leg = h('span', 'lab-leg', '<i style="background:#F1E9D6"></i>From the first parent<i style="background:#7C88B5"></i>From the second<i style="background:#D3AC55"></i>Mutated');
  foot.append(hint, leg); box.append(foot);
  const load = k => cache[k] || (cache[k] = new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = base + k + '.webp'; }));
  fetch(base + 'manifest.json').then(r => r.json()).then(m => { MAN = m; start(); });
  async function start() {
    path = []; pickI = -1; flyer = null; const p = await load(fam + '-p'); P = [{ im: p, i: 0 }, { im: p, i: 1 }];
    parS.forEach(q => { q.a.set(0, true); q.a.set(1); q.s.set(.9, true); q.s.set(1); q.x.set(0, true); q.y.set(0, true); });
    hint.textContent = 'Tap a child to make it a parent'; await show();
  }
  async function show() {
    const key = fam + '-' + (path.join('-') || 'r'); const im = await load(key); kids = { im, src: MAN[key] }; birth = 0;
    kidS.forEach((k, i) => { k.a.set(0, true); k.y.set(-1, true); k.s.set(.6, true); });
    if (out) out.textContent = `Generation ${path.length + 1}`; st.wake();
  }
  async function choose(i) {
    if (!kids || !kids.im || busy) return;
    const d = path.length;
    if (d >= 2) { pickI = i; hint.textContent = 'Kept. Begin again, or meet the other family.'; kidS.forEach((k, j) => k.a.set(j === i ? 1 : .22)); st.wake(); return; }
    busy = true;
    const slot = d % 2, g = geo, k = g.kids[i], pp = g.par[slot];
    flyer = { im: kids.im, i, x: new Spring(k[0], 90, 17), y: new Spring(k[1], 90, 17), s: new Spring(k[2], 90, 17) };
    flyer.x.set(pp[0]); flyer.y.set(pp[1]); flyer.s.set(pp[2]);
    parS[slot].a.set(0); parS[slot].s.set(.85);
    kidS.forEach((q, j) => { if (j !== i) { q.a.set(0); q.y.set(.6); } else q.a.set(0, true); });
    st.wake();
    await new Promise(r => setTimeout(r, RM ? 0 : 700));
    P[slot] = { im: kids.im, i }; parS[slot].a.set(1, true); parS[slot].s.set(1, true); flyer = null;
    path.push(i); hint.textContent = path.length < 2 ? 'Tap a child to make it a parent' : 'Tap the child you would keep';
    busy = false; await show();
  }
  bs[0].addEventListener('click', () => { fam = 'f1'; bs[0].classList.add('on'); bs[1].classList.remove('on'); start(); });
  bs[1].addEventListener('click', () => { fam = 'f2'; bs[1].classList.add('on'); bs[0].classList.remove('on'); start(); });
  bs[2].addEventListener('click', start);
  const hit = (x, y) => geo ? geo.kids.findIndex(k => Math.abs(x - k[0]) < k[2] * .5 && Math.abs(y - k[1]) < k[2] * .5) : -1;
  const sprite = (cx, im, i, x, y, S, a = 1) => { if (!im || a <= .005 || S < 2) return; cx.globalAlpha = clamp(a, 0, 1); cx.drawImage(im, i * 300, 0, 300, 300, x - S / 2, y - S / 2, S, S); cx.globalAlpha = 1; };
  const st = stage(box, {
    height: w => w < 640 ? w * 1.32 : w * .56,
    resize(s) {
      const n = s.w < 640, w = s.w, H = s.h, topH = n ? H * .44 : H * .54, PS = Math.min(topH * .86, w * (n ? .42 : .24));
      const par = [[w * (n ? .26 : .34), topH * .5, PS], [w * (n ? .74 : .66), topH * .5, PS]];
      const cols = n ? 4 : 8, rows = 8 / cols, ch = (H - topH - 20) / rows, cw = w / cols, KS = Math.min(cw * .96, ch - 22);
      const kids = []; for (let i = 0; i < 8; i++) kids.push([(i % cols + .5) * cw, topH + 12 + Math.floor(i / cols) * ch + (ch - 22) / 2, KS]);
      geo = { par, kids, topH, cw, ch };
    },
    draw(s, dt) {
      const { cx, w, h: H, t } = s; let more = true;
      cx.clearRect(0, 0, w, H);
      if (!P[0] || !geo) return true;
      birth += dt;
      kidS.forEach((k, i) => { if (!busy && pickI < 0 && kids && birth > .15 + i * .06) { k.a.set(1); k.y.set(0); k.s.set(1); } k.a.step(dt); k.y.step(dt); k.s.step(dt); });
      parS.forEach(q => { q.a.step(dt); q.s.step(dt); });
      const g = geo;
      cx.strokeStyle = 'rgba(241,233,214,.5)'; cx.lineWidth = 1.5; const mx = w / 2, my = g.par[0][1], cr = 9;
      cx.beginPath(); cx.moveTo(mx - cr, my - cr); cx.lineTo(mx + cr, my + cr); cx.moveTo(mx + cr, my - cr); cx.lineTo(mx - cr, my + cr); cx.stroke();
      P.forEach((p, i) => { const q = parS[i], [x, y, S] = g.par[i], bob = RM ? 0 : Math.sin(t * 1.1 + i * 2) * 4; sprite(cx, p.im, p.i, x, y + bob, S * q.s.x, q.a.x); });
      cx.font = `500 14px "Inter Tight",sans-serif`; cx.fillStyle = MUTE; cx.textAlign = 'center';
      cx.fillText(path.length ? 'Parent' : 'Parent, from the drawings', g.par[0][0], g.par[0][1] + g.par[0][2] * .5 + 8);
      cx.fillText(path.length ? 'Parent' : 'Parent, from the drawings', g.par[1][0], g.par[1][1] + g.par[1][2] * .5 + 8);
      cx.fillStyle = 'rgba(241,233,214,.16)'; cx.fillRect(0, g.topH, w, 1);
      if (kids && kids.im) for (let i = 0; i < 8; i++) {
        const k = kidS[i], [x, y, S] = g.kids[i], hv = i === hover && !busy ? 1.06 : 1, bob = RM ? 0 : Math.sin(t * 1.4 + i) * 2;
        const born = clamp(k.a.x, 0, 1), ox = (w / 2 - x) * (1 - born) * .35, oy = (g.par[0][1] - y) * (1 - born) * .35;
        sprite(cx, kids.im, i, x + ox, y + oy + k.y.x * 18 + bob, S * k.s.x * hv, k.a.x);
        if (kids.src) { const gn = kids.src[i], bw = Math.min(S * .66, 80), q = bw / gn.length; gn.forEach((v, j) => { const pr = clamp(born * 1.6 - j * .06, 0, 1); cx.globalAlpha = pr * (pickI >= 0 && pickI !== i ? .3 : 1); cx.fillStyle = v === 2 ? GOLD : v ? '#7C88B5' : INK; cx.fillRect(x - bw / 2 + j * q + .5, y + S * .5 + 2, (q - 1.5) * pr, 4); }); cx.globalAlpha = 1; }
      }
      if (flyer) { const f = flyer; f.x.step(dt); f.y.step(dt); f.s.step(dt); sprite(cx, f.im, f.i, f.x.x, f.y.x, f.s.x, 1); }
      return more;
    }
  });
  st.live = !RM;
  pointer(st.cv, {
    move: (x, y) => { const v = hit(x, y); if (v !== hover) { hover = v; st.cv.style.cursor = v >= 0 ? 'pointer' : ''; } },
    up: (x, y, moved) => { if (moved) return; const i = hit(x, y); if (i >= 0) choose(i); },
    leave: () => { hover = -1; }
  });
}

function oddsFig(el) {
  const box = shell(el), out = el.querySelector('.val'), [bReset] = el.querySelectorAll('button');
  const V = [{ n: 'Common field', c: '#7C88B5' }, { n: 'Dense', c: INK }, { n: 'Saturated', c: '#E3949A' }, { n: 'Nearly empty', c: GOLD }];
  const DEF = [62, 24, 11, 3]; let W = DEF.slice(), geo = null, drag = -1, hov = -1;
  const bar = W.map(v => new Spring(v, 260, 28)), share = W.map(() => new Spring(0, 160, 24));
  const N = 120, U = []; for (let i = 0; i < N; i++) U.push(hash(i, 77));
  const cur = new Int8Array(N).fill(-1), flip = Array.from({ length: N }, () => ({ p: 1, from: -1, d: 0 }));
  function variantOf(i) { const t = W.reduce((a, b) => a + b, 0) || 1; let s = 0; for (let k = 0; k < 4; k++) { s += W[k] / t; if (U[i] < s) return k; } return 3; }
  function gOf(i, v) { const g = genes(i * 3 + 11); g.empty = v === 3; if (v === 1) { g.dens = 2; g.intr = 2; } if (v === 2) { g.pal = 4 - (i % 2); g.form = i % 3; } if (v === 0) { g.pal = i % 3; g.dens = 1; g.intr = Math.min(g.intr, 1); } return g; }
  const G = []; for (let i = 0; i < N; i++) G.push([0, 1, 2, 3].map(v => gOf(i, v)));
  const foot = h('div', 'lab-foot'), big = h('b', 'lab-big', '3'), msg = h('span', 'lab-k', ''); foot.append(big, msg); box.append(foot);
  const labels = h('div', 'lab-bars'); V.forEach((v, k) => { const d = h('div', 'lab-bar'); d.innerHTML = `<b>${DEF[k]}%</b><span>${v.n}</span>`; labels.append(d); }); box.prepend(labels);
  function update(origin) {
    const t = W.reduce((a, b) => a + b, 0) || 1;
    W.forEach((v, k) => { bar[k].set(v); share[k].set(v / t); });
    let cnt = 0;
    for (let i = 0; i < N; i++) {
      const v = variantOf(i); if (v === 3) cnt++;
      if (v !== cur[i]) { const f = flip[i]; f.from = cur[i]; f.p = cur[i] < 0 || RM ? 1 : 0; f.d = origin == null ? 0 : (i % geo.cols) * 0.006 + Math.floor(i / geo.cols) * 0.02; cur[i] = v; }
    }
    const s = cnt / N, mood = s < .06 ? 'an exception' : s < .2 ? 'a minority voice' : s < .45 ? 'a second language' : 'the everyday face of the series';
    count(big, cnt); msg.innerHTML = `of 120 are nearly empty. At this weight the empty field is <em>${mood}</em>.`;
    if (out) out.textContent = mood[0].toUpperCase() + mood.slice(1);
    labels.querySelectorAll('b').forEach((b, k) => count(b, W[k] / t * 100, v => Math.round(v) + '%', 260));
    st.wake();
  }
  bReset.addEventListener('click', () => { W = DEF.slice(); update(0); });
  const setW = (k, y) => { const { y0, y1 } = geo; W[k] = Math.round(clamp((y1 - y) / (y1 - y0), 0, 1) * 100); if (W.every(v => v === 0)) W[k] = 1; update(0); };
  const st = stage(box, {
    height: w => w < 640 ? 190 + (w / 10) * 12 + 18 : Math.max(380, (w * .62 / 15) * 8),
    resize(s) {
      const n = s.w < 640, lw = n ? s.w : s.w * .31, y0 = 8, y1 = n ? 170 : s.h - 8, gap = n ? 12 : 16, bw = (lw - gap * 3) / 4;
      const rx = n ? 0 : lw + s.w * .05, ry = n ? y1 + 20 : 0, rw = s.w - rx, cols = n ? 10 : 15, cs = rw / cols;
      geo = { n, y0, y1, bw, gap, rx, ry, cols, cs, bars: [0, 1, 2, 3].map(k => k * (bw + gap)) };
      labels.style.width = n ? '100%' : lw + 'px'; labels.style.setProperty('--bw', bw + 'px'); labels.style.setProperty('--gap', gap + 'px');
    },
    draw(s, dt) {
      const { cx, w, h: H } = s, g = geo; let more = false;
      bar.forEach(b => { if (b.step(dt)) more = true; }); share.forEach(b => { if (b.step(dt)) more = true; });
      cx.clearRect(0, 0, w, H);
      V.forEach((v, k) => {
        const x = g.bars[k], bh = (g.y1 - g.y0) * clamp(bar[k].x / 100, 0, 1.05), top = g.y1 - bh;
        cx.fillStyle = 'rgba(241,233,214,.06)'; rr(cx, x, g.y0, g.bw, g.y1 - g.y0, 3); cx.fill();
        const gr = cx.createLinearGradient(0, top, 0, g.y1); gr.addColorStop(0, v.c); gr.addColorStop(1, v.c + 'B0');
        cx.fillStyle = gr; rr(cx, x, top, g.bw, Math.max(0, bh), 3); cx.fill();
        const act = drag === k || hov === k;
        cx.fillStyle = act ? '#fff' : INK; rr(cx, x - 4, top - (act ? 3 : 2), g.bw + 8, act ? 6 : 4, 2); cx.fill();
        if (act) { cx.fillStyle = NIGHT; for (let q = -1; q <= 1; q++) cx.fillRect(x + g.bw / 2 - 1 + q * 5, top - 1, 2, 2); }
      });
      for (let i = 0; i < N; i++) {
        const f = flip[i]; if (f.d > 0) { f.d -= dt; more = true; } else if (f.p < 1) { f.p = Math.min(1, f.p + dt * 3.6); more = true; }
        const x = g.rx + (i % g.cols) * g.cs, y = g.ry + Math.floor(i / g.cols) * g.cs, S = g.cs - 4, p = ease.io(f.p);
        const showNew = p >= .5, sx = Math.abs(Math.cos(p * Math.PI)), v = showNew || f.from < 0 ? cur[i] : f.from;
        cx.save(); cx.translate(x + 2 + S / 2, y + 2 + S / 2); cx.scale(Math.max(.02, sx), 1);
        paint(cx, G[i][v], -S / 2, -S / 2, S);
        if (v === 3) { cx.strokeStyle = GOLD; cx.lineWidth = 1.5; cx.strokeRect(-S / 2 + .75, -S / 2 + .75, S - 1.5, S - 1.5); }
        cx.restore();
      }
      return more;
    }
  });
  const hitBar = (x, y) => geo ? geo.bars.findIndex(b => x > b - 8 && x < b + geo.bw + 8 && y > geo.y0 - 24 && y < geo.y1 + 12) : -1;
  pointer(st.cv, {
    down: (x, y) => { const k = hitBar(x, y); if (k >= 0) { drag = k; setW(k, y); } },
    move: (x, y, dn) => { if (dn && drag >= 0) setW(drag, y); else { const k = hitBar(x, y); if (k !== hov) { hov = k; st.cv.style.cursor = k >= 0 ? 'ns-resize' : ''; st.wake(); } } },
    up: () => { drag = -1; st.wake(); }, leave: () => { hov = -1; st.wake(); }
  });
  st.cv.style.touchAction = 'pan-y';
  st.cv.addEventListener('touchstart', e => { const r = st.cv.getBoundingClientRect(), t = e.touches[0]; if (hitBar(t.clientX - r.left, t.clientY - r.top) >= 0) e.preventDefault(); }, { passive: false });
  update(null);
}

function mintFig(el) {
  const box = shell(el), out = el.querySelector('.val'), [bOne, bAll, bNew, bRank] = el.querySelectorAll('button');
  const N = 200, KEYS = ['pal', 'dens', 'form', 'intr', 'empty'];
  let ed = 1, G = [], minted = 0, run = false, acc = 0, mode = 0, top = -1, changes = 0, hist = [], geo = null;
  const born = new Float32Array(N);
  const fx = new Spring(0, 170, 22), fy = new Spring(0, 170, 22), pulse = new Spring(0, 200, 14);
  const side = h('div', 'lab-side');
  side.innerHTML = `<p class="lab-k">Ranked rarest so far</p><div class="lab-hero"><canvas></canvas><canvas></canvas></div><dl class="lab-dl"></dl><p class="lab-k">Leaderboard</p><ol class="lab-lb"></ol>`;
  const [hc0, hc1] = side.querySelectorAll('canvas'), dl = side.querySelector('dl'), lb = side.querySelector('ol');
  const wrap = h('div', 'lab-split'), left = h('div', 'lab-main'); wrap.append(left, side); box.append(wrap);
  const head = h('p', 'lab-k', ''); left.append(head);
  const foot = h('div', 'lab-foot'), big = h('b', 'lab-big', '0'), msg = h('span', 'lab-k', 'times the title of rarest has moved.'); foot.append(big, msg); box.append(foot);
  let heroFade = 1, heroPrev = -1, heroCur = -1;
  function newEd() { G = []; for (let i = 0; i < N; i++) G.push(genes(ed * 1000 + i + 7)); minted = 0; top = -1; changes = 0; hist = []; run = false; bAll.classList.remove('on'); bAll.textContent = 'Mint the edition'; born.fill(0); heroCur = heroPrev = -1; lbItems.clear(); lb.innerHTML = ''; ui(); }
  function rank() {
    if (!minted) return []; const f = KEYS.map(() => new Map());
    for (let i = 0; i < minted; i++) KEYS.forEach((k, j) => f[j].set(+G[i][k], (f[j].get(+G[i][k]) || 0) + 1));
    const sc = []; for (let i = 0; i < minted; i++) { let a = 0, b = 0; KEYS.forEach((k, j) => { const p = f[j].get(+G[i][k]) / minted; a += 1 / p; b += -Math.log(p); }); sc.push([i, mode ? b : a]); }
    return sc.sort((x, y) => y[1] - x[1]);
  }
  const lbItems = new Map();
  function ui(r) {
    r = r || rank();
    head.textContent = `Edition ${ed}, ${minted} of ${N} minted`;
    count(big, changes, v => Math.round(v), 300);
    if (out) out.textContent = top >= 0 ? `Rarest: no. ${top + 1}` : 'Not minted';
    if (top !== heroCur) { heroPrev = heroCur; heroCur = top; heroFade = 0; }
    if (top >= 0) {
      const g = G[top], f = KEYS.map(k => { let n = 0; for (let i = 0; i < minted; i++) if (+G[i][k] === +g[k]) n++; return n / minted; });
      const nm = [PALS[g.pal].n + ' ground', DENS[g.dens] + ' lines', FORMS[g.form] + ' form', INTR[g.intr] + ' line', g.empty ? 'Nearly empty' : 'Full field'];
      dl.innerHTML = `<div><dt>No.</dt><dd>${top + 1}</dd></div>` + nm.map((n, j) => `<div><dt>${n}</dt><dd><i style="--p:${Math.max(.02, f[j]).toFixed(3)}"></i>${Math.round(f[j] * 100)}%</dd></div>`).join('');
    } else dl.innerHTML = '<div><dt>Nothing minted yet</dt><dd></dd></div>';
    const top5 = r.slice(0, 5), first = new Map();
    lb.querySelectorAll('li').forEach(li => first.set(li.dataset.i, li.getBoundingClientRect().top));
    const keep = new Set(top5.map(x => String(x[0])));
    lb.querySelectorAll('li').forEach(li => { if (!keep.has(li.dataset.i)) { li.remove(); lbItems.delete(li.dataset.i); } });
    top5.forEach(([i, sc], k) => {
      const id = String(i); let li = lbItems.get(id);
      if (!li) { li = h('li'); li.dataset.i = id; const c = h('canvas'); const d = Math.min(devicePixelRatio || 1, 2); c.width = c.height = 34 * d; c.getContext('2d').drawImage(art(G[i], 34), 0, 0, 34 * d, 34 * d); li.append(c, h('span'), h('b')); lbItems.set(id, li); }
      li.children[1].textContent = `No. ${i + 1}`; li.children[2].textContent = sc.toFixed(mode ? 2 : 0); li.classList.toggle('on', k === 0);
      lb.append(li);
    });
    if (!RM) lb.querySelectorAll('li').forEach(li => { const a = first.get(li.dataset.i), b = li.getBoundingClientRect().top; if (a == null) li.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); else if (Math.abs(a - b) > 1) li.animate([{ transform: `translateY(${a - b}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }); });
    st && st.wake();
  }
  const step = () => {
    if (minted >= N) { run = false; bAll.classList.remove('on'); bAll.textContent = 'Mint the edition'; return; }
    born[minted] = 0.0001; minted++;
    const r = rank(), nt = r[0][0];
    if (nt !== top) { if (top >= 0) changes++; top = nt; pulse.x = 1; pulse.v = 0; pulse.set(0); }
    hist.push(top); ui(r);
  };
  bOne.addEventListener('click', () => { run = false; bAll.classList.remove('on'); bAll.textContent = 'Mint the edition'; step(); });
  bAll.addEventListener('click', () => { if (minted >= N) return; run = !run; bAll.classList.toggle('on', run); bAll.textContent = run ? 'Pause' : 'Mint the edition'; st.wake(); });
  bNew.addEventListener('click', () => { ed++; newEd(); st.wake(); });
  bRank.addEventListener('click', () => {
    mode = 1 - mode; bRank.textContent = mode ? 'Ranking: information score' : 'Ranking: sum of rarities';
    const r = rank(); if (r.length && r[0][0] !== top) { top = r[0][0]; changes++; pulse.x = 1; pulse.set(0); } ui(r);
  });
  const st = stage(left, {
    height: w => { const cols = w < 520 ? 14 : 20; return Math.ceil(N / cols) * (w / cols) + 34; },
    resize(s) { const cols = s.w < 520 ? 14 : 20; geo = { cols, cs: s.w / cols }; const tp = top; if (tp >= 0) { fx.set((tp % cols) * geo.cs, true); fy.set(Math.floor(tp / cols) * geo.cs, true); } },
    draw(s, dt) {
      const { cx, w, h: H } = s, { cols, cs } = geo; let more = false;
      if (run) { acc += dt; while (acc > .045) { acc -= .045; step(); } more = true; }
      if (top >= 0) { fx.set((top % cols) * cs); fy.set(Math.floor(top / cols) * cs); }
      if (fx.step(dt)) more = true; if (fy.step(dt)) more = true; if (pulse.step(dt)) more = true;
      cx.clearRect(0, 0, w, H);
      for (let i = 0; i < N; i++) {
        const x = (i % cols) * cs, y = Math.floor(i / cols) * cs;
        if (i < minted) {
          if (born[i] < 1) { born[i] = RM ? 1 : Math.min(1, born[i] + dt * 3.2); more = true; }
          const b = ease.back(born[i]), S = (cs - 3) * (.7 + .3 * b);
          paint(cx, G[i], x + cs / 2 - S / 2, y + cs / 2 - S / 2, S, clamp(born[i] * 1.5, 0, 1));
        } else { cx.fillStyle = 'rgba(241,233,214,.05)'; cx.fillRect(x + 1.5, y + 1.5, cs - 3, cs - 3); }
      }
      if (top >= 0) { const p = pulse.x * 6; cx.strokeStyle = GOLD; cx.lineWidth = 2.5; cx.strokeRect(fx.x - p, fy.x - p, cs + p * 2, cs + p * 2); }
      const ty = Math.ceil(N / cols) * cs + 22; cx.fillStyle = 'rgba(241,233,214,.18)'; cx.fillRect(0, ty, w, 1);
      for (let i = 1; i < hist.length; i++) if (hist[i] !== hist[i - 1]) { cx.fillStyle = GOLD; cx.fillRect(w * i / N - 1, ty - 9, 2, 9); }
      if (minted) { cx.fillStyle = INK; cx.fillRect(w * minted / N - 1, ty - 4, 2, 8); }
      if (heroFade < 1) { heroFade = RM ? 1 : Math.min(1, heroFade + dt * 3); more = true; }
      drawHero();
      return more;
    }
  });
  function drawHero() {
    const S = hc0.parentNode.clientWidth, d = Math.min(devicePixelRatio || 1, 2);
    [hc0, hc1].forEach(c => { if (c.width !== S * d) { c.width = c.height = S * d; c.style.width = c.style.height = S + 'px'; } });
    const a = hc0.getContext('2d'), b = hc1.getContext('2d'); a.clearRect(0, 0, S * d, S * d); b.clearRect(0, 0, S * d, S * d);
    if (heroPrev >= 0) a.drawImage(art(G[heroPrev], S), 0, 0, S * d, S * d);
    if (heroCur >= 0) b.drawImage(art(G[heroCur], S), 0, 0, S * d, S * d);
    const e = ease.out(heroFade); hc0.style.opacity = heroPrev >= 0 ? 1 - e : 0; hc1.style.opacity = heroCur >= 0 ? e : 0; hc1.style.transform = `scale(${.96 + .04 * e})`;
  }
  newEd();
}

const MAP = { family: familyFig, breed: breedFig, odds: oddsFig, mint: mintFig };
function boot() { document.querySelectorAll('[data-fig]').forEach(el => { const f = MAP[el.dataset.fig]; if (f) try { f(el); } catch (e) { console.error(el.dataset.fig, e); } }); }
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(boot);
})();
