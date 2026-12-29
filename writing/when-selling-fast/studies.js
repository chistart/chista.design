(() => {
'use strict';
const { RM, TAU, clamp, mix, ease, rng, Spring, h, stage, count, rr } = window.Lab;
const INK = '#F1E9D6', SOFT = '#CFC6B2', MUTE = '#A3ABC6', GOLD = '#D3AC55', NIGHT = '#141D3D', SEAL = '#B0322A';
const CREAM = '#F2ECDF', DARK = '#1C1A17';

const GRAIN = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), d = x.createImageData(200, 200), r = rng(9);
  for (let i = 0; i < 40000; i++) { const v = 160 + (r() - .5) * 70; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
})();
function card(cx, x, y, w, hh, col = CREAM) {
  cx.save(); cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 28; cx.shadowOffsetY = 14; cx.fillStyle = col; cx.fillRect(x, y, w, hh); cx.restore();
}
function grain(cx, x, y, w, hh, a = .16) { cx.save(); cx.beginPath(); cx.rect(x, y, w, hh); cx.clip(); cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = a; for (let i = 0; i < w; i += 200) for (let j = 0; j < hh; j += 200) cx.drawImage(GRAIN, x + i, y + j); cx.restore(); }

const BLOT = new Map();
function blot(col, R, seed) {
  const d = Math.min(devicePixelRatio || 1, 2), px = Math.max(6, Math.round(R * 2.6 * d)), key = col + px + '|' + (seed % 6);
  let c = BLOT.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), r = rng(seed % 6 + 3), m = px / 2, rr0 = px / 2.6;
  for (let L = 0; L < 5; L++) {
    x.beginPath(); const ph = r() * TAU;
    for (let q = 0; q <= 40; q++) { const a = q / 40 * TAU, w = 1 + .09 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 5 + ph * 2) + (r() - .5) * .04, xx = m + Math.cos(a) * rr0 * w, yy = m + Math.sin(a) * rr0 * w; q ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
    x.closePath(); x.globalAlpha = L ? .17 : .5; x.fillStyle = col; x.fill();
  }
  x.globalAlpha = .4; x.strokeStyle = col; x.lineWidth = Math.max(.6, px * .02); x.stroke();
  BLOT.set(key, c); return c;
}

