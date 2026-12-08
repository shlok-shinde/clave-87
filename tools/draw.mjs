// Generates the Clave 87 drawing set as SVG files in assets/drawings/.
// node tools/draw.mjs   (re-run after changing a dimension; the drawings are data, not art)
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = new URL('../assets/drawings/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const f = (n) => +n.toFixed(2);
const pts = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
const STYLE = `<style>
  .s{fill:none;stroke:currentColor;stroke-width:1.4;stroke-linejoin:round;stroke-linecap:round}
  .t{stroke-width:.8}.k{stroke-width:2.2}.h{stroke-dasharray:6 4;stroke-width:.9}.c{stroke-dasharray:18 4 3 4;stroke-width:.7;opacity:.6}
  .face{fill:var(--sheet,#f3efe6)}.hatch{fill:url(#hatch)}.solid{fill:currentColor}.acc{color:var(--sheet-accent,#e9a514)}
  text{font-family:var(--font-mono,'Martian Mono',ui-monospace,monospace);font-size:11px;fill:currentColor;letter-spacing:.02em}
  .lg{font-size:15px}.xl{font-size:20px;font-weight:600}.mid{text-anchor:middle}.end{text-anchor:end}
</style>
<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" stroke-width=".8"/></pattern>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9" fill="none" stroke="currentColor" stroke-width="1.4"/></marker></defs>`;
const svg = (w, h, body, label, x = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} 0 ${w} ${h}" role="img" aria-label="${label}">${STYLE}${body}</svg>\n`;
const P = (d, c = 's') => `<path class="${c}" pathLength="1" d="${d}"/>`;
const L = (x1, y1, x2, y2, c = 's t') => `<path class="${c}" pathLength="1" d="M${f(x1)},${f(y1)}L${f(x2)},${f(y2)}"/>`;
const T = (x, y, s, c = '') => `<text x="${f(x)}" y="${f(y)}" class="${c}">${s}</text>`;
// dimension line with extension lines; label centred
function dim(x1, y1, x2, y2, label, off = 0, side = 1) {
  const horiz = Math.abs(y1 - y2) < Math.abs(x1 - x2);
  if (horiz) { const y = Math.min(y1, y2) - off * side; return L(x1, y1, x1, y - 6 * side) + L(x2, y2, x2, y - 6 * side) + `<path class="s t" pathLength="1" marker-start="url(#ar)" marker-end="url(#ar)" d="M${f(x1)},${f(y)}L${f(x2)},${f(y)}"/>` + `<rect x="${f((x1 + x2) / 2 - label.length * 4 - 6)}" y="${f(y - 9)}" width="${label.length * 8 + 12}" height="16" class="face"/>` + T((x1 + x2) / 2, y + 4, label, 'mid'); }
  const x = Math.max(x1, x2) + off * side;
  return L(x1, y1, x + 6 * side, y1) + L(x2, y2, x + 6 * side, y2) + `<path class="s t" pathLength="1" marker-start="url(#ar)" marker-end="url(#ar)" d="M${f(x)},${f(y1)}L${f(x)},${f(y2)}"/>` + T(x + 10 * side, (y1 + y2) / 2 + 4, label, side < 0 ? 'end' : '');
}
const balloon = (x, y, n) => `<circle class="s face" cx="${f(x)}" cy="${f(y)}" r="13"/>` + T(x, y + 4, n, 'mid');
const leader = (x1, y1, x2, y2, text, anchor = '') => `<circle class="solid" cx="${f(x1)}" cy="${f(y1)}" r="2.4"/>` + L(x1, y1, x2, y2) + L(x2, y2, x2 + (anchor === 'end' ? -18 : 18), y2) + T(x2 + (anchor === 'end' ? -24 : 24), y2 + 4, text, anchor);

// ---------- the 87-key WKL layout (units, rows) ----------
const R = [
  [['Esc', 1], [null, .25], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], [null, .25], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], [null, .25], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], [null, .25], ['F13', 1], [null, .25], ['PrtSc', 1], ['ScrLk', 1], ['Pause', 1]],
  [['`', 1], ...'1234567890-='.split('').map((k) => [k, 1]), ['Bksp', 2], [null, .25], ['Ins', 1], ['Home', 1], ['PgUp', 1]],
  [['Tab', 1.5], ...'QWERTYUIOP[]'.split('').map((k) => [k, 1]), ['\\', 1.5], [null, .25], ['Del', 1], ['End', 1], ['PgDn', 1]],
  [['Caps', 1.75], ...'ASDFGHJKL;\''.split('').map((k) => [k, 1]), ['Enter', 2.25]],
  [['Shift', 2.25], ...'ZXCVBNM,./'.split('').map((k) => [k, 1]), ['Shift', 2.75], [null, 1.25], ['↑', 1]],
  [['Ctrl', 1.5], [null, 1], ['Alt', 1.5], ['', 7], ['Alt', 1.5], [null, 1], ['Ctrl', 1.5], [null, .25], ['←', 1], ['↓', 1], ['→', 1]],
];
const KEYS = []; R.forEach((row, r) => { let x = 0; const y = r === 0 ? 0 : r + .5; row.forEach(([k, w]) => { if (k !== null) KEYS.push({ k, x, y, w }); x += w; }); });
const U = 19.05; // mm per unit
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- 1. switch section (5:1, 20 units per mm) ----------
{
  const cx = 320; let b = '';
  b += L(cx, 20, cx, 600, 's c');
  // plate + pcb (sections, hatched)
  b += `<rect class="hatch" x="80" y="380" width="480" height="30"/>` + P('M80,380H220M420,380H560M80,410H220M420,410H560M220,380V410M420,380V410', 's');
  b += `<rect class="hatch" x="80" y="480" width="480" height="32"/>` + P('M80,480H560M80,512H560', 's');
  // housing top (sectioned walls) and bottom
  b += P(`M164,300H262V312H274M378,312H366V300H476V380H462V316H452M164,300V380H178V316H188`, 's k');
  b += `<path class="hatch" d="M164,300H262V312H178V380H164Z"/><path class="hatch" d="M476,300H378V312H462V380H476Z"/>`;
  b += P('M178,410H192V470H448V410H462M192,470V480M448,470V480M300,470V546H340V470', 's k');
  b += `<path class="hatch" d="M300,480H340V546H300Z"/>`;
  // hot-swap socket under pcb
  b += `<rect class="s t" x="232" y="512" width="176" height="34" rx="4"/>` + T(320, 534, 'HOT-SWAP', 'mid');
  // leaf (stays put, bends a little)
  b += `<g id="sw-leaf">${P('M420,470V428L404,404', 's k')}</g>`;
  // spring: compresses from the top (origin at its foot)
  let sp = 'M320,460'; for (let i = 0; i < 12; i++) sp += `L${i % 2 ? 282 : 358},${f(460 - (i + .5) * 11)}`; sp += 'L320,326';
  b += `<g id="sw-spring" style="transform-origin:320px 466px">${P(sp, 's')}<path class="s t" d="M296,466H344"/></g>`;
  // stem + keycap travel together
  let st = '';
  st += `<path class="face" d="M268,312H372V362H396L404,404H384V372H256V404H236L244,362H268Z"/>` + P('M268,312H372V362H396L404,404H384V372H256V404H236L244,362H268Z', 's k');
  st += `<rect class="hatch" x="296" y="160" width="48" height="152"/>` + P('M296,160V312M344,160V312', 's');
  st += P('M140,40Q320,62 500,40L540,220H100Z', 's k') + `<path class="face" d="M140,40Q320,62 500,40L540,220H100Z" opacity="0"/>`;
  st += P('M170,70Q320,90 470,70L502,220M138,220L170,70', 's t h') + P('M286,90H354V160M286,90V160', 's');
  b += `<g id="sw-stem">${st}</g>`;
  // dimensions
  b += `<g class="dims">${dim(540, 40, 540, 120, '4.0 TRAVEL', 70)}${dim(540, 40, 540, 80, '2.0 ACT.', 22)}</g>`;
  // parts
  b += `<g class="callouts">${leader(140, 60, 60, 110, 'KEYCAP · PBT 1.5', 'end')}${leader(298, 200, 60, 262, 'STEM · POM', 'end')}${leader(290, 420, 60, 330, 'SPRING · 45 gF', 'end')}${leader(412, 440, 600, 450, 'LEAF')}${leader(100, 395, 60, 395, 'PLATE · PC 1.5', 'end')}${leader(120, 496, 60, 470, 'PCB · 1.6', 'end')}</g>`;
  b += T(80, 640, 'FIG. 2 — KEY SWITCH, SECTION THROUGH STEM', 'lg') + T(80, 664, 'SCALE 5:1 · DIMENSIONS IN MM · LINEAR, 45 gF ACTUATION');
  writeFileSync(new URL('switch-section.svg', OUT), svg(940, 690, b, 'Section drawing of the Clave 87 key switch: keycap, stem, spring, leaf contact, plate and PCB, with 4.0 mm travel and 2.0 mm actuation marked', -190));
}

