import { gsap } from '../core/lib.js';
import { cue } from '../core/events.js';

// Playable product: the visitor uses the rebuilt UI, and its numbers really change.
//   <div class="app" data-playable="budget"> … <b data-bind="safe"></b>
//     <input type="range" data-input="spend" …> <button data-action="share" aria-pressed="false">…</button>
//     <span class="meter" data-bind-style="--v:used"></span> <li data-bind-class="is-over:over">…</li>
//     <p class="sr-only" data-announce aria-live="polite"></p> <button data-action="reset">Reset</button> </div>
// The model lives in js/playables.js:
//   export const playables = { budget: () => ({
//     state: { spend: 18.4, shared: false },
//     derive: (s) => ({ safe: 38 - s.spend, used: s.spend / 38 }),          // computed values, may read state
//     format: { safe: (v) => `£${v.toFixed(2)}`, used: (v) => `${Math.round(v * 100)}%` },
//     actions: { share: (s) => ({ shared: !s.shared }) },                 // return a patch (or mutate s)
//     inputs: { spend: (s, el) => ({ spend: +el.value }) },
//     say: (s, v) => `Safe to spend ${v.safe}`,                           // announced after a change
//     demo: [['input', 'spend', 26], ['action', 'share']],                // optional: played once by a ghost hand
//   }) }
// Bindings: data-bind (text), data-bind-style="--v:key" (custom property, raw value), data-bind-class
// ="is-on:key", data-bind-attr="aria-pressed:key", data-bind-value="key" (inputs). Several per element,
// comma separated. Numbers that change roll to their new value (data-bind-tween="off" to stop it).
// Works without motion too (it is the product, not decoration); only the rolls and the ghost hand
// need motion. Every action and input sends a sound cue ('tap' / 'change'; a model may return
// { $cue: 'success' } in a patch for a bigger moment).
// root.__playable = { state, view, act(name), input(name, value), reset() } for tests and scrollshots.

const parse = (spec) => (spec || '').split(',').map((p) => p.trim()).filter(Boolean).map((p) => { const i = p.indexOf(':'); return i < 0 ? [p, p] : [p.slice(0, i).trim(), p.slice(i + 1).trim()]; });

