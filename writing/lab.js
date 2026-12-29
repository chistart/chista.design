(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = {
  out: t => 1 - Math.pow(1 - t, 4),
  io: t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
  back: t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
};
function rng(s) { s = (s >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hash(a, b = 0) { let h = (a * 374761393 + b * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

class Spring {
  constructor(x = 0, k = 210, c = 26) { this.x = x; this.t = x; this.v = 0; this.k = k; this.c = c; }
  set(t, now) { this.t = t; if (now || RM) { this.x = t; this.v = 0; } return this; }
  step(dt) {
    if (RM) { this.x = this.t; this.v = 0; return false; }
    let n = Math.ceil(dt / 0.008), h = dt / n;
    while (n--) { const a = -this.k * (this.x - this.t) - this.c * this.v; this.v += a * h; this.x += this.v * h; }
    if (Math.abs(this.x - this.t) < 1e-3 && Math.abs(this.v) < 1e-3) { this.x = this.t; this.v = 0; return false; }
    return true;
  }
}

function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

function stage(box, o) {
  const cv = h('canvas'), ft = box.querySelector(':scope > .lab-foot'); ft ? box.insertBefore(cv, ft) : box.appendChild(cv);
  const cx = cv.getContext('2d');
  const st = { cv, cx, w: 0, h: 0, d: 1, t: 0, vis: false, raf: 0, last: 0, live: false };
  function size() {
    const cs = getComputedStyle(box), d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(10, Math.floor(box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))), hh = Math.max(10, Math.round(o.height(w)));
    if (w === st.w && hh === st.h && d === st.d) return;
    st.w = w; st.h = hh; st.d = d; cv.width = w * d; cv.height = hh * d; cv.style.width = w + 'px'; cv.style.height = hh + 'px';
    o.resize && o.resize(st); wake();
  }
  function loop(ts) {
    st.raf = 0;
    const dt = st.last ? Math.min(0.05, (ts - st.last) / 1000) : 1 / 60; st.last = ts; st.t += dt;
    cx.setTransform(st.d, 0, 0, st.d, 0, 0);
    const more = o.draw(st, dt);
    if (st.vis && (more || st.live)) st.raf = requestAnimationFrame(loop); else st.last = 0;
  }
  function wake() { if (st.vis && !st.raf) st.raf = requestAnimationFrame(loop); }
  st.wake = wake;
  new ResizeObserver(size).observe(box);
  new IntersectionObserver(es => es.forEach(e => { st.vis = e.isIntersecting; if (st.vis) wake(); }), { rootMargin: '160px' }).observe(box);
  size(); return st;
}

function pointer(el, hd) {
  const loc = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let down = false, sx = 0, sy = 0, moved = false;
  el.addEventListener('pointerdown', e => { down = true; moved = false; [sx, sy] = loc(e); try { el.setPointerCapture(e.pointerId); } catch (_) {} hd.down && hd.down(sx, sy, e); });
  el.addEventListener('pointermove', e => { const [x, y] = loc(e); if (down && Math.hypot(x - sx, y - sy) > 6) moved = true; hd.move && hd.move(x, y, down, e); });
  const up = e => { if (!down) return; down = false; const [x, y] = loc(e); hd.up && hd.up(x, y, moved, e); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', e => { hd.leave && hd.leave(e); });
}

function count(node, to, fmt = v => Math.round(v).toLocaleString('en-US'), ms = 520) {
  const from = node._v == null ? to : node._v; node._v = to;
  if (RM || from === to) { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const f = now => { const k = Math.min(1, (now - t0) / ms); node.textContent = fmt(mix(from, to, ease.out(k))); if (k < 1 && node._v === to) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

function rr(cx, x, y, w, hh, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + hh, r); cx.arcTo(x + w, y + hh, x, y + hh, r); cx.arcTo(x, y + hh, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }

window.Lab = { RM, TAU, clamp, mix, ease, rng, hash, Spring, h, stage, pointer, count, rr };
})();