// ---------- isometric helpers ----------
const C = Math.cos(Math.PI / 6), S = Math.sin(Math.PI / 6);
const iso = (ox, oy, s) => (x, y, z) => [ox + (x - y) * C * s, oy + (x + y) * S * s - z * s];
function slab(p, x0, y0, w, d, z, t, extra = '') {
  const top = [p(x0, y0, z + t), p(x0 + w, y0, z + t), p(x0 + w, y0 + d, z + t), p(x0, y0 + d, z + t)];
  const fr = [p(x0, y0 + d, z + t), p(x0 + w, y0 + d, z + t), p(x0 + w, y0 + d, z), p(x0, y0 + d, z)];
  const rt = [p(x0 + w, y0, z + t), p(x0 + w, y0 + d, z + t), p(x0 + w, y0 + d, z), p(x0 + w, y0, z)];
  return [fr, rt, top].map((q) => `<polygon class="s face" points="${pts(q)}"/>`).join('') + extra;
}
const quad = (p, x, y, w, d, z, c = 's t') => `<polygon class="${c}" points="${pts([p(x, y, z), p(x + w, y, z), p(x + w, y + d, z), p(x, y + d, z)])}"/>`;

// ---------- 2. exploded view ----------
{
  const s = 1.15, W = 360, D = 140;
  const p0 = iso(200, 130, s);
  const ox = 10.5, oy = 10; // key field offset from case edge, mm
  const layers = [
    { id: 1, name: 'KEYCAPS · PBT, DYE-SUB · 85', z: 0, draw: (p) => KEYS.map((k) => slab(p, ox + k.x * U + .6, oy + k.y * U + .6, k.w * U - 1.2, U - 1.2, 0, 7)).join('') },
    { id: 2, name: 'SWITCHES · LINEAR 45 gF · 85', z: 0, draw: (p) => KEYS.map((k) => quad(p, ox + (k.x + k.w / 2) * U - 7, oy + (k.y + .5) * U - 7, 14, 14, 0)).join('') },
    { id: 3, name: 'TOP CASE · 6063 ALUMINIUM', z: 0, draw: (p) => slab(p, 0, 0, W, D, 0, 8) + quad(p, 7, 7, W - 14, D - 14, 8, 's') },
    { id: 4, name: 'GASKETS · PORON · 12', z: 0, draw: (p) => [20, 100, 180, 260, 320].flatMap((x) => [slab(p, x, 4, 22, 6, 0, 3), slab(p, x, D - 10, 22, 6, 0, 3)]).join('') },
    { id: 5, name: 'PLATE · POLYCARBONATE 1.5', z: 0, draw: (p) => slab(p, 6, 6, W - 12, D - 12, 0, 1.5) + KEYS.map((k) => quad(p, ox + (k.x + k.w / 2) * U - 7, oy + (k.y + .5) * U - 7, 14, 14, 1.5)).join('') },
    { id: 6, name: 'PCB · HOT-SWAP, 1.6', z: 0, draw: (p) => slab(p, 8, 8, W - 16, D - 16, 0, 1.6) + quad(p, 300, 14, 24, 14, 1.6, 's') + `<polyline class="s t" points="${pts([p(312, 28, 1.6), p(312, 60, 1.6), p(200, 60, 1.6), p(200, 110, 1.6)])}"/><polyline class="s t" points="${pts([p(324, 22, 1.6), p(340, 22, 1.6), p(340, 120, 1.6), p(60, 120, 1.6)])}"/>` },
    { id: 7, name: 'CASE FOAM · PORON 3.5', z: 0, draw: (p) => slab(p, 10, 10, W - 20, D - 20, 0, 3.5) },
    { id: 8, name: 'BOTTOM CASE · 6063, E-COAT', z: 0, draw: (p) => slab(p, 0, 0, W, D, 0, 14) + quad(p, 6, 6, W - 12, D - 12, 14, 's t h') },
    { id: 9, name: 'WEIGHT · BRASS, PVD · 640 g', z: 0, draw: (p) => { const tri = [p(120, 140, 0), p(240, 140, 0), p(180, 92, 0)]; const tri2 = [p(120, 140, -5), p(240, 140, -5), p(180, 92, -5)]; return `<polygon class="s face" points="${pts([tri[0], tri[1], tri2[1], tri2[0]])}"/><polygon class="s face acc" style="fill:currentColor;fill-opacity:.35;stroke:#111" points="${pts(tri)}"/>`; } },
  ];
  const gap = 96; let b = ''; const H0 = 0;
  layers.forEach((ly, i) => {
    const z0 = H0 - i * gap / s; // layer i sits lower on the sheet
    const p = (x, y, z) => p0(x, y, z + z0);
    const [lx, ly2] = p(W, 0, 0);
    b += `<g class="x-layer" id="x-${ly.id}" data-assembled="${f((i * gap) - [0, 4, 14, 22, 26, 30, 34, 44, 60][i] * s)}">${ly.draw(p)}`;
    b += L(lx + 6, ly2 - 4, 700, ly2 - 4, 's t h') + balloon(718, ly2 - 4, ly.id) + T(742, ly2, ly.name);
    b += `</g>`;
  });
  b += T(40, 1240, 'FIG. 4 — EXPLODED ASSEMBLY, NINE LAYERS', 'lg') + T(40, 1264, 'ISOMETRIC · NOT TO SCALE · GASKET-MOUNTED PLATE, NO SCREWS THROUGH THE PLATE');
  // keycaps first so they paint on top: reverse
  const groups = b.split('</g>').filter((g) => g.includes('x-layer'));
  const tail = b.slice(b.lastIndexOf('</g>') + 4);
  writeFileSync(new URL('exploded.svg', OUT), svg(1080, 1290, groups.reverse().map((g) => g + '</g>').join('') + tail, 'Exploded isometric drawing of the Clave 87 in nine layers, from keycaps down to the brass weight'));
}