export default {
  name: 'playable',
  selector: '[data-playable]',
  init(root, ctx) {
    const make = ctx.playables?.[root.dataset.playable];
    if (!make) { console.warn(`[playable] no model named "${root.dataset.playable}" in playables.js`); return; }
    const m = make({ root, ctx });
    const initial = structuredClone(m.state || {});
    let state = structuredClone(initial), view = {}, touched = false;
    const fmt = (k, v) => (m.format?.[k] ? m.format[k](v, state) : typeof v === 'number' ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : v);
    const announcer = root.querySelector('[data-announce]');
    const shown = new WeakMap();

    const render = (animate) => {
      view = { ...state, ...(m.derive ? m.derive(state) : {}) };
      root.querySelectorAll('[data-bind]').forEach((el) => {
        const k = el.dataset.bind, v = view[k]; if (v === undefined) return;
        const was = shown.get(el);
        if (animate && ctx.motion && typeof v === 'number' && typeof was === 'number' && was !== v && el.dataset.bindTween !== 'off') {
          const o = { v: was }; gsap.to(o, { v, duration: 0.45, ease: 'out', overwrite: true, onUpdate: () => { el.textContent = fmt(k, o.v); } });
        } else el.textContent = fmt(k, v);
        shown.set(el, v);
      });
      root.querySelectorAll('[data-bind-style]').forEach((el) => parse(el.dataset.bindStyle).forEach(([prop, k]) => view[k] !== undefined && el.style.setProperty(prop, view[k])));
      root.querySelectorAll('[data-bind-class]').forEach((el) => parse(el.dataset.bindClass).forEach(([cls, k]) => el.classList.toggle(cls, !!view[k])));
      root.querySelectorAll('[data-bind-attr]').forEach((el) => parse(el.dataset.bindAttr).forEach(([attr, k]) => {
        const v = view[k]; if (v === false || v == null) el.removeAttribute(attr); else el.setAttribute(attr, v === true ? (attr.startsWith('aria-') ? 'true' : '') : v);
      }));
      root.querySelectorAll('[data-bind-value]').forEach((el) => { const v = view[el.dataset.bindValue]; if (v !== undefined && document.activeElement !== el) el.value = v; });
    };
    const apply = (patch, sound) => {
      if (patch && typeof patch === 'object') { const { $cue, ...rest } = patch; Object.assign(state, rest); if ($cue) sound = $cue; }
      render(true); cue(sound);
      if (announcer && m.say) announcer.textContent = m.say(state, view, fmt);
      root.dispatchEvent(new CustomEvent('playable:change', { bubbles: true, detail: { state, view } }));
    };
    const act = (name, el, e) => {
      if (name === 'reset') { state = structuredClone(initial); return apply(null, 'transition'); }
      const fn = m.actions?.[name]; if (!fn) return console.warn(`[playable] no action "${name}"`);
      apply(fn(state, el, e), 'tap');
    };
    const input = (name, el, e) => { const fn = m.inputs?.[name]; if (fn) apply(fn(state, el, e), 'change'); };

    const onClick = (e) => { const el = e.target.closest('[data-action]'); if (!el || !root.contains(el)) return; touched = true; stopDemo(); act(el.dataset.action, el, e); };
    const onInput = (e) => { const el = e.target.closest('[data-input]'); if (!el || !root.contains(el)) return; touched = true; stopDemo(); input(el.dataset.input, el, e); };
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onInput);
    render(false);

    // The ghost hand: once, when the product first comes into view, it performs the model's demo
    // steps so the visitor sees that it is real, then hands over. Any touch stops it for good.
    let ghost, demoTl, io;
    const stopDemo = () => { demoTl?.kill(); demoTl = null; ghost?.remove(); ghost = null; };
    if (ctx.motion && m.demo?.length) {
      io = new IntersectionObserver(([en]) => {
        if (!en.isIntersecting || touched || demoTl) return; io.disconnect();
        ghost = document.createElement('span'); ghost.className = 'ghost-hand'; ghost.setAttribute('aria-hidden', 'true');
        if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
        root.appendChild(ghost);
        demoTl = gsap.timeline({ delay: 0.8, onComplete: () => gsap.to(ghost, { autoAlpha: 0, duration: 0.4, onComplete: stopDemo }) });
        gsap.set(ghost, { autoAlpha: 0, x: root.clientWidth * 0.5, y: root.clientHeight * 0.8 });
        demoTl.to(ghost, { autoAlpha: 1, duration: 0.3 });
        m.demo.forEach(([kind, name, value]) => {
          const el = root.querySelector(kind === 'input' ? `[data-input="${name}"]` : `[data-action="${name}"]`); if (!el) return;
          const r = el.getBoundingClientRect(), o = root.getBoundingClientRect();
          demoTl.to(ghost, { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, duration: 0.7, ease: 'io' })
            .to(ghost, { scale: 0.8, duration: 0.1, yoyo: true, repeat: 1 })
            .call(() => { if (kind === 'input') { el.value = value; input(name, el); } else act(name, el); })
            .to({}, { duration: 0.6 });
        });
      }, { threshold: 0.6 });
      io.observe(root);
    }
    root.__playable = { get state() { return state; }, get view() { return view; }, act: (n) => act(n, root.querySelector(`[data-action="${n}"]`)), input: (n, v) => { const el = root.querySelector(`[data-input="${n}"]`); if (el) { el.value = v; input(n, el); } }, reset: () => act('reset') };
    return () => { root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); root.removeEventListener('change', onInput); io?.disconnect(); stopDemo(); };
  },
};
