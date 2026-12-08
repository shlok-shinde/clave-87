// Small shared helpers.
const root = document.documentElement;

// Run cb once the intro overlay has left (or at once when there is no intro this visit).
export function whenIntroDone(cb) {
  if (!root.classList.contains('has-intro') || !document.querySelector('.intro')) return cb();
  document.addEventListener('intro:done', () => cb(), { once: true });
}

export const introPending = () => root.classList.contains('has-intro') && !!document.querySelector('.intro');

export const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);

// Sound cues. Modules and scene builders name *what happened* (a transition, a beat, a tap), never a
// sound file; the page's sound kit (sound.js) decides what that sounds like, or stays silent when the
// visitor has not turned sound on. Safe to call on pages without the sound module.
//   cue('transition')  cue('beat')  cue('tap')  cue('success', { gain: 0.6 })
export const cue = (name, opts = {}) => document.dispatchEvent(new CustomEvent('cue', { detail: { name, ...opts } }));