// ---------- 3. general arrangement: plan + side elevation ----------
{
  const s = 3, x0 = 70, y0 = 90, W = 360, D = 140; let b = '';
  b += `<rect class="s k" x="${x0}" y="${y0}" width="${W * s}" height="${D * s}" rx="${4 * s}"/>`;
  b += `<rect class="s t" x="${x0 + 7 * s}" y="${y0 + 7 * s}" width="${(W - 14) * s}" height="${(D - 14) * s}" rx="${2 * s}"/>`;
  KEYS.forEach((k) => {
    const x = x0 + (10.5 + k.x * U + .6) * s, y = y0 + (10 + k.y * U + .6) * s, w = (k.w * U - 1.2) * s, h = (U - 1.2) * s;
    b += `<rect class="s t kc${k.k === 'F13' ? ' acc' : ''}"${k.k === 'F13' ? ' style="fill:currentColor;fill-opacity:.55;stroke:#111"' : ''} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="5" data-key="${esc(k.k)}"/><rect class="s t" x="${f(x + 9)}" y="${f(y + 7)}" width="${f(w - 18)}" height="${f(h - 18)}" rx="4" opacity=".5"/>`;
    if (k.k) b += T(x + 13, y + 22, esc(k.k), '');
  });
  b += L(x0 + W * s / 2, y0 - 30, x0 + W * s / 2, y0 + D * s + 30, 's c') + L(x0 - 30, y0 + D * s / 2, x0 + W * s + 30, y0 + D * s / 2, 's c');
  b += dim(x0, y0, x0 + W * s, y0, '360.0', 40) + dim(x0 + W * s, y0, x0 + W * s, y0 + D * s, '140.0', 40);
  b += T(x0 + 10, y0 + D * s + 46, 'A', 'xl') + L(x0 + 30, y0 + D * s + 40, x0 + 30, y0 + D * s + 20, 's k') + T(x0 + W * s / 2 + 8, y0 - 54, 'PLAN', 'lg');
  { const k = KEYS.find((q) => q.k === 'F13'); const cxk = x0 + (10.5 + (k.x + .5) * U) * s, cyk = y0 + (10 + .5 * U) * s; b += leader(cxk, cyk - 12, cxk + 40, y0 - 70, 'F13 · THE CLAVE KEY, PROGRAMMABLE'); }
  // side elevation (from the right), wedge 18.5 front → 34.5 rear
  const ex = x0 + 200, ey = y0 + D * s + 230, fh = 18.5 * s, rh = 34.5 * s, ew = D * s;
  b += `<polygon class="s k face" points="${pts([[ex, ey], [ex + ew, ey], [ex + ew, ey - fh], [ex, ey - rh]])}"/>`;
  b += L(ex, ey - rh + 8 * s, ex + ew, ey - fh + 8 * s, 's t') + L(ex + ew * .1, ey - rh * .78, ex + ew * .1, ey - rh * .78 - 10 * s, 's t');
  for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, x = ex + ew * t - 7 * s, yb = ey - (rh + (fh - rh) * t); b += `<rect class="s t" x="${f(x)}" y="${f(yb - 7 * s)}" width="${f(14 * s)}" height="${f(9 * s)}" rx="3" transform="rotate(${f(Math.atan((rh - fh) / ew) * 180 / Math.PI)} ${f(x)} ${f(yb)})"/>`; }
  b += L(ex - 60, ey, ex + ew + 60, ey, 's c') + dim(ex + ew, ey, ex + ew, ey - fh, '18.5', 30) + dim(ex, ey, ex, ey - rh, '34.5', 30, -1);
  b += `<path class="s t" d="M${ex + ew - 90},${ey} A90,90 0 0 0 ${f(ex + ew - 90 * Math.cos(.113))},${f(ey - 90 * Math.sin(.113))}"/>` + T(ex + ew - 150, ey - 8, '6.5°');
  b += T(ex, ey + 46, 'ELEVATION, FROM RIGHT', 'lg');
  b += T(x0, 1010, 'FIG. 1 — GENERAL ARRANGEMENT · 85 KEYS, F13 WKL · SCALE 1:2 AT A2', 'lg') + T(x0, 1034, 'MASS 1.92 kg ASSEMBLED · ALL DIMENSIONS IN MM');
  writeFileSync(new URL('ga.svg', OUT), svg(1260, 1060, b, 'General arrangement drawing of the Clave 87: plan view of the 85-key F13 layout, 360 by 140 mm, and side elevation with 18.5 mm front height and 6.5 degree typing angle'));
}

