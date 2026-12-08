import { gsap } from './core/lib.js';
import { cue } from './core/events.js';

// force (gF) at travel mm, pressing and returning (the return runs 6 gF lower: hysteresis)
const forceAt = (mm, back) => (mm <= 3.8 ? 30 + 7.5 * mm : 58.5 + (mm - 3.8) * 107) - (back ? 6 : 0);
const chartXY = (mm, back) => [mm * 80, 360 - forceAt(mm, back) * 5];

export const scenes = {
  // The signature: scroll presses one key. Screens 0…4: rest → actuation → bottom out (the photograph
  // cuts in) → hold → return. The drawing, the chart and the readouts all follow one proxy.
  keystroke({ tl, q, beats, enter, cut, ctx }) {
    enter(q('.ks-head'), { y: 24 });
    const stem = q('#sw-stem')[0], spring = q('#sw-spring')[0], leaf = q('#sw-leaf')[0];
    const read = { mm: q('[data-read="mm"]')[0], gf: q('[data-read="gf"]')[0], ms: q('[data-read="ms"]')[0] };
    const press = q('[data-curve="press"]')[0], ret = q('[data-curve="ret"]')[0], dot = q('[data-curve="dot"]')[0];
    const shot = q('.ks__shot')[0];
    const P = { mm: 0, ms: 0, back: 0 };
    gsap.set([press, ret], { strokeDasharray: '1 1', strokeDashoffset: 1 });
    const draw = () => {
      const { mm, ms, back } = P;
      stem && stem.setAttribute('transform', `translate(0 ${(mm * 20).toFixed(2)})`);
      const k = (140 - mm * 20) / 140;
      spring && spring.setAttribute('transform', `translate(0 ${(466 * (1 - k)).toFixed(2)}) scale(1 ${k.toFixed(4)})`);
      leaf && leaf.setAttribute('transform', mm > 1.7 ? `rotate(${Math.min(8, (mm - 1.7) * 6).toFixed(2)} 420 470)` : '');
      read.mm.textContent = mm.toFixed(2);
      read.gf.textContent = Math.round(forceAt(mm, back > .5));
      read.ms.textContent = ms.toFixed(1).padStart(4, '0');
      const [x, y] = chartXY(mm, back > .5); dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1));
      if (back > .5) { press.style.strokeDashoffset = 0; ret.style.strokeDashoffset = (mm / 4).toFixed(3); }
      else { press.style.strokeDashoffset = (1 - mm / 4).toFixed(3); ret.style.strokeDashoffset = 1; }
    };
    draw();
    tl.to(P, { mm: 2, ms: 8, duration: 1, ease: 'none', onUpdate: draw }, 0)
      .to(P, { mm: 4, ms: 18, duration: 1, ease: 'power2.in', onUpdate: draw }, 1)
      .to(P, { ms: 22, duration: .9, ease: 'none', onUpdate: draw }, 2)
      .set(P, { back: 1, onUpdate: draw }, 2.9)
      .to(P, { mm: 0, ms: 46, duration: 1, ease: 'power1.out', onUpdate: draw }, 3);
    beats(q('.beats')[0], { hold: .7, move: .3 });
    // bottom out: the photograph rises from below like the key going down, with the knock
    if (!ctx.mobile) {
      tl.fromTo(shot, { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .22, ease: 'power3.in' }, 1.82)
        .call(() => cue('cut'), null, 2)
        .fromTo(shot.querySelector('img'), { scale: 1.06 }, { scale: 1, duration: .9, ease: 'none' }, 2)
        .to(shot, { clipPath: 'inset(0% 0% 100% 0%)', duration: .3, ease: 'power2.inOut' }, 2.75)
        .set(shot, { autoAlpha: 0 }, 3.05);
    }
  },

  // The stack: the board starts assembled and comes apart into its nine layers; the parts list
  // lights row by row as each layer clears.
  stack({ tl, q, enter }) {
    enter(q('.st-head'), { y: 24 });
    const layers = q('.x-layer'), rows = q('.bom tbody tr');
    const labels = q('.x-layer > :is(path.h, circle, text)');
    // keycaps are layer 1, drawn last in the file; sort by id
    const byId = (id) => layers.find((l) => l.id === `x-${id}`);
    gsap.set(labels, { autoAlpha: 0 });
    for (let i = 1; i <= 9; i++) {
      const l = byId(i); if (!l) continue;
      tl.from(l, { y: -parseFloat(l.dataset.assembled || 0), duration: 1.3, ease: 'io' }, .15 + (9 - i) * .02);
    }
    for (let i = 1; i <= 9; i++) {
      const l = byId(i), t = 1.3 + (i - 1) * .12;
      if (l) tl.to(l.querySelectorAll(':scope > :is(path.h, circle, text)'), { autoAlpha: 1, duration: .15, ease: 'out' }, t);
    }
    tl.to({}, { duration: 9 * .12, ease: 'none', onUpdate() { const n = Math.ceil(this.progress() * 9) - 1; rows.forEach((r, j) => r.classList.toggle('is-on', j === n)); } }, 1.3);
  },
};
