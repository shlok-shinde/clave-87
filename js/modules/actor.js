import { gsap, ScrollTrigger } from '../core/lib.js';

// The carried product: one object (the phone, the app window, the synth, the bottle) stays on screen
// and travels between "slots" laid out in the page, so the product is present for the whole story
// (midlife.engineering's synth, Lando Norris' portrait hand-off, Apple's travelling device).
//
//   <div class="actor-slot" data-actor-slot>                  ← slot one: the actor lives here in HTML
//     <div class="actor phone" data-actor>
//       <div class="phone__screen" data-actor-screens>       ← optional: makes it a carried tour
//         <div class="actor-shot">…hero screen…</div>
//       </div>
//     </div>
//   </div>
//   …later chapters:
//   <div class="actor-slot" data-actor-slot data-actor-rotate="-6">
//     <div class="actor-shot">…this chapter's screen…</div>  ← optional
//   </div>
//
// Slots are boxes with the size the product should have there (keep the actor's aspect ratio; scale
// is uniform). The product sits at a slot when the slot is centred in the viewport
// (data-actor-at="top" settles it near the top instead) and glides between slots in between.
//
// Carried tour: with [data-actor-screens] inside the actor, each slot's .actor-shot moves into the
// product on desktop and the screens swap half-way between slots (a slot with no shot keeps the
// current screen). Static pages, reduced motion and phones show each chapter's shot inline in its
// own slot, so style `.actor-slot > .actor-shot` as a finished picture of the product.
// `actor:screen` fires on the actor ({ index, shot }) each time the screen changes, one frame
// later, so listeners registered after actor still get the first one; `actor.dataset.screen`
// holds the current index. Play the screen's own UI choreography there (product-showcase.md §3b).
// Shots moved into the product leave their section: a scene builder's section-scoped q() will not
// find them. Give shots an id and select them from the document.
// On phones the shots stay inline in their slots; a slot inside a scene's stage must fit the
// 100svh stage with its copy, so cap its height there (see product-showcase.md §3a).
//
// Hold through a scene: a slot inside a scene's sticky stage keeps the product still for that
// scene's whole runway, then it travels on.
//
// Plan the path: while travelling, the product crosses a band of the screen. Keep copy out of that
// band, or let the copy wait: data-reveal-after="actor" on a reveal in the same section holds it
// until the product has reached that section's slot. While travelling, <html> carries
// .is-actor-moving; the slot it last reached gets .is-actor-here, and `actor:settle` fires on the
// actor ({ slot, el }) each time it reaches a new slot (passing through counts). scrollshots reports text the product covers.
export default {
  name: 'actor',
  selector: '[data-actor]',
  motionOnly: true,
  init(actor, ctx) {
    if (!ctx.desktop && actor.dataset.actorMobile !== 'true') return;
    const slots = [...document.querySelectorAll('[data-actor-slot]')];
    if (slots.length < 2) return;
    const home = actor.parentNode, homeNext = actor.nextSibling;
    const ease = gsap.parseEase(actor.dataset.actorEase || 'power2.inOut');
    const lerp = (p, q, t) => p + (q - p) * t;

    // Carried tour: gather each slot's screen into the product.
    const holder = actor.querySelector('[data-actor-screens]');
    const shots = slots.map((s, i) => (i === 0 && holder ? holder.querySelector('.actor-shot') : s.querySelector(':scope > .actor-shot')));
    const homes = shots.map((s, i) => (s && i > 0 ? [s.parentNode, s.nextSibling] : null));
    const screenFor = slots.map((_, i) => { for (let j = i; j >= 0; j--) if (shots[j]) return j; return -1; });
    if (holder) {
      shots.forEach((s, i) => { if (s && i > 0) holder.appendChild(s); });
      gsap.set(shots.filter(Boolean), { position: 'absolute', inset: 0, autoAlpha: 0 });
    }
    let screen = -1, reached = null;
    const root = document.documentElement;
    // `reached`: the slot the product last arrived at (passing through counts, so fast scrolls and
    // jumps never skip one). `moving`: mid-leg between two different slots.
    const arrive = (i, moving) => {
      root.classList.toggle('is-actor-moving', moving);
      if (i === reached) return;
      if (reached !== null && slots[reached]) slots[reached].classList.remove('is-actor-here');
      reached = i; window.__actorReached = i;
      slots[i].classList.add('is-actor-here');
      actor.dispatchEvent(new CustomEvent('actor:settle', { bubbles: true, detail: { slot: i, el: slots[i] } }));
    };
    const setScreen = (j) => {
      if (!holder || j === screen || j < 0) return;
      if (screen >= 0) gsap.to(shots[screen], { autoAlpha: 0, duration: 0.35, ease: 'power1.out', overwrite: true });
      gsap.to(shots[j], { autoAlpha: 1, duration: 0.5, ease: 'power1.out', overwrite: true, delay: screen >= 0 ? 0.1 : 0 });
      screen = j; actor.dataset.screen = j;   // late listeners can read the current screen here
      // Next frame, so modules booted after actor (or lazily) still hear the first screen.
      requestAnimationFrame(() => actor.dispatchEvent(new CustomEvent('actor:screen', { detail: { index: j, shot: shots[j] } })));
    };

    // Lift the product into a fixed layer.
    const layer = document.createElement('div');
    layer.className = 'actor-layer';
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: actor.dataset.actorZ || '20' });
    document.body.appendChild(layer);
    Object.assign(actor.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', pointerEvents: 'auto' });
    layer.appendChild(actor);

    // Waypoints: { slot, settle (scrollY where it rests), vy (its viewport y there), x, w, rot }.
    // A slot in a sticky stage gives two waypoints with the same viewport position: a hold.
    let base = 1, pts = [];
    const measure = () => {
      const sy = window.scrollY, vh = innerHeight;
      base = slots[0].offsetWidth || 1;
      actor.style.width = slots[0].offsetWidth + 'px';
      actor.style.height = slots[0].offsetHeight + 'px';
      pts = [];
      slots.forEach((s, i) => {
        const r = s.getBoundingClientRect(), rot = +(s.dataset.actorRotate || 0);
        const stage = s.closest('.scene__stage'), scene = stage && stage.closest('.scene');
        if (scene && getComputedStyle(stage).position === 'sticky') {
          const vy = r.top - stage.getBoundingClientRect().top;
          const top = scene.getBoundingClientRect().top + sy;
          pts.push({ slot: i, settle: top, vy, x: r.left, w: r.width, rot });
          pts.push({ slot: i, settle: top + scene.offsetHeight - vh, vy, x: r.left, w: r.width, rot });
        } else {
          const top = r.top + sy;
          const settle = s.dataset.actorAt === 'top' ? top - 96 : top - (vh - r.height) / 2;
          pts.push({ slot: i, settle, vy: top - settle, x: r.left, w: r.width, rot });
        }
      });
      pts.sort((p, q) => p.settle - q.settle);
    };
    const place = () => {
      const sy = window.scrollY;
      let i = 0; while (i < pts.length - 1 && sy >= pts[i + 1].settle) i++;
      const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
      let x, y, w, rot, slot;
      if (sy <= pts[0].settle || a === b) {            // before the first or past the last: ride with it
        ({ x, w, rot, slot } = a); y = a.vy + (a.settle - sy);
        arrive(a.slot, false);
      } else {
        const raw = Math.min(1, (sy - a.settle) / Math.max(1, b.settle - a.settle));
        const t = ease(raw);
        arrive(raw > 0.96 ? b.slot : a.slot, a.slot !== b.slot && raw > 0.04 && raw < 0.96);
        x = lerp(a.x, b.x, t); y = lerp(a.vy, b.vy, t); w = lerp(a.w, b.w, t); rot = lerp(a.rot, b.rot, t);
        slot = t < 0.5 ? a.slot : b.slot;
      }
      gsap.set(actor, { x, y, scale: w / base, rotation: rot, force3D: true });
      setScreen(screenFor[slot]);
    };
    window.__actor = actor;
    measure(); place();
    const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: place, onRefresh: () => { measure(); place(); } });
    return () => {
      st.kill(); window.__actor = undefined; window.__actorReached = undefined;
      root.classList.remove('is-actor-moving'); slots.forEach((s) => s.classList.remove('is-actor-here'));
      shots.forEach((s, i) => { if (!s) return; gsap.set(s, { clearProps: 'all' }); if (homes[i]) homes[i][0].insertBefore(s, homes[i][1]); });
      gsap.set(actor, { clearProps: 'all' }); actor.removeAttribute('style');
      home.insertBefore(actor, homeNext); layer.remove();
    };
  },
};