/* Study 1: the copy and the clock */
function growTree(seed, P) {
  const r = rng(seed), segs = [];
  function br(x, y, len, ang, dep, t0) {
    const bend = (r() - .5) * .5 * P.wild, ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    const dur = .55 / (P.depth + 1) * (1.4 - dep * .08);
    segs.push({ x, y, ex, ey, mx: (x + ex) / 2 + Math.cos(ang + Math.PI / 2) * len * bend, my: (y + ey) / 2 + Math.sin(ang + Math.PI / 2) * len * bend, w: P.w * Math.pow(.66, dep), dep, t0, dur, tip: dep === P.depth, c: P.pal[(r() * P.pal.length) | 0], s: (r() * 999) | 0 });
    if (dep >= P.depth) return;
    const k = dep < 1 ? 2 : P.kids + (r() < P.extra ? 1 : 0);
    for (let i = 0; i < k; i++) {
      const sp = (i - (k - 1) / 2) * P.spread + (r() - .5) * P.jit;
      br(ex, ey, len * (P.shrink + (r() - .5) * .14), ang + sp + P.lean, dep + 1, t0 + dur);
    }
  }
  br(0, 0, P.len, -Math.PI / 2, 0, 0);
  const end = Math.max(...segs.map(s => s.t0 + s.dur));
  segs.forEach(s => { s.t0 = s.t0 / end * .88; s.dur = s.dur / end * .88; });
  return segs;
}
function drawTree(cx, segs, ox, oy, S, g, o) {
  const sway = o.sway || 0;
  cx.lineCap = 'round';
  for (const s of segs) {
    const p = clamp((g - s.t0) / s.dur, 0, 1); if (p <= 0) continue;
    const a = sway * (s.dep + 1) * .012;
    const X = v => ox + v[0] * S + a * (-(v[1])) * S * .2, Y = v => oy + v[1] * S;
    const P0 = [s.x, s.y], P1 = [s.mx, s.my], P2 = [s.ex, s.ey];
    const q = (t) => [(1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
    const n = 8; cx.beginPath();
    for (let i = 0; i <= n; i++) { const pt = q(p * i / n); i ? cx.lineTo(X(pt), Y(pt)) : cx.moveTo(X(pt), Y(pt)); }
    cx.strokeStyle = o.line; cx.globalAlpha = o.alpha; cx.lineWidth = Math.max(o.min || .8, s.w * S * (o.thin || 1)); cx.stroke();
    if (o.dash) continue;
    if (s.tip && p >= 1 && o.leaf > 0) {
      const k = clamp((g - s.t0 - s.dur) * 10, 0, 1) * o.leaf, R = S * .028 * (.7 + (s.s % 5) * .12) * ease.back(k), e = q(1);
      if (R > .5) { const b = blot(s.c, S * .028 * 1.3, s.s); cx.globalAlpha = o.alpha * Math.min(1, k * 1.4); cx.drawImage(b, X(e) - R * 1.3, Y(e) - R * 1.3, R * 2.6, R * 2.6); }
    }
  }
  cx.globalAlpha = 1;
}
function clock(el) {
  const box = el.querySelector('.cv'); box.classList.add('lab');
  const inp = el.querySelector('input'), val = el.querySelector('.val'), ctl = el.querySelector('.ctl');
  const stops = ['A day', 'A week', 'A month', 'Three months', 'Six months', 'A year', 'Two years', 'Three years'];
  const ORIG = growTree(11, { depth: 6, kids: 2, extra: .25, spread: .52, jit: .3, shrink: .77, lean: 0, len: .26, w: .034, wild: 1, pal: ['#B0322A', '#D9A441', '#E3A9A0', '#C96A2B'] });
  const OWN = growTree(37, { depth: 7, kids: 2, extra: .4, spread: .7, jit: .55, shrink: .74, lean: .1, len: .22, w: .032, wild: 1.6, pal: ['#2F7F7A', '#3F5BA9', '#D9A441', '#6E8B5E', '#8FB7C9'] });
  const T = new Spring(0, 60, 15);
  const play = h('button', 'bt', 'Let three years pass'); play.type = 'button'; ctl.append(play);
  const caps = h('div', 'lab-caps'); caps.innerHTML = '<p class="lab-k">The idea that came first</p><p class="lab-k" aria-live="polite"></p>'; box.append(caps);
  const cap2 = caps.children[1];
  let playing = 0, lastStop = -1;
  function setGoal(v, now) { T.set(v, now); const i = Math.round(v * (stops.length - 1)); inp.setAttribute('aria-valuetext', stops[i]); st.wake(); }
  inp.addEventListener('input', () => { playing = 0; play.textContent = 'Let three years pass'; setGoal(inp.value / 100); });
  play.addEventListener('click', () => { if (playing) { playing = 0; play.textContent = 'Let three years pass'; return; } if (+inp.value >= 99) { inp.value = 0; T.set(0, true); } playing = 1; play.textContent = 'Pause'; st.wake(); });
  const st = stage(box, {
    height: w => w < 640 ? w * 1.9 : w * .5,
    draw(s, dt) {
      const { cx, w, h: H, t } = s, n = w < 640;
      if (playing) { const v = Math.min(100, +inp.value + dt * 100 / 9); inp.value = v; T.set(v / 100); if (v >= 100) { playing = 0; play.textContent = 'Let three years pass'; } }
      T.step(dt);
      const e = clamp(T.x, 0, 1), gap = n ? 20 : w * .04, cw = n ? w : (w - gap) / 2, chh = n ? (H - gap) / 2 : H;
      cx.clearRect(0, 0, w, H);
      const A = [0, 0], B = n ? [0, chh + gap] : [cw + gap, 0];
      [A, B].forEach(p => { card(cx, p[0], p[1], cw, chh); grain(cx, p[0], p[1], cw, chh, .13); });
      const S = Math.min(cw, chh) * .98, sway = RM ? 0 : Math.sin(t * .9) * 1;
      cx.save(); cx.beginPath(); cx.rect(A[0], A[1], cw, chh); cx.clip();
      drawTree(cx, ORIG, A[0] + cw / 2, A[1] + chh * .93, S * .86, 1, { line: '#2A231C', alpha: 1, leaf: 1, sway });
      cx.restore();
      cx.save(); cx.beginPath(); cx.rect(B[0], B[1], cw, chh); cx.clip();
      const trace = 1 - ease.out(clamp(e * 1.6, 0, 1));
      if (trace > .01) {
        cx.setLineDash([S * .012, S * .01]);
        drawTree(cx, ORIG.filter(q => q.dep < 5), B[0] + cw / 2 + 1.5, B[1] + chh * .93 - 1, S * .86, 1, { line: '#6E7FA8', alpha: .85 * trace, leaf: 0, thin: .18, min: 1, dash: 1 });
        cx.setLineDash([]);
      }
      drawTree(cx, OWN, B[0] + cw / 2, B[1] + chh * .93, S * .96, e, { line: '#2A231C', alpha: 1, leaf: 1, sway });
      cx.restore();
      cx.font = `500 ${n ? 13 : 14}px "Inter Tight",sans-serif`; cx.fillStyle = '#6B6457'; cx.textAlign = 'left';
      const si = Math.round(e * (stops.length - 1));
      cx.fillText(stops[si], B[0] + 16, B[1] + 26);
      const msg = e < .2 ? 'A copy: the outline, nothing inside' : e < .7 ? 'Something is being digested' : 'A new form that remembers its source';
      if (si !== lastStop) { lastStop = si; val.textContent = 'Time with the idea: ' + stops[si].toLowerCase(); }
      if (cap2.textContent !== msg) { cap2.textContent = msg; cap2.classList.toggle('on', e >= .2); }
      return playing || Math.abs(T.x - T.t) > .001;
    }
  });
  st.live = !RM;
  caps.style.setProperty('--n', 1);
}

/* Study 2: four parameters */
function hollow(cx, x0, y0, s, p, a = 1) {
  cx.save(); cx.globalAlpha = a; cx.translate(x0 + s / 2, y0 + s / 2);
  cx.fillStyle = '#F4EEDF'; cx.fillRect(-s / 2, -s / 2, s, s);
  cx.beginPath(); cx.rect(-s / 2, -s / 2, s, s); cx.clip();
  const hue = p.hue, sz = p.size, R = s * .27 * sz;
  const g = cx.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R);
  g.addColorStop(0, `hsl(${hue},75%,74%)`); g.addColorStop(.55, `hsl(${(hue + 30) % 360},62%,54%)`); g.addColorStop(1, `hsl(${(hue + 60) % 360},64%,36%)`);
  cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(R * .12, R * 1.08, R * .9, R * .16, 0, 0, TAU); cx.fill();
  cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, R, 0, TAU); cx.fill();
  cx.rotate(p.rot);
  const n = p.count, whole = Math.floor(n), frac = n - whole;
  for (let i = 0; i < Math.ceil(n); i++) {
    const aa = i / Math.max(1, n) * TAU, d = s * (.2 + .18 * sz), al = i < whole ? 1 : frac;
    cx.globalAlpha = a * al;
    cx.fillStyle = `hsl(${(hue + 180 + i * 7) % 360},58%,${46 + (i % 3) * 8}%)`;
    cx.beginPath(); cx.ellipse(Math.cos(aa) * d, Math.sin(aa) * d, s * .052 * sz, s * .022 * sz, aa, 0, TAU); cx.fill();
  }
  cx.globalAlpha = a;
  cx.strokeStyle = 'rgba(29,42,82,.5)'; cx.lineWidth = Math.max(1, s * .006);
  for (let k = -3; k <= 3; k++) { cx.beginPath(); cx.moveTo(-s, k * s * .09); cx.lineTo(s, k * s * .09 + s * .2); cx.stroke(); }
  cx.restore();
}
function knobs(el) {
  const box = el.querySelector('.cv'); box.classList.add('lab');
  const ins = [...el.querySelectorAll('input')], val = el.querySelector('.val'), [bShuf] = el.querySelectorAll('.bt');
  const stackB = h('button', 'bt', 'Stack them'); stackB.type = 'button'; bShuf.after(stackB);
  const P = { hue: new Spring(200, 120, 20), count: new Spring(8, 120, 20), size: new Spring(1, 120, 20), rot: new Spring(0, 120, 20) };
  const stack = new Spring(0, 90, 18);
  const foot = h('div', 'lab-foot'); foot.innerHTML = '<span class="lab-k">Twelve outputs. Move anything you like.</span>'; box.append(foot);
  const fmsg = foot.firstChild;
  const read = () => { P.hue.set(+ins[0].value); P.count.set(+ins[1].value); P.size.set(ins[2].value / 100); P.rot.set(ins[3].value / 100 * TAU); st.wake(); };
  ins.forEach(i => i.addEventListener('input', read));
  bShuf.addEventListener('click', () => { ins[0].value = Math.random() * 360; ins[1].value = 4 + Math.round(Math.random() * 12); ins[2].value = 70 + Math.random() * 60; ins[3].value = Math.random() * 100; read(); });
  stackB.addEventListener('click', () => {
    const on = stack.t < .5; stack.set(on ? 1 : 0); stackB.textContent = on ? 'Spread them' : 'Stack them'; stackB.classList.toggle('on', on);
    fmsg.innerHTML = on ? 'Laid on top of each other, the twelve <em>line up almost exactly</em>. One picture, twelve prices.' : 'Twelve outputs. Move anything you like.'; st.wake();
  });
  const st = stage(box, {
    height: w => w < 640 ? (w - 16) / 3 * 4 + 24 : (w - 50) / 6 * 2 + 10,
    draw(s, dt) {
      const { cx, w, h: H } = s, n = w < 640, cols = n ? 3 : 6, rows = 12 / cols, gap = 10;
      let more = false; for (const k in P) if (P[k].step(dt)) more = true; if (stack.step(dt)) more = true;
      const cs = (w - gap * (cols - 1)) / cols, k = clamp(stack.x, 0, 1.1), cxm = w / 2 - cs / 2, cym = H / 2 - cs / 2;
      cx.clearRect(0, 0, w, H);
      for (let i = 0; i < 12; i++) {
        const gx = (i % cols) * (cs + gap), gy = Math.floor(i / cols) * (cs + gap);
        const ki = clamp(k * 1.25 - i * .02, 0, 1), e = ease.io(clamp(ki, 0, 1));
        const big = n ? 1.6 : Math.min(1.9, (H - 20) / cs), sz = cs * mix(1, big, e), x = mix(gx, w / 2 - sz / 2, e), y = mix(gy, H / 2 - sz / 2, e), q = { hue: (P.hue.x + i * 9) % 360, count: P.count.x, size: P.size.x * (.92 + (i % 3) * .05), rot: P.rot.x + i * .05 };
        cx.save(); if (e < .98) { cx.shadowColor = 'rgba(0,0,0,.3)'; cx.shadowBlur = 16; cx.shadowOffsetY = 8; } hollow(cx, x, y, sz, q, mix(1, .2, e)); cx.restore();
      }
      if (k > .9) { const big = n ? 1.6 : Math.min(1.9, (H - 20) / cs), sz = cs * big; cx.strokeStyle = GOLD; cx.lineWidth = 1.5; cx.strokeRect(w / 2 - sz / 2 - 6, H / 2 - sz / 2 - 6, sz + 12, sz + 12); }
      val.textContent = '12 outputs, one picture';
      return more;
    }
  });
  read();
}

