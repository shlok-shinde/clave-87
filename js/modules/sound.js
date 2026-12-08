// Sound layer: designed, synthesized, and off until the visitor turns it on.
//
//   <button class="sound-toggle" data-sound-toggle aria-pressed="false">
//     <span data-on>Sound on</span><span data-off>Sound off</span></button>
//   <html data-sound-kit="paper">              the page's kit (default "soft"); pick it from the lane
//   data-sound-bed="media/bed.mp3"             on the toggle: an ambient loop, quiet, while sound is on
//   data-sound-scroll                          on the toggle: a soft air texture that follows scroll speed
//   [data-sfx="tap"]                           plays a cue on click;  [data-sfx-hover="hover"] on pointer enter
//
// Everything else sends cues with cue('name') from core/events.js: scene cuts and beats, the beat
// counter, playable products, seams. Cue names are semantic (what happened); the kit maps each one
// to a voice. Nothing is a file, so there is nothing to license or load; a bed is the one exception
// (use a track you have the rights to, CC0 or licensed, and credit it).
//
// Browsers only allow audio after a click or key press. The toggle is that gesture. A visitor who
// turned sound on before is remembered, and the page starts sounding at their first click or key.
// Cues fire only while sound is on, the tab is visible and the page is not under reduced data.
// window.__sound exposes { on, kit, played, byName } for scrollshots.

const KITS = {
  // voice: [synth, frequency Hz, length s, level]
  soft:      { tap: ['blip', 660, 0.07, 0.5], hover: ['blip', 1320, 0.03, 0.12], beat: ['blip', 880, 0.05, 0.3], count: ['tick', 2400, 0.012, 0.18],
               transition: ['air', 900, 0.45, 0.35], cut: ['air', 1400, 0.25, 0.35], success: ['chime', 660, 0.7, 0.45], change: ['blip', 520, 0.06, 0.35] },
  paper:     { tap: ['tick', 1800, 0.02, 0.45], hover: ['rustle', 5200, 0.05, 0.1], beat: ['rustle', 3800, 0.16, 0.35], count: ['tick', 3200, 0.01, 0.16],
               transition: ['rustle', 3000, 0.38, 0.55], cut: ['thump', 110, 0.12, 0.45], success: ['chime', 784, 0.6, 0.35], change: ['tick', 1400, 0.025, 0.4] },
  film:      { tap: ['tick', 1200, 0.03, 0.45], hover: ['tick', 4000, 0.008, 0.08], beat: ['thump', 70, 0.18, 0.45], count: ['tick', 2600, 0.01, 0.2],
               transition: ['air', 600, 0.55, 0.4], cut: ['thump', 55, 0.22, 0.6], success: ['chime', 523, 0.8, 0.35], change: ['tick', 900, 0.03, 0.4] },
  broadcast: { tap: ['beep', 1046, 0.06, 0.3], hover: ['beep', 2093, 0.02, 0.08], beat: ['beep', 784, 0.09, 0.28], count: ['beep', 1568, 0.02, 0.14],
               transition: ['sweep', 400, 0.4, 0.3], cut: ['beep', 523, 0.12, 0.3], success: ['chime', 1046, 0.5, 0.35], change: ['beep', 1318, 0.05, 0.28] },
  mech:      { tap: ['tick', 900, 0.025, 0.6], hover: ['tick', 3000, 0.01, 0.12], beat: ['tick', 600, 0.04, 0.5], count: ['tick', 2200, 0.008, 0.25],
               transition: ['air', 1800, 0.3, 0.3], cut: ['thump', 90, 0.1, 0.55], success: ['chime', 880, 0.5, 0.3], change: ['tick', 1300, 0.03, 0.5] },
  glass:     { tap: ['chime', 1568, 0.25, 0.25], hover: ['blip', 3136, 0.04, 0.08], beat: ['chime', 1174, 0.35, 0.22], count: ['blip', 2637, 0.02, 0.12],
               transition: ['air', 2400, 0.6, 0.25], cut: ['chime', 784, 0.4, 0.3], success: ['chime', 1318, 0.9, 0.35], change: ['blip', 1760, 0.05, 0.25] },
};

let ac, master, noise;
const state = { on: false, kit: 'soft', played: 0, byName: {}, last: {} };

function ensure() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  master = ac.createGain(); master.gain.value = 0.55; master.connect(comp); comp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}

function env(g, t, a, len, level) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}
function osc(type, f, t, len, level, bend = 1) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + len);
  env(g, t, 0.004, len, level); o.connect(g); g.connect(master); o.start(t); o.stop(t + len + 0.02);
}
function noiseHit(f, q, t, len, level, sweep = 1, a = 0.005) {
  const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f, t);
  if (sweep !== 1) bp.frequency.exponentialRampToValueAtTime(f * sweep, t + len);
  env(g, t, a, len, level); s.connect(bp); bp.connect(g); g.connect(master);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
