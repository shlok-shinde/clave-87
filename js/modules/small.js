import { gsap, ScrollTrigger } from '../core/lib.js';
import { num, cue } from '../core/events.js';

// Small attribute-driven behaviours, grouped so app.js stays short.

// <span data-count>5,000</span>+  — the final value is in the HTML (static pages show it); with
// motion it rolls up from 0 once, when it enters. data-count-decimals="1" for decimals.
export const counter = {
  name: 'counter',
  selector: '[data-count]',
  motionOnly: true,
  init(el) {
    const raw = el.textContent.trim();
    const end = parseFloat(raw.replace(/[^\d.-]/g, ''));
    if (isNaN(end)) return;
    const dec = num(el.dataset.countDecimals, (raw.split('.')[1] || '').replace(/\D/g, '').length);
    const fmt = new Intl.NumberFormat(document.documentElement.lang || undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    el.style.fontVariantNumeric = 'tabular-nums';
    const o = { v: 0 };
    el.textContent = fmt.format(0);   // the HTML keeps the real figure for crawlers and static pages
    gsap.to(o, { v: end, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: () => { el.textContent = fmt.format(o.v); }, onComplete: () => { el.textContent = raw; } });
    return () => { el.textContent = raw; };
  },
};

// <figure class="frame" data-parallax="0.12"><img …></figure>  — the picture drifts inside its
// clipped frame (CSS oversizes it by 16%). On any other element it moves the element itself.
export const parallax = {
  name: 'parallax',
  selector: '[data-parallax]',
  motionOnly: true,
  init(el) {
    const amt = num(el.dataset.parallax, 0.12);
    const inner = el.classList.contains('frame') ? el.querySelector('img, video, canvas') : null;
    gsap.fromTo(inner || el, { yPercent: -amt * 50 }, { yPercent: amt * 50, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  },
};

// <a class="btn" data-magnetic="0.3">  — fine pointers only; eases back on leave.
export const magnetic = {
  name: 'magnetic',
  selector: '[data-magnetic]',
  motionOnly: true,
  init(el, ctx) {
    if (!ctx.fine) return;
    const k = num(el.dataset.magnetic, 0.3);
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    const move = (e) => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * k); yTo((e.clientY - r.top - r.height / 2) * k); };
    const leave = () => { xTo(0); yTo(0); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  },
};

// <a data-roll href="#">Work</a>  — label rolls to a copy of itself on hover (CSS does the motion).
export const roll = {
  name: 'roll',
  selector: '[data-roll]',
  init(el) {
    if (el.querySelector('[data-roll-wrap]')) return;
    const label = el.querySelector('[data-roll-label]') || el;
    const text = label.textContent.trim();
    label.innerHTML = '';
    const wrap = document.createElement('span'); wrap.setAttribute('data-roll-wrap', ''); // an attribute, not a class: page classes like .roll can't collide
    const a = document.createElement('span'); a.textContent = text;
    const b = document.createElement('span'); b.textContent = text; b.setAttribute('aria-hidden', 'true');
    wrap.append(a, b); label.appendChild(wrap);
  },
};

// Fixed header: hides while scrolling down, returns on the way up; takes the ink of the
// [data-theme] section beneath it so it stays legible on every chapter.
export const header = {
  name: 'header',
  selector: '[data-header]',
  init(el, ctx) {
    const h = el.offsetHeight || 64;
    const triggers = [];
    if (ctx.motion) triggers.push(ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => el.classList.toggle('is-hidden', s.direction === 1 && s.scroll() > innerHeight * 0.6) }));
    for (const sec of document.querySelectorAll('[data-theme]')) {
      triggers.push(ScrollTrigger.create({ trigger: sec, start: `top ${h / 2}px`, end: `bottom ${h / 2}px`,
        onToggle: (s) => s.isActive && el.style.setProperty('--header-ink', getComputedStyle(sec).color) }));
    }
    return () => triggers.forEach((t) => t.kill());
  },
};

