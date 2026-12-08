// Page furniture: drawings inlined from their files, the travel readout (the whole page is one
// keystroke: 0.0 mm at the top, 4.0 mm at the close), the sheet number, the crosshair's
// coordinates, dimension lines that draw themselves, and the Sound Lab's synth.
import { labDerive } from './playables.js';

export async function inlineSvgs() {
  await Promise.all([...document.querySelectorAll('[data-svg]')].map(async (el) => {
    try { const r = await fetch(el.dataset.svg, { cache: 'no-cache' }); if (r.ok) el.innerHTML = await r.text(); } catch (e) { /* the <img> fallback stays */ }
  }));
}

export function page() {
  const root = document.documentElement, head = document.querySelector('[data-header]');
  // travel readout
  const out = document.querySelector('[data-travel]');
  let raf = 0;
  const travel = () => { raf = 0; const max = root.scrollHeight - innerHeight; const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0; if (out) out.textContent = (p * 4).toFixed(2); head?.style.setProperty('--travel', p.toFixed(4)); };
  addEventListener('scroll', () => { raf ||= requestAnimationFrame(travel); }, { passive: true }); travel();
  // sheet number + header ground
  const sheet = document.querySelector('[data-sheet]');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const s = e.target; if (sheet) sheet.textContent = s.dataset.sheetNo; head?.style.setProperty('--hbg', getComputedStyle(s).getPropertyValue('--bg')); }), { rootMargin: '-8% 0px -90% 0px' });
  document.querySelectorAll('[data-sheet-no]').forEach((s) => io.observe(s));
  // dimension lines draw when their figure is on screen
  const dio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-drawn'); dio.unobserve(e.target); } }), { rootMargin: '0px 0px -30% 0px' });
  document.querySelectorAll('[data-draw-on]').forEach((el) => dio.observe(el));
  // crosshair: coordinates in mm from the page origin, ink flips on dark sheets
  const xh = document.querySelector('.xhair'), xy = xh?.querySelector('.xhair__xy');
  if (xh && matchMedia('(pointer: fine)').matches) {
    let pend = 0, ev;
    addEventListener('pointermove', (e) => { ev = e; pend ||= requestAnimationFrame(() => { pend = 0; const mm = 25.4 / 96; xy.textContent = `X ${(ev.clientX * mm).toFixed(1)}  Y ${((ev.clientY + scrollY) * mm).toFixed(1)}`; const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-theme]'); xh.classList.toggle('on-dark', t?.dataset.theme === 'ink'); }); }, { passive: true });
  }
  lab();
}

// ---------- Sound Lab synth: a keystroke built from the model's pitch, decay and level ----------
let ac, master;
function audio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function knock(v, s, wide = false) {
  const a = audio(), t = a.currentTime + .005, vol = Math.pow(10, (v.level - 44) / 20);
  const pitch = v.pitch * (wide ? .74 : 1) * (1 + (Math.random() - .5) * .04), dec = v.decay / 1000 * (wide ? 1.3 : 1);
  // the click: a short burst of noise through a band around the plate's ring
  const n = Math.floor(a.sampleRate * .025), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
  const src = a.createBufferSource(); src.buffer = buf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = pitch * 2.6; bp.Q.value = 1.4;
  const g1 = a.createGain(); g1.gain.value = vol * (s.sw === 'silent' ? .25 : .9);
  src.connect(bp).connect(g1).connect(master); src.start(t);
  // the body: the case ringing at the plate's pitch
  const o = a.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * .82, t + dec);
  const g2 = a.createGain(); g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vol * .55, t + .002); g2.gain.exponentialRampToValueAtTime(.0001, t + dec);
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = s.foam ? 1800 : 4200;
  o.connect(g2).connect(lp).connect(master); o.start(t); o.stop(t + dec + .05);
  // the thock: a low thump from the brass and the desk
  const o2 = a.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(wide ? 120 : 160, t); o2.frequency.exponentialRampToValueAtTime(70, t + .06);
  const g3 = a.createGain(); g3.gain.setValueAtTime(vol * .8, t); g3.gain.exponentialRampToValueAtTime(.0001, t + .07);
  o2.connect(g3).connect(master); o2.start(t); o2.stop(t + .1);
  // a tactile switch adds the bump's tick a few milliseconds before
  if (s.sw === 'tactile') { const c = a.createBufferSource(); c.buffer = buf; const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000; const g4 = a.createGain(); g4.gain.value = vol * .35; c.connect(hp).connect(g4).connect(master); c.start(t - .004 > a.currentTime ? t - .004 : t); }
}
function lab() {
  const el = document.querySelector('[data-playable="lab"]'); if (!el) return;
  const state = () => el.__playable?.state || { plate: 'pc', sw: 'linear', foam: true };
  const play = (wide) => { const s = state(); knock(labDerive(s), s, wide); };
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: .25 }).observe(el.closest('section'));
  el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]'); if (k) { play(k.dataset.key === ' '); return; }
    if (e.target.closest('[data-action]')) requestAnimationFrame(() => play(false));
  });
  const down = new Set();
  addEventListener('keydown', (e) => {
    if (!visible || e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || e.target.closest?.('button, a, input, textarea, select, [contenteditable]')) return;
    if (e.key === ' ') e.preventDefault();
    if (down.has(e.code)) return; down.add(e.code);
    play(e.key === ' ');
    const b = el.querySelector(`[data-key="${CSS.escape(e.key.toLowerCase())}"]`); b?.classList.add('is-down');
  });
  addEventListener('keyup', (e) => { down.delete(e.code); el.querySelectorAll('.key.is-down').forEach((b) => b.classList.remove('is-down')); });
}
