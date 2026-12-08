// Sound Lab model. The numbers are the bench figures for each part; the synth in page.js plays them.
const PLATES = { pc: { f: 780, flex: .62, db: 0, name: 'polycarbonate' }, fr4: { f: 950, flex: .45, db: 1, name: 'FR4' }, alu: { f: 1400, flex: .3, db: 3, name: 'aluminium' }, brass: { f: 1050, flex: .18, db: 2, name: 'brass' } };
const SWITCHES = { linear: { force: 45, m: 1, db: 0 }, tactile: { force: 62, m: 1.06, db: 2 }, silent: { force: 40, m: .82, db: -9 } };

export function labDerive(s) {
  const p = PLATES[s.plate], w = SWITCHES[s.sw];
  const pitch = p.f * w.m * (s.foam ? .92 : 1);
  const decay = 90 * (1 + p.flex) * (s.foam ? .6 : 1) * (s.sw === 'silent' ? .7 : 1);
  const level = 41 + p.db + w.db - (s.foam ? 3 : 0);
  const word = s.sw === 'silent' ? 'Muted' : pitch < 820 ? 'Round' : pitch < 1000 ? 'Warm' : pitch < 1250 ? 'Bright' : 'Clacky';
  // the trace on the scope: a damped wave drawn from the same pitch and decay
  let d = 'M0,60';
  const amp = Math.min(56, 12 + (level - 28) * 2.6);
  for (let i = 1; i <= 300; i++) { const t = i / 300; const y = 60 - amp * Math.exp(-t * 600 / decay) * Math.sin(t * pitch / 14); d += `L${i * 2},${y.toFixed(1)}`; }
  const on = (b) => (b ? 'true' : 'false');
  return { pitch, decay, level, force: w.force, word, wave: d,
    isPc: on(s.plate === 'pc'), isFr4: on(s.plate === 'fr4'), isAlu: on(s.plate === 'alu'), isBrass: on(s.plate === 'brass'),
    isLinear: on(s.sw === 'linear'), isTactile: on(s.sw === 'tactile'), isSilent: on(s.sw === 'silent'), foam: on(s.foam), noFoam: on(!s.foam) };
}

export const playables = {
  lab: () => ({
    state: { plate: 'pc', sw: 'linear', foam: true },
    derive: labDerive,
    format: { pitch: (v) => `${Math.round(v)} Hz`, decay: (v) => `${Math.round(v)} ms`, level: (v) => `${Math.round(v)} dB`, force: (v) => `${Math.round(v)} gF` },
    actions: {
      'plate-pc': () => ({ plate: 'pc' }), 'plate-fr4': () => ({ plate: 'fr4' }), 'plate-alu': () => ({ plate: 'alu' }), 'plate-brass': () => ({ plate: 'brass' }),
      'sw-linear': () => ({ sw: 'linear' }), 'sw-tactile': () => ({ sw: 'tactile' }), 'sw-silent': () => ({ sw: 'silent' }),
      'foam-on': () => ({ foam: true }), 'foam-off': () => ({ foam: false }),
    },
    say: (s, v, fmt) => `${v.word}: ${fmt('pitch', v.pitch)}, ${fmt('decay', v.decay)} decay, ${fmt('level', v.level)}.`,
  }),
};