// Seams between chapters. Two neighbouring [data-theme] sections with different grounds meet at a hard
// edge by default, and scrolling slowly through five black/bone edges feels like a strobe. A seam
// blends instead: as the next section rises from 90% to 40% of the viewport, both sections' --bg
// moves to the next ground and --ink flips halfway, so there is never a visible edge.
// The blend runs in OKLab, not RGB: RGB takes black to cream through a muddy grey and pink to cream
// through a dull salmon; OKLab keeps the hue and passes through an even, lighter middle.
//   <main data-seams="blend">      blend every seam (a section with data-seam="cut" keeps its hard edge)
//   <section data-seam="blend">    blend into this section only
//   data-seam-via="#1b1d22"        pass through a third colour (a dip): ground A → via → ground B
// Anything in the section that paints its own ground (a sticky stage) should use var(--bg), not a hex.
// A hard cut stays the right choice when the edge itself is the event (once or twice a page).
export const seams = {
  name: 'seams',
  selector: 'main',
  motionOnly: true,
  init(main) {
    const secs = [...main.querySelectorAll(':scope > [data-theme]')];
    const all = main.dataset.seams === 'blend';
    const tokens = (el) => { const cs = getComputedStyle(el); return { bg: cs.getPropertyValue('--bg').trim(), ink: cs.getPropertyValue('--ink').trim() }; };
    const own = secs.map(tokens);
    secs.forEach((next, i) => {
      if (!i) return;
      const mode = next.dataset.seam || (all ? 'blend' : 'cut');
      const a = own[i - 1], b = own[i];
      if (mode !== 'blend' || (a.bg === b.bg && a.ink === b.ink)) return;
      const stops = [a.bg, next.dataset.seamVia, b.bg].filter(Boolean).map(toLab);
      const mix = labRamp(stops);
      const st = { trigger: next, start: 'top 90%', end: 'top 40%', scrub: true };
      const prev = secs[i - 1], p = { v: 0 };
      let last = 0;
      const paint = () => {
        const c = mix(p.v), ink = p.v >= 0.5 ? b.ink : a.ink;
        // The previous section may still be finishing its own seam above: leave it alone at 0
        // unless this seam is the one handing it back.
        const els = p.v > 0 || last > 0 ? [prev, next] : [next];
        els.forEach((el) => { el.style.setProperty('--bg', c); el.style.setProperty('--ink', ink); });
        if ((last < 0.5) !== (p.v < 0.5) && last + p.v > 0) cue('transition');   // the ground turns over
        last = p.v;
      };
      gsap.fromTo(p, { v: 0 }, { v: 1, ease: 'none', immediateRender: false, scrollTrigger: st, onUpdate: paint });
      next.style.setProperty('--bg', a.bg); next.style.setProperty('--ink', a.ink);   // until the seam starts, it wears its neighbour's ground
    });
    // inline tokens are not GSAP's to revert: clear them when the breakpoint changes
    return () => secs.forEach((el) => { el.style.removeProperty('--bg'); el.style.removeProperty('--ink'); });
  },
};

