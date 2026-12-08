import { gsap, ScrollTrigger, SplitText, CustomEase, Flip } from './lib.js';
import { initScroll } from './scroll.js';

// Module contract: export default { selector, init(el, ctx) => cleanup?, motionOnly?, lazy? }
//   selector    CSS selector the module binds to (one init per matching element)
//   init        builds the behaviour; everything GSAP creates inside it is reverted automatically when
//               a breakpoint changes; return a function for anything else you need to undo
//   motionOnly  true = skipped entirely under reduced motion / no .is-motion (the static page stands)
//   lazy        true = init when the element comes within one screen of the viewport (heavy modules)
// ctx = { motion, lenis, desktop, mobile, fine, scenes, playables, refresh(), add(fn) }
export function boot({ modules = [], scenes = {}, playables = {} } = {}) {
  const root = document.documentElement;
  gsap.registerPlugin(...[ScrollTrigger, SplitText, CustomEase, Flip].filter(Boolean));
  if (CustomEase) {
    CustomEase.create('io', '.76,0,.24,1');   // wipes, travel, big moves
    CustomEase.create('out', '.25,1,.5,1');   // arrivals
  }
  gsap.defaults({ ease: CustomEase ? 'out' : 'expo.out', duration: 1 });

  // The head script adds has-intro before the DOM exists; drop it on pages without an .intro.
  if (!document.querySelector('.intro')) root.classList.remove('has-intro');
  const motion = root.classList.contains('is-motion');
  const lenis = motion ? initScroll() : (ScrollTrigger.config({ ignoreMobileResize: true }), null);

  const mm = gsap.matchMedia();
  mm.add({
    desktop: '(min-width: 768px)',
    mobile: '(max-width: 767.98px)',
    fine: '(hover: hover) and (pointer: fine)',
  }, (self) => {
    const { desktop, mobile, fine } = self.conditions;
    const ctx = { motion, lenis, desktop, mobile, fine, scenes, playables, refresh: () => ScrollTrigger.refresh(), add: (fn) => self.add(fn) };
    const cleanups = [];
    const observers = [];
    for (const mod of modules) {
      if (mod.motionOnly && !motion) continue;
      for (const el of document.querySelectorAll(mod.selector)) {
        const run = () => {
          try { const c = mod.init(el, ctx); if (typeof c === 'function') cleanups.push(c); }
          catch (err) { console.error(`[${mod.name || mod.selector}]`, err); el.style.visibility = 'visible'; }
        };
        if (mod.lazy && 'IntersectionObserver' in window) {
          const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); self.add(run); } }, { rootMargin: '100% 0px' });
          io.observe(el); observers.push(io);
        } else run();
      }
    }
    return () => { observers.forEach((o) => o.disconnect()); cleanups.forEach((c) => c()); };
  });

  // Positions depend on fonts and media: measure again once they are in.
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  window.addEventListener('load', refresh, { once: true });

  window.__motionBooted = true;
  root.classList.add('is-ready');
  return { lenis, mm };
}