// Order configurator: the price really adds up from the parts.
const BUILD = { kit: ['Kit', 389], built: ['Built and tuned', 459] };
const PLATE_P = { pc: ['Polycarbonate', 0], fr4: ['FR4', 0], alu: ['Aluminium', 20], brass: ['Brass', 45] };
const SW_P = { linear: ['Clave linear 45', 0], tactile: ['Tactile 62', 0], silent: ['Silent 40', 10] };
const WEIGHT_P = { brass: ['Brass, PVD', 0], copper: ['Copper, raw', 60] };
playables.order = () => ({
  state: { build: 'built', plate: 'pc', sw: 'linear', weight: 'brass', cable: false, legends: 'win', cap: 'cat' },
  derive: (s) => {
    const kit = s.build === 'kit';
    const total = BUILD[s.build][1] + PLATE_P[s.plate][1] + (kit ? 0 : SW_P[s.sw][1]) + WEIGHT_P[s.weight][1] + (s.cable ? 35 : 0);
    const on = (b) => (b ? 'true' : 'false');
    const lines = [BUILD[s.build][0], `${PLATE_P[s.plate][0]} plate`, kit ? 'No switches, no caps' : SW_P[s.sw][0], `${WEIGHT_P[s.weight][0]} weight`, s.cable ? 'Coiled cable' : 'Straight cable', s.legends === 'mac' ? 'Mac legends' : 'Winkeyless legends', s.cap === 'cat' ? 'Hand-cast cat on F13' : 'Plain F13 cap'];
    return { total, balance: total - 50, buildName: lines[0], plateName: lines[1], swName: lines[2], weightName: lines[3], cableName: lines[4], legendName: lines[5], capName: lines[6], kCat: s.cap === 'cat' ? 'true' : 'false', kPlain: s.cap === 'plain' ? 'true' : 'false',
      pic: kit ? '../assets/img/underside-a-1200.webp' : '../assets/img/three-quarter-1200.webp',
      alt: kit ? 'The empty case from below, as the kit arrives' : 'The built keyboard from the front right',
      mail: `mailto:reservations@clave.example?subject=${encodeURIComponent('Clave 87 reservation')}&body=${encodeURIComponent(lines.join('\n') + `\nTotal $${total}, deposit $50`)}`,
      isKit: kit, isBuilt: on(!kit), isKitP: on(kit), pPc: on(s.plate === 'pc'), pFr4: on(s.plate === 'fr4'), pAlu: on(s.plate === 'alu'), pBrass: on(s.plate === 'brass'),
      sLin: on(s.sw === 'linear'), sTac: on(s.sw === 'tactile'), sSil: on(s.sw === 'silent'), wBrass: on(s.weight === 'brass'), wCopper: on(s.weight === 'copper'),
      cOn: on(s.cable), cOff: on(!s.cable), lWin: on(s.legends === 'win'), lMac: on(s.legends === 'mac') };
  },
  format: { total: (v) => `$${Math.round(v)}`, balance: (v) => `$${Math.round(v)}` },
  actions: {
    kit: () => ({ build: 'kit' }), built: () => ({ build: 'built', $cue: 'success' }),
    'p-pc': () => ({ plate: 'pc' }), 'p-fr4': () => ({ plate: 'fr4' }), 'p-alu': () => ({ plate: 'alu' }), 'p-brass': () => ({ plate: 'brass' }),
    's-lin': () => ({ sw: 'linear' }), 's-tac': () => ({ sw: 'tactile' }), 's-sil': () => ({ sw: 'silent' }),
    'w-brass': () => ({ weight: 'brass' }), 'w-copper': () => ({ weight: 'copper' }),
    'c-on': () => ({ cable: true }), 'c-off': () => ({ cable: false }), 'l-win': () => ({ legends: 'win' }), 'l-mac': () => ({ legends: 'mac' }), 'k-cat': () => ({ cap: 'cat' }), 'k-plain': () => ({ cap: 'plain' }),
  },
  say: (s, v, fmt) => `${v.buildName}, ${v.plateName}. Total ${fmt('total', v.total)}.`,
});

// The Clave key: F13, remapped the way VIA would. Each mapping names the keycode it sends.
const KEYMAP = {
  mute: ['KC_MUTE', (on) => (on ? 'Sound muted' : 'Sound back on')],
  mic: ['LCTL(LSFT(KC_M))', (on) => (on ? 'Mic muted in your call' : 'Mic live again')],
  lock: ['LGUI(KC_L)', () => 'Screen locked'],
  shot: ['LGUI(LSFT(KC_S))', () => 'Screenshot taken'],
  f13: ['KC_F13', () => 'F13 sent to your app'],
};
playables.clavekey = () => ({
  state: { map: 'mute', on: false, n: 0 },
  derive: (s) => {
    const [code, say] = KEYMAP[s.map]; const t = (b) => (b ? 'true' : 'false');
    return { code, status: s.n ? say(s.on) : 'Press the key to try it',
      mMute: t(s.map === 'mute'), mMic: t(s.map === 'mic'), mLock: t(s.map === 'lock'), mShot: t(s.map === 'shot'), mF13: t(s.map === 'f13') };
  },
  actions: {
    'map-mute': () => ({ map: 'mute', on: false, n: 0 }), 'map-mic': () => ({ map: 'mic', on: false, n: 0 }),
    'map-lock': () => ({ map: 'lock', on: false, n: 0 }), 'map-shot': () => ({ map: 'shot', on: false, n: 0 }), 'map-f13': () => ({ map: 'f13', on: false, n: 0 }),
    press: (s) => ({ on: !s.on, n: s.n + 1 }),
  },
  say: (s, v) => `F13 sends ${v.code}. ${v.status}.`,
});
// order: the F13 cap