// Any CSS colour → OKLab, by painting it (handles hex, rgb(), hsl(), oklch(), color-mix(), names).
let probe;
function toLab(css) {
  probe ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = css; probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
// A piecewise OKLab ramp through the stops, t in 0…1 → an oklab() string the browser paints directly.
function labRamp(stops) {
  return (t) => {
    const n = stops.length - 1, x = Math.min(n - 1e-9, Math.max(0, t * n)), k = Math.floor(x), f = x - k;
    const [A, B] = [stops[k], stops[Math.min(n, k + 1)]];
    const c = A.map((v, j) => v + (B[j] - v) * f);
    return `oklab(${c[0].toFixed(4)} ${c[1].toFixed(4)} ${c[2].toFixed(4)})`;
  };
}

// Horizontal track inside a scene: the stage holds while the track slides sideways. The scene's
// runway is sized to the track automatically, so --length is not needed.
//   <section class="scene" data-scene-horizontal> <div class="scene__stage"> <div class="track" data-track>…</div> </div> </section>
// Phones get the same move unless the section has data-horizontal-mobile="native" (then the track
// is a native swipe row: give it overflow-x: auto and scroll-snap in your CSS for that breakpoint).
export const horizontal = {
  name: 'horizontal',
  selector: '[data-scene-horizontal]',
  motionOnly: true,
  init(section, ctx) {
    const track = section.querySelector('[data-track]');
    if (!track) return;
    if (ctx.mobile && section.dataset.horizontalMobile === 'native') { section.classList.add('is-native-row'); return () => section.classList.remove('is-native-row'); }
    const distance = () => Math.max(0, track.scrollWidth - section.clientWidth);
    const size = () => section.style.setProperty('--length', String(1 + distance() / innerHeight * 1.1));
    size();
    ScrollTrigger.addEventListener('refreshInit', size);
    const tween = gsap.to(track, { x: () => -distance(), ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: num(section.dataset.scrub, 0.6), invalidateOnRefresh: true } });
    section.__containerAnimation = tween; // child triggers can use { containerAnimation: section.__containerAnimation }
    // Keyboard: a card that takes focus while off to the side scrolls the page until it is in view.
    const onFocus = (e) => {
      const card = e.target.closest('[data-track] > *'); if (!card || !distance()) return;
      const p = Math.min(1, Math.max(0, (card.offsetLeft - section.clientWidth * 0.1) / distance()));
      const st = tween.scrollTrigger; const y = st.start + (st.end - st.start) * p;
      ctx.lenis ? ctx.lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y);
    };
    section.addEventListener('focusin', onFocus);
    return () => { section.removeEventListener('focusin', onFocus); ScrollTrigger.removeEventListener('refreshInit', size); section.style.removeProperty('--length'); };
  },
};