const SYNTHS = {
  blip: (f, t, len, l) => osc('sine', f, t, len, l, 0.85),
  beep: (f, t, len, l) => osc('square', f, t, len, l * 0.35),
  tick: (f, t, len, l) => noiseHit(f, 2.5, t, Math.max(len, 0.012), l, 1, 0.001),
  thump: (f, t, len, l) => { osc('sine', f * 1.6, t, len, l, 0.45); noiseHit(1800, 1, t, 0.02, l * 0.4, 1, 0.001); },
  air: (f, t, len, l) => noiseHit(f * 0.5, 0.9, t, len, l * 0.6, 3, len * 0.45),
  sweep: (f, t, len, l) => osc('triangle', f, t, len, l * 0.6, 2.5),
  rustle: (f, t, len, l) => { for (let i = 0; i < 5; i++) noiseHit(f * (0.8 + Math.random() * 0.5), 3, t + i * len / 6, len / 3, l * (0.5 + Math.random() * 0.5), 1, 0.002); },
  chime: (f, t, len, l) => { osc('sine', f, t, len, l * 0.6); osc('sine', f * 1.5, t + 0.04, len * 0.8, l * 0.35); osc('sine', f * 2, t, len * 0.4, l * 0.15); },
};

export function play(name, { gain = 1, rate = 1 } = {}) {
  if (!state.on || document.hidden || !ensure() || ac.state !== 'running') return;
  const kit = KITS[state.kit] || KITS.soft, v = kit[name] || kit.tap;
  const now = ac.currentTime;
  if (now - (state.last[name] || 0) < (name === 'count' ? 0.03 : 0.07)) return;   // no machine-gun repeats
  state.last[name] = now;
  const [synth, f, len, level] = v;
  SYNTHS[synth](f * rate * (0.98 + Math.random() * 0.04), now + 0.005, len, level * gain);
  state.played++; state.byName[name] = (state.byName[name] || 0) + 1;
}

export default {
  name: 'sound',
  selector: '[data-sound-toggle]',
  init(btn, ctx) {
    state.kit = document.documentElement.dataset.soundKit || 'soft';
    window.__sound = state;
    let bed, air, airGain;
    const remembered = (() => { try { return localStorage.getItem('sound') === 'on'; } catch { return false; } })();
    const render = () => { btn.setAttribute('aria-pressed', String(state.on)); document.documentElement.classList.toggle('is-sound', state.on); };
    const startExtras = () => {
      if (btn.dataset.soundBed && !bed) { bed = new Audio(btn.dataset.soundBed); bed.loop = true; bed.volume = 0.22; }
      bed?.play().catch(() => {});
      if (btn.hasAttribute('data-sound-scroll') && ctx.lenis && !air) {
        const s = ac.createBufferSource(), lp = ac.createBiquadFilter(); airGain = ac.createGain();
        s.buffer = noise; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 700; airGain.gain.value = 0;
        s.connect(lp); lp.connect(airGain); airGain.connect(master); s.start(); air = s;
        ctx.lenis.on('scroll', onScroll);
      }
    };
    const onScroll = ({ velocity }) => {
      if (!airGain) return;
      const v = Math.min(1, Math.abs(velocity) / 60) * 0.12;
      airGain.gain.setTargetAtTime(state.on ? v : 0, ac.currentTime, 0.12);
    };
    const setOn = (on) => {
      state.on = on; render();
      try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {}
      if (on) { ensure()?.resume().then(() => { startExtras(); play('tap'); }); }
      else { bed?.pause(); airGain?.gain.setTargetAtTime(0, ac.currentTime, 0.05); }
    };
    const onClick = () => setOn(!state.on);
    btn.addEventListener('click', onClick);
    // remembered "on": sound starts with the first gesture anywhere (browsers allow nothing earlier)
    const firstGesture = () => { if (state.on) ensure()?.resume().then(startExtras); };
    if (remembered) { state.on = true; addEventListener('pointerdown', firstGesture, { once: true, capture: true }); addEventListener('keydown', firstGesture, { once: true, capture: true }); }
    render();

    const onCue = (e) => play(e.detail.name, e.detail);
    const onTap = (e) => { const t = e.target.closest?.('[data-sfx]'); if (t && t !== btn) play(t.dataset.sfx || 'tap'); };
    const onHover = (e) => { const t = e.target.closest?.('[data-sfx-hover]'); if (t && !t.contains(e.relatedTarget)) play(t.dataset.sfxHover || 'hover'); };
    const onVis = () => { if (!ac) return; if (document.hidden) { ac.suspend(); bed?.pause(); } else if (state.on) { ac.resume(); bed?.play().catch(() => {}); } };
    document.addEventListener('cue', onCue);
    document.addEventListener('click', onTap);
    if (ctx.fine) document.addEventListener('pointerover', onHover);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      btn.removeEventListener('click', onClick);
      document.removeEventListener('cue', onCue); document.removeEventListener('click', onTap);
      document.removeEventListener('pointerover', onHover); document.removeEventListener('visibilitychange', onVis);
      ctx.lenis?.off?.('scroll', onScroll);
      bed?.pause(); try { air?.stop(); } catch {}
    };
  },
};