/* Study 3: the feed */
function feed(el) {
  const wrap = el.querySelector('.feedwrap'), list = el.querySelector('.feed'), val = el.querySelector('.val'), [bSale, bThought, bClear] = el.querySelectorAll('.bt');
  wrap.classList.add('feed2');
  const side = h('aside', 'feedside'); side.innerHTML = '<p class="lab-k">Share of the screen</p><div class="fs-bar"><i></i><b></b></div><dl><div><dt>Sales</dt><dd>0%</dd></div><div><dt>Thoughts</dt><dd>0%</dd></div></dl><p class="lab-k fs-n"></p>';
  wrap.append(side);
  const bar = side.querySelector('.fs-bar i'), bar2 = side.querySelector('.fs-bar b'), dds = side.querySelectorAll('dd'), note = side.querySelector('.fs-n');
  const sale = ['New drop. Live now.', 'Minting now. Link below.', 'Only a few left.', 'Floor is moving. Don’t miss it.', 'Out now. Grab one.', 'Last call.', 'Just listed.', 'Minting today.'];
  const notes = [
    'Three weeks on one problem: how wet pigment should bleed into paper that is already wet. Here are the failed versions and what each one taught me.',
    'This series began with a hand drawing from 2019. The engine came later, to find out what the drawing was trying to become.',
    'I learned this from a painter I admire. Here is their work, and here is where my road turned away from theirs.',
    'The tenth version of the rule that decides where a line stops. The earlier nine are below, in order.'];
  let posts = 0, thoughts = 0, si = 0, ni = 0, clock = 0;
  const thumb = (seed, kind) => {
    const c = h('canvas'), d = Math.min(2, devicePixelRatio || 1), S = 64; c.width = c.height = S * d;
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    if (kind === 'sale') hollow(x, 0, 0, S, { hue: seed * 47 % 360, count: 8, size: 1, rot: seed * .3 });
    else { x.fillStyle = CREAM; x.fillRect(0, 0, S, S); const r = rng(seed * 31 + 5); x.strokeStyle = '#1D2A52'; x.lineWidth = .8; for (let i = 0; i < 9; i++) { x.beginPath(); let px = 8 + r() * 48, py = 8 + r() * 48; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px = clamp(px + (r() - .5) * 26, 4, 60); py = clamp(py + (r() - .5) * 26, 4, 60); x.lineTo(px, py); } x.stroke(); } x.fillStyle = SEAL; x.fillRect(48, 48, 9, 9); }
    return c;
  };
  function measure() {
    const top = wrap.getBoundingClientRect().top, lim = wrap.clientHeight; let a = 0, b = 0;
    list.querySelectorAll('li').forEach(li => { const r = li.getBoundingClientRect(), y0 = Math.max(0, r.top - top), y1 = Math.min(lim * .86, r.bottom - top), v = Math.max(0, y1 - y0); if (li.classList.contains('note')) b += v; else a += v; });
    const t = a + b || 1, pa = a / t, pb = b / t;
    bar.style.transform = `scaleX(${pa})`; bar2.style.transform = `scaleX(${pb})`; bar2.style.left = (pa * 100) + '%';
    dds[0].textContent = Math.round(pa * 100) + '%'; dds[1].textContent = Math.round(pb * 100) + '%';
    note.textContent = thoughts ? (pb > .01 ? 'The thought is still on screen.' : 'The thought has been pushed out of sight.') : 'No thoughts posted yet.';
  }
  const add = kind => {
    const first = new Map(); list.querySelectorAll('li').forEach(li => first.set(li, li.getBoundingClientRect().top));
    const li = h('li', 'post ' + kind), body = h('div', 'pb');
    const n = kind === 'sale' ? posts : thoughts, likes = kind === 'sale' ? 12 + (si * 37) % 90 : 1 + (ni % 3);
    body.innerHTML = `<span class="who"><b>An artist</b> <span>@an_artist</span> <time>now</time></span>`;
    const p = h('p'); p.textContent = kind === 'sale' ? sale[si++ % sale.length] : notes[ni++ % notes.length]; body.append(p);
    const meta = h('span', 'meta'); meta.innerHTML = (kind === 'sale' ? `<span class="price">${(0.02 + (si % 5) * 0.015).toFixed(3)} ETH</span>` : '') + `<span class="likes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><b>0</b></span>`;
    body.append(meta);
    li.append(thumb(posts + thoughts + 3, kind), body); list.prepend(li);
    li._t = clock; li._goal = likes;
    if (kind === 'sale') posts++; else thoughts++;
    const lb = meta.querySelector('.likes b'); count(lb, likes, v => Math.round(v), 1800);
    if (!RM) {
      li.animate([{ opacity: 0, transform: 'translateY(-14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' });
      list.querySelectorAll('li').forEach(o => { const a = first.get(o); if (a == null) return; const b = o.getBoundingClientRect().top; if (a !== b) o.animate([{ transform: `translateY(${a - b}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }); });
    }
    while (list.children.length > 8) list.lastChild.remove();
    val.textContent = `${posts} sales ${posts === 1 ? 'post' : 'posts'}, ${thoughts} ${thoughts === 1 ? 'thought' : 'thoughts'}`;
    setTimeout(measure, 450);
  };
  setInterval(() => { clock++; list.querySelectorAll('time').forEach((t, i) => { const li = t.closest('li'), m = clock - li._t; t.textContent = m < 1 ? 'now' : m + 'm'; }); }, 2600);
  bSale.addEventListener('click', () => add('sale'));
  bThought.addEventListener('click', () => add('note'));
  bClear.addEventListener('click', () => { list.textContent = ''; posts = thoughts = 0; si = ni = 0; for (let i = 0; i < 4; i++) add('sale'); });
  for (let i = 0; i < 4; i++) add('sale');
  if (!RM) {
    let auto = 0;
    new IntersectionObserver(es => es.forEach(e => { clearInterval(auto); if (e.isIntersecting) auto = setInterval(() => { if (posts < 60) add('sale'); }, 2400); }), { threshold: .4 }).observe(el);
  }
}

/* Study 4: written forever */
function hex(n, r) { let s = '0x'; for (let i = 0; i < n; i++) s += '0123456789abcdef'[(r() * 16) | 0]; return s; }
function chain(el) {
  const box = el.querySelector('.cv'); box.classList.add('lab', 'chainbox');
  const val = el.querySelector('.val'), [bMint, bDel] = el.querySelectorAll('.bt');
  const row = h('ol', 'chain'), toast = h('p', 'chain-toast'); toast.setAttribute('role', 'status');
  box.append(row, toast);
  const r = rng(77); let made = 0, prev = hex(12, r), height = 18402113;
  const start = new Date(2026, 8, 22);
  function mint(instant) {
    const d = new Date(start.getTime() + made * 86400000 * 37), seed = 13 + made * 7, hs = hex(12, r);
    const li = h('li', 'blk');
    const c = h('canvas'), dp = Math.min(2, devicePixelRatio || 1), S = 120; c.width = c.height = S * dp; c.getContext('2d').setTransform(dp, 0, 0, dp, 0, 0);
    hollow(c.getContext('2d'), 0, 0, S, { hue: seed * 41 % 360, count: 6 + seed % 6, size: 1, rot: seed });
    li.innerHTML = `<span class="lnk" aria-hidden="true"></span>`;
    li.append(c);
    const dl = h('dl'); dl.innerHTML = `<div><dt>Block</dt><dd>${(height + made * 214337).toLocaleString('en-US')}</dd></div><div><dt>Date</dt><dd>${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div><div><dt>Owner</dt><dd class="own">Chista</dd></div><div><dt>Prev</dt><dd class="hx pv">${prev.slice(0, 8)}…</dd></div><div><dt>Hash</dt><dd class="hx me"></dd></div>`;
    li.append(dl); row.append(li);
    const me = dl.querySelector('.me'), full = hs.slice(0, 8) + '…';
    if (instant || RM) me.textContent = full; else { let i = 0; const ty = setInterval(() => { me.textContent = full.slice(0, ++i); if (i >= full.length) clearInterval(ty); }, 38); li.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }); }
    prev = hs; made++;
    row.scrollTo({ left: row.scrollWidth, behavior: instant || RM ? 'auto' : 'smooth' });
    val.textContent = `${made} on chain, 0 removed`;
  }
  let tt = 0;
  bMint.addEventListener('click', () => mint(false));
  bDel.addEventListener('click', () => {
    const items = row.querySelectorAll('.blk'); if (!items.length) return;
    const last = items[items.length - 1];
    if (!RM) last.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    last.classList.remove('deny'); void last.offsetWidth; last.classList.add('deny');
    items.forEach((b, i) => { b.querySelector('.pv').classList.remove('glow'); void b.offsetWidth; b.querySelector('.pv').style.animationDelay = (i * 70) + 'ms'; b.querySelector('.pv').classList.add('glow'); });
    toast.textContent = 'It stays. Attached to your name.'; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2600);
  });
  for (let i = 0; i < 3; i++) mint(true);
}

const MAP = { clock, knobs, feed, chain };
const boot = () => document.querySelectorAll('[data-fig]').forEach(el => { try { MAP[el.dataset.fig](el); } catch (e) { console.error(el.dataset.fig, e); } });
(document.fonts ? document.fonts.ready : Promise.resolve()).then(boot);
})();