// An authored cursor. The page designs it (shape, colour, blend, an SVG of the concept's own tool);
// this module only moves it and tells it what it is over. Desktop with a fine pointer, motion on.
//   <div class="cursor" data-cursor-el aria-hidden="true"><span data-cursor-label></span></div>
//   <div class="cursor-dot" data-cursor-dot aria-hidden="true"></div>          optional exact hotspot
// One visible cursor, always: while the authored cursor runs, the system cursor is hidden
// (html.cursor-replace). Over text fields, iframes and [data-native-cursor] the roles swap: the
// authored cursor fades out and the system one (I-beam, the embed's own) takes over. Pointing stays
// exact: the hotspot is [data-cursor-dot] if the page has one, the cursor itself when
// data-cursor-lag="0", and otherwise a small .cursor-hotspot the module adds (style it in page CSS).
// The cursor elements stay hidden unless the module runs (html.has-cursor): touch, reduced motion
// and the static page get the system cursor and nothing else.
//   data-cursor-lag="0.35"                 on [data-cursor-el]: seconds of follow (0 = locked, exact)
// On the page:
//   data-cursor="Play"                     label text while over the element (empty: no label)
//   data-cursor-state="drag"               sets data-state on the cursor: style each state in CSS
//   data-cursor-snap                       the cursor takes the element's box (its frame becomes the cursor)
// The cursor gets classes is-hover (links, buttons, [data-cursor]), is-down, is-text, is-snapped, is-away
// and custom properties --vx, --vy (px per frame), --speed (0–1), --angle (deg of travel), --w, --h
// (snap size), so CSS can stretch it along its path, tilt it, fill it, morph it.
// Without [data-cursor-el], [data-cursor] labels still work as a small pill that follows the system
// cursor (a label, not a second pointer).
export const cursor = {
  name: 'cursor',
  selector: 'body',
  motionOnly: true,
  init(_body, ctx) {
    if (!ctx.fine) return;
    const root = document.documentElement;
    let el = document.querySelector('[data-cursor-el]'), made = false;
    if (!el) {
      if (!document.querySelector('[data-cursor]')) return;
      el = document.createElement('div'); made = true;
      el.className = 'cursor-tag'; el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-cursor-el', '');
      el.innerHTML = '<span data-cursor-label></span>';
      document.body.appendChild(el);
    }
    const label = el.querySelector('[data-cursor-label]');
    const lag = num(el.dataset.cursorLag, made ? 0.45 : 0.35);
    let dot = document.querySelector('[data-cursor-dot]'), madeDot = false;
    if (!made && !dot && lag > 0) {   // a lagging shape alone is not a pointer: add an exact hotspot
      dot = document.createElement('div'); dot.className = 'cursor-hotspot'; dot.setAttribute('aria-hidden', 'true');
      dot.setAttribute('data-cursor-dot', ''); document.body.appendChild(dot); madeDot = true;
    }
    if (!made) root.classList.add('cursor-replace', 'has-cursor');
    const xTo = lag ? gsap.quickTo(el, 'x', { duration: lag, ease: 'power3.out' }) : (v) => gsap.set(el, { x: v });
    const yTo = lag ? gsap.quickTo(el, 'y', { duration: lag, ease: 'power3.out' }) : (v) => gsap.set(el, { y: v });
    const dx = dot && gsap.quickSetter(dot, 'x', 'px'), dy = dot && gsap.quickSetter(dot, 'y', 'px');
    const off = made ? 14 : 0;
    let px = innerWidth / 2, py = innerHeight / 2, lx = px, ly = py, vx = 0, vy = 0, snapEl = null;
    const set = (k, v) => el.style.setProperty(k, v);
    const move = (e) => {
      px = e.clientX; py = e.clientY;
      if (dot) { dx(px); dy(py); }
      if (!snapEl) { xTo(px + off); yTo(py + off); }
      el.classList.remove('is-away'); dot?.classList.remove('is-away');
    };
    const tick = () => {   // velocity, smoothed, for stretch and tilt
      vx += (px - lx - vx) * 0.25; vy += (py - ly - vy) * 0.25; lx = px; ly = py;
      const sp = Math.min(1, Math.hypot(vx, vy) / 40);
      set('--vx', vx.toFixed(2)); set('--vy', vy.toFixed(2)); set('--speed', sp.toFixed(3));
      if (sp > 0.02) set('--angle', `${(Math.atan2(vy, vx) * 180 / Math.PI).toFixed(1)}deg`);
    };
    gsap.ticker.add(tick);
    const interactive = 'a, button, [role="button"], label, summary, select, [data-cursor], [data-cursor-snap], [data-action], [data-input]';
    const native = 'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable], iframe, [data-native-cursor]';
    const over = (e) => {
      const t = e.target;
      const nat = !!t.closest?.(native);   // the system cursor's turn: hide ours so only one shows
      el.classList.toggle('is-native', nat); dot?.classList.toggle('is-native', nat);
      const text = t.closest('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable], p, li, h1, h2, h3, blockquote');
      const hit = t.closest(interactive);
      el.classList.toggle('is-hover', !!hit);
      el.classList.toggle('is-text', !!text && !hit);
      const lab = t.closest('[data-cursor]');
      if (label) label.textContent = lab ? lab.dataset.cursor : '';
      el.classList.toggle('has-label', !!(lab && lab.dataset.cursor));
      const st = t.closest('[data-cursor-state]'); if (st) el.dataset.state = st.dataset.cursorState; else delete el.dataset.state;
      const sn = t.closest('[data-cursor-snap]');
      if (sn !== snapEl) {
        snapEl = sn; el.classList.toggle('is-snapped', !!sn);
        if (sn) { const r = sn.getBoundingClientRect(); set('--w', `${r.width}px`); set('--h', `${r.height}px`); set('--r', getComputedStyle(sn).borderRadius); xTo(r.left + r.width / 2); yTo(r.top + r.height / 2); }
        else { xTo(px + off); yTo(py + off); }
      }
      if (made) gsap.to(el, { opacity: lab && lab.dataset.cursor ? 1 : 0, scale: lab && lab.dataset.cursor ? 1 : 0.6, duration: 0.3, ease: 'out', overwrite: 'auto' });
    };
    const down = () => el.classList.add('is-down'), up = () => el.classList.remove('is-down');
    const leave = () => { el.classList.add('is-away'); dot?.classList.add('is-away'); };
    const onScroll = () => { if (snapEl) { const r = snapEl.getBoundingClientRect(); xTo(r.left + r.width / 2); yTo(r.top + r.height / 2); } };
    if (made) gsap.set(el, { opacity: 0, scale: 0.6 });
    el.classList.add('is-away'); dot?.classList.add('is-away');   // hidden until the pointer first moves
    window.addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerover', over);
    window.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave); window.addEventListener('scroll', onScroll, { passive: true });
    window.__cursor = el;
    const onBlur = () => leave();   // the pointer went into an iframe or another window
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      root.classList.remove('has-cursor'); if (madeDot) dot.remove();
      gsap.ticker.remove(tick);
      window.removeEventListener('pointermove', move); document.removeEventListener('pointerover', over);
      window.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave); window.removeEventListener('scroll', onScroll);
      root.classList.remove('cursor-replace'); if (made) el.remove(); window.__cursor = null;
    };
  },
};