// ---------- 4. case section A–A ----------
{
  const s = 5, x0 = 80, gy = 330, D = 140; let b = '';
  const y = (mm) => gy - mm * s, x = (mm) => x0 + mm * s;
  const ang = (mm) => 18.5 + (34.5 - 18.5) * (1 - mm / D); // height at depth (0 = front)
  // bottom case wedge with 3 mm walls
  b += `<path class="hatch" d="M${x(0)},${y(0)}L${x(D)},${y(0)}L${x(D)},${y(ang(D) - 6)}L${x(D - 3)},${y(ang(D) - 6)}L${x(D - 3)},${y(3)}L${x(3)},${y(3)}L${x(3)},${y(ang(0) - 6)}L${x(0)},${y(ang(0) - 6)}Z"/>`;
  b += P(`M${x(0)},${y(0)}L${x(D)},${y(0)}L${x(D)},${y(ang(D) - 6)}L${x(D - 3)},${y(ang(D) - 6)}L${x(D - 3)},${y(3)}L${x(3)},${y(3)}L${x(3)},${y(ang(0) - 6)}L${x(0)},${y(ang(0) - 6)}Z`, 's k');
  // top case frame
  b += `<path class="hatch" d="M${x(0)},${y(ang(0) - 5.6)}L${x(0)},${y(ang(0))}L${x(8)},${y(ang(8))}L${x(8)},${y(ang(8) - 3)}L${x(3)},${y(ang(3) - 3)}L${x(3)},${y(ang(0) - 5.6)}Z M${x(D)},${y(ang(D) - 5.6)}L${x(D)},${y(ang(D))}L${x(D - 8)},${y(ang(D - 8))}L${x(D - 8)},${y(ang(D - 8) - 3)}L${x(D - 3)},${y(ang(D - 3) - 3)}L${x(D - 3)},${y(ang(D) - 5.6)}Z"/>`;
  b += P(`M${x(0)},${y(ang(0) - 5.6)}L${x(0)},${y(ang(0))}L${x(8)},${y(ang(8))}L${x(8)},${y(ang(8) - 3)}L${x(3)},${y(ang(3) - 3)} M${x(D)},${y(ang(D) - 5.6)}L${x(D)},${y(ang(D))}L${x(D - 8)},${y(ang(D - 8))}L${x(D - 8)},${y(ang(D - 8) - 3)}L${x(D - 3)},${y(ang(D - 3) - 3)}`, 's k');
  // plate (between gaskets), pcb, foam — follow the slope
  const band = (a, bb, off, th, c) => `<polygon class="${c}" points="${pts([[x(a), y(ang(a) - off)], [x(bb), y(ang(bb) - off)], [x(bb), y(ang(bb) - off - th)], [x(a), y(ang(a) - off - th)]])}"/>`;
  b += band(6, D - 6, 7.5, 1.5, 's k face') + band(8, D - 8, 13, 1.6, 's face') + band(10, D - 10, 17, 3.5, 's t hatch');
  [6, D - 9].forEach((g) => { b += `<rect class="s face" x="${x(g)}" y="${y(ang(g) - 4.5)}" width="${3 * s}" height="${3 * s}" rx="5"/><rect class="s face" x="${x(g)}" y="${y(ang(g) - 10.5)}" width="${3 * s}" height="${3 * s}" rx="5"/>`; });
  // brass weight in the floor recess + feet
  b += `<rect class="s k face acc" style="fill:currentColor;fill-opacity:.3;stroke:#111" x="${x(52)}" y="${y(3)}" width="${48 * s}" height="${5 * s}"/>`;
  b += `<rect class="s solid" x="${x(12)}" y="${y(0)}" width="${14 * s}" height="${1.6 * s}" rx="3"/><rect class="s solid" x="${x(D - 26)}" y="${y(0)}" width="${14 * s}" height="${1.6 * s}" rx="3"/>`;
  b += `<g class="callouts">${leader(x(7.5), y(ang(7.5) - 6), x(-4), y(40), 'GASKET · TOP', 'end')}${leader(x(30), y(ang(30) - 8.2), x(40), y(52), 'PLATE · PC 1.5')}${leader(x(60), y(ang(60) - 13.8), x(76), y(56), 'PCB')}${leader(x(90), y(ang(90) - 18.5), x(104), y(48), 'FOAM · 3.5')}${leader(x(76), y(1.5), x(92), y(-14), 'BRASS WEIGHT · 640 g')}${leader(x(D - 1.5), y(20), x(D + 10), y(14), 'WALL · 3.0')}</g>`;
  b += dim(x(0), y(0), x(D), y(0), '140.0', -60) ;
  b += T(x0, 470, 'FIG. 5 — SECTION A–A THROUGH CASE', 'lg') + T(x0, 494, 'SCALE 1:1 AT A2 · PLATE FLOATS ON 12 PORON GASKETS · 0.3 mm FLEX AT 400 gF');
  writeFileSync(new URL('case-section.svg', OUT), svg(1060, 510, b, 'Section through the Clave 87 case: top and bottom case walls, gasket-mounted plate, PCB, foam and the brass weight in the floor', -110));
}
console.log('drawings written');
