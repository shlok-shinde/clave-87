import { gsap } from '../core/lib.js';
import { lockScroll } from '../core/scroll.js';

// Intro overlay, once per session, tied to real loading. Optional: use it when the page has
// something worth a beat of anticipation (a heavy scene, a sequence, a 3D hero). The hero's HTML is
// already painted underneath, so LCP is not held hostage.
//   <div class="intro" aria-hidden="true"><span data-intro-count>0</span></div>
// Rules it enforces: 0.9 s minimum (so it reads as intentional), 2.4 s maximum (never a wait),
// any click/key/wheel skips it, sessionStorage remembers it was seen. Dispatches `intro:done`;
// load reveals (data-reveal-on="load") start then, so the hand-off is one gesture.
export default {
  name: 'intro',
  selector: '.intro',
  motionOnly: true,
  init(el, ctx) {
    const root = document.documentElement;
    if (!root.classList.contains('has-intro')) return;
    const count = el.querySelector('[data-intro-count]');
    const assets = [...document.querySelectorAll('img[data-preload], img[fetchpriority="high"]')];
    let loaded = 0; const total = assets.length + 1;
    const bump = () => { loaded++; };
    assets.forEach((img) => (img.complete ? bump() : img.addEventListener('load', bump, { once: true })));
    document.fonts?.ready.then(bump) ?? bump();
    lockScroll(ctx.lenis, true);
    const shown = { v: 0 };
    const t0 = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      gsap.ticker.remove(tick);
      try { sessionStorage.setItem('intro-seen', '1'); } catch {}
      gsap.timeline({ onComplete: () => {
        root.classList.remove('has-intro'); lockScroll(ctx.lenis, false);
        document.dispatchEvent(new Event('intro:done'));
      } })
        .to(count, { yPercent: -100, autoAlpha: 0, duration: 0.5, ease: 'io' })
        .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1, ease: 'io' }, '-=0.15');
    };
    const tick = () => {
      const elapsed = (performance.now() - t0) / 1000;
      const real = loaded / total;
      const cap = Math.min(1, elapsed / 0.9);            // never faster than the minimum
      shown.v += (Math.min(real, cap) - shown.v) * 0.12;
      if (count) count.textContent = String(Math.round(shown.v * 100));
      if ((shown.v > 0.995 && elapsed > 0.9) || elapsed > 2.4) { if (count) count.textContent = '100'; finish(); }
    };
    gsap.set(el, { clipPath: 'inset(0% 0% 0% 0%)' });
    gsap.ticker.add(tick);
    const skip = () => finish();
    ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.addEventListener(e, skip, { once: true, passive: true }));
    return () => { gsap.ticker.remove(tick); ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.removeEventListener(e, skip)); };
  },
};