// Scroll as material: the page's scroll speed and progress, as custom properties on the elements that
// ask for them, so CSS can make type stretch, pictures lean or a rule fill as you scroll.
//   data-scroll-fx="skew|stretch|lean|drift|blur"   a ready effect (capped, eased back at rest)
//   data-scroll-vars                                 just the variables, for your own CSS:
//     --scroll-v (−1…1, signed speed), --scroll-speed (0…1), --scroll-dir (1 / −1), --scroll-p (0…1 page)
// Effects use the individual translate / scale / rotate properties, so they compose with GSAP's
// transforms; skew uses transform, so put it on a wrapper GSAP does not move.
export const scrollFx = {
  name: 'scroll-fx',
  selector: 'body',
  motionOnly: true,
  init(_body, ctx) {
    const els = [...document.querySelectorAll('[data-scroll-fx], [data-scroll-vars]')];
    if (!els.length) return;
    let target = 0, v = 0, dir = 1, p = 0, last = '', y0 = scrollY;
    const onScroll = (l) => { target = Math.max(-1, Math.min(1, l.velocity / 50)); dir = l.direction || dir; p = l.progress || 0; };
    const tick = () => {
      if (!ctx.lenis) {   // data-scroll-feel="native": read the browser's own scroll
        const dy = scrollY - y0; y0 = scrollY; if (dy) { target = Math.max(-1, Math.min(1, dy / 50)); dir = Math.sign(dy); }
        p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
      }
      v += (target - v) * 0.12; target *= 0.9;          // rises with the wheel, settles back at rest
      const key = `${v.toFixed(3)}|${dir}|${p.toFixed(3)}`; if (key === last) return; last = key;
      for (const el of els) {
        el.style.setProperty('--scroll-v', v.toFixed(3)); el.style.setProperty('--scroll-speed', Math.abs(v).toFixed(3));
        el.style.setProperty('--scroll-dir', dir); el.style.setProperty('--scroll-p', p.toFixed(3));
      }
    };
    ctx.lenis?.on('scroll', onScroll); gsap.ticker.add(tick);
    return () => { ctx.lenis?.off?.('scroll', onScroll); gsap.ticker.remove(tick); };
  },
};

// <button data-motion-toggle>Motion: on</button>  — a site-wide pause for everything that moves on
// its own (WCAG 2.2.2). Remembers the choice; the head script reads it before first paint.
export const motionToggle = {
  name: 'motion-toggle',
  selector: '[data-motion-toggle]',
  init(btn, ctx) {
    btn.setAttribute('aria-pressed', String(!ctx.motion));
    btn.textContent = ctx.motion ? (btn.dataset.labelOn || 'Reduce motion') : (btn.dataset.labelOff || 'Enable motion');
    const click = () => { try { localStorage.setItem('motion', ctx.motion ? 'off' : 'on'); } catch {} location.reload(); };
    btn.addEventListener('click', click);
    return () => btn.removeEventListener('click', click);
  },
};
