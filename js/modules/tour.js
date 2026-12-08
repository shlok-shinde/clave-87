import { gsap, ScrollTrigger } from '../core/lib.js';

// Product tour: one sticky frame (an app window or a device) while the steps scroll past;
// each step swaps the screen in the frame. The core move for "show the whole product".
//   <section class="tour wrap" data-tour>
//     <div class="tour__frame"><div class="window"><div class="window__bar"><i></i><i></i><i></i></div>
//       <div class="tour__screen"></div></div></div>
//     <ol class="tour__steps" role="list">
//       <li class="tour__step"><div class="stack"><h3 class="h3">Capture</h3><p>…</p></div>
//         <div class="tour__shot">…the real UI for this step, built in HTML…</div></li>
//       …
//     </ol>
//   </section>
// Static (no JS, reduced motion, phones): every step shows its own screen inline.
// Desktop with motion: the shots move into the frame and crossfade as each step crosses the middle.
// Listen for `tour:step` ({ detail: { index, shot } }) to play a step's own UI choreography
// (typing, a cursor clicking, a chart drawing): see references/product-showcase.md.
export default {
  name: 'tour',
  selector: '[data-tour]',
  motionOnly: true,
  init(tour, ctx) {
    if (!ctx.desktop) return;
    const steps = [...tour.querySelectorAll('.tour__step')];
    const shots = steps.map((s) => s.querySelector('.tour__shot'));
    const screen = tour.querySelector('.tour__screen') || tour.querySelector('.tour__frame');
    if (!screen || shots.some((s) => !s)) { console.warn('[tour] every step needs a .tour__shot'); return; }
    const homes = shots.map((s) => [s.parentNode, s.nextSibling]);
    shots.forEach((s) => screen.appendChild(s));
    tour.classList.add('is-live');
    gsap.set(shots, { autoAlpha: 0 });
    const counter = tour.querySelector('[data-beat-count]');
    let current = -1;
    const show = (i) => {
      if (i === current) return;
      const prev = current; current = i;
      const down = i > prev;
      steps.forEach((s, j) => s.classList.toggle('is-active', j === i));
      if (prev >= 0) gsap.to(shots[prev], { autoAlpha: 0, yPercent: down ? -6 : 6, scale: 0.98, duration: 0.5, ease: 'io', overwrite: true });
      gsap.fromTo(shots[i], { autoAlpha: 0, yPercent: down ? 6 : -6, scale: 0.98 }, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.9, ease: 'out', overwrite: true, delay: prev >= 0 ? 0.12 : 0 });
      if (counter) counter.textContent = `${i + 1} / ${steps.length}`;
      tour.dispatchEvent(new CustomEvent('tour:step', { detail: { index: i, shot: shots[i] } }));
    };
    steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => self.isActive && show(i) }));
    show(0);
    return () => {
      tour.classList.remove('is-live');
      steps.forEach((s) => s.classList.remove('is-active'));
      shots.forEach((s, i) => { gsap.set(s, { clearProps: 'all' }); homes[i][0].insertBefore(s, homes[i][1]); });
    };
  },
};
