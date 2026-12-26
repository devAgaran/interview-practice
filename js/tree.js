// The trust tree. Trunk, three limbs and roots are a drawing (tree-wood.js). The leaves are grown here,
// one shoot for each question, from what the user has actually said aloud.
//
// The botany is the mango's: leaves crowd at the end of a twig, and a new shoot comes out copper red
// and turns green as it ages.
import { WOOD } from './tree-wood.js';
import { s } from './ui.js';
import { shoot } from './rules.js';

const random = seed => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const f = v => Math.round(v * 10) / 10;

/** One leaf from its stalk: long, narrow, widest near the middle, slightly wavy, bending under its own weight. */
function leaf(x, y, deg, len, seed, grow = 1) {
  const r = random(seed), N = 26, L = len * (.18 + .82 * grow), a = deg * Math.PI / 180;
  const side = Math.cos(a) >= 0 ? 1 : -1, away = Math.abs(Math.cos(a)), up = Math.max(0, -Math.sin(a));
  const bend = side * (.36 + .82 * away + .16 * up) * (.72 + .56 * r()) * (grow < 1 ? .5 + .5 * grow : 1);
  const fold = (r() - .5) * .5, W = L * (.102 + .016 * r()) * (.35 + .65 * grow), ph = r() * 6.3, wave = .025 + .025 * r(), stalk = .11;
  const p = []; let px = x, py = y;
  for (let i = 0; i <= N; i++) { p.push([px, py, a + bend * (i / N) ** 1.35]); const b = a + bend * ((i + .5) / N) ** 1.35; px += Math.cos(b) * L / N; py += Math.sin(b) * L / N; }
  const width = u => u <= 0 || u >= 1 ? 0 : W * u ** .9 * (1 - u) ** 1.02 / .2655 * (u > .78 ? 1 - .38 * ((u - .78) / .22) ** 1.05 : 1);
  const A = [], B = [], rib = [];
  p.forEach(([qx, qy, b], i) => {
    const u = (i / N - stalk) / (1 - stalk), nx = -Math.sin(b), ny = Math.cos(b); rib.push([qx, qy]); if (u < 0) return;
    const w = width(u), wa = 1 + wave * Math.sin(u * 17 + ph), wb = 1 + wave * Math.sin(u * 17 + ph + 2.1);
    A.push([qx + nx * w * (1 + fold) * wa, qy + ny * w * (1 + fold) * wa]); B.push([qx - nx * w * (1 - fold) * wb, qy - ny * w * (1 - fold) * wb]);
  });
  const line = (q, start) => { let d = start ? `M${f(q[0][0])} ${f(q[0][1])}` : ''; for (let i = 0; i < q.length - 1; i++) { const a0 = q[i - 1] || q[i], a1 = q[i], a2 = q[i + 1], a3 = q[i + 2] || a2; d += `C${f(a1[0] + (a2[0] - a0[0]) / 6)} ${f(a1[1] + (a2[1] - a0[1]) / 6)} ${f(a2[0] - (a3[0] - a1[0]) / 6)} ${f(a2[1] - (a3[1] - a1[1]) / 6)} ${f(a2[0])} ${f(a2[1])}`; } return d; };
  const thin = q => q.filter((_, i) => i % 2 === 0 || i === q.length - 1);
  const base = Math.round(stalk * N) + 1; let veins = '';
  for (let k = 1; k <= 7; k++) {
    const i = Math.min(N - 1, Math.round((stalk + (.1 + .105 * k) * (1 - stalk)) * N)), [qx, qy, b] = p[i];
    for (const t of [1, -1]) {
      const j = Math.min(N, i + 3), [ex, ey, eb] = p[j], w = width((j / N - stalk) / (1 - stalk)) * (1 + t * fold) * .8; if (w < 1.1) continue;
      veins += `M${f(qx)} ${f(qy)}Q${f(qx + (ex - qx) * .35 - Math.sin(b) * t * w * .62)} ${f(qy + (ey - qy) * .35 + Math.cos(b) * t * w * .62)} ${f(ex - Math.sin(eb) * t * w)} ${f(ey + Math.cos(eb) * t * w)}`;
    }
  }
  return { blade: line(thin(A), true) + line(thin(B).reverse(), false) + 'Z', rib: line(thin(rib), true), midrib: line(thin(rib.slice(base)), true), stalk: line(rib.slice(0, base + 1), true), veins };
}

/** The leaves of one shoot. Young ones stand in the middle, older ones arch out and hang. */
function whorl([x, y, dir], seed, len, n) {
  const r = random(seed), out = [], lean = (dir + 90) * .5, flip = r() < .5 ? -1 : 1, open = .9 + .2 * r(), turn = (r() - .5) * 22;
  const fan = n > 6 ? [-150, -103, -60, -17, 27, 76, 126] : [-138, -88, -38, 12, 66, 122];
  for (let i = 0; i < n; i++) { const k = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2); out.push({ x, y, deg: -90 + lean + turn + flip * fan[i] * open + (r() - .5) * 24, len: len * (.7 + .36 * k) * (.88 + .24 * r()), seed: seed * 31 + i * 7 + 1, rank: k + r() * .35 }); }
  return out.sort((a, b) => b.rank - a.rank);
}

function drawShoot(tip, seed, small, look, grow = 1) {
  const g = s('g', { class: `shoot ${look}` });
  for (const l of whorl(tip, seed, small ? 33 : 49, small ? 6 : 7)) {
    const p = leaf(l.x, l.y, grow < 1 ? -90 + (l.deg + 90) * (.25 + .75 * grow) : l.deg, l.len, l.seed, grow);
    if (look === 'bud') g.append(s('path', { d: p.blade, class: 'blade' }), s('path', { d: p.rib, class: 'rib' }));
    else g.append(s('path', { d: p.blade, class: 'gap' }), s('path', { d: p.stalk, class: 'stalk' }), s('path', { d: p.blade, class: 'blade' }), ...(small ? [] : [s('path', { d: p.veins, class: 'veins' })]), s('path', { d: p.midrib, class: 'rib' }));
  }
  g.append(s('circle', { cx: tip[0], cy: tip[1], r: small ? 1.3 : 1.8, class: 'tip' }));
  return g;
}

/** Which question sits on which twig. Order follows the bank, so a shoot never moves when others are added after it. */
function places(questions) {
  const out = [];
  for (const tag of ['All', 'Q1', 'Q3', 'Q2']) {
    const twigs = [...WOOD.tips[tag].map(tip => ({ tip })), ...(WOOD.extra[tag] || [])];
    questions.filter(q => q.tag === tag).forEach((q, i) => { if (twigs[i]) out.push({ q, i, tag, ...twigs[i], seed: { All: 9, Q1: 4, Q2: 6, Q3: 13 }[tag] * 3 + i * 11 }); });
  }
  return out.sort((a, b) => (a.tag === 'All') - (b.tag === 'All') || b.i - a.i);
}

/**
 * The whole picture.
 * @param {{questions: object[], sessions: object[], day: string, label: string, links?: boolean, hide?: string}} o  hide: a question whose shoot is about to grow
 */
export function tree({ questions, sessions, day, label, links = true, hide }) {
  const g = s('g', {}), twigs = s('g', { class: 'wood' });
  const spots = places(questions);
  for (const p of spots) {
    if (p.d) twigs.append(s('path', { d: p.d }));
    const look = p.q.id === hide ? 'bud' : shoot(sessions, p.q.id, day);
    const sh = drawShoot(p.tip, p.seed, p.tag === 'All', look);
    if (links) g.append(s('a', { href: `#ask-${p.q.id.replaceAll('.', '-')}`, tabindex: -1, 'aria-hidden': 'true' }, s('title', {}, p.q.text), s('circle', { cx: p.tip[0], cy: p.tip[1] + 4, r: p.tag === 'All' ? 22 : 30, class: 'touch' }), sh));
    else g.append(sh);
    p.g = sh;
  }
  const top = Math.min(75, ...spots.map(p => p.tip[1])) - 46;   // leave out empty sky above the highest shoot
  const svg = s('svg', { viewBox: `0 ${top} 412 ${424 - top}`, class: 'tree', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMax meet' },
    s('rect', { x: -3000, y: WOOD.ground, width: 6412, height: 400, class: 'ground' }),
    s('path', { d: WOOD.roots, class: 'roots' }), twigs, s('path', { d: WOOD.wood, class: 'wood' }), s('path', { d: WOOD.cuts, class: 'cuts' }), g);
  return { svg, spots };
}

/** Let one shoot come out. Called once, after the user has saved an answer to a new question. */
export function growShoot(t, qid) {
  const p = t.spots.find(x => x.q.id === qid); if (!p) return;
  const put = (look, k) => { const n = drawShoot(p.tip, p.seed, p.tag === 'All', look, k); p.g.replaceWith(n); p.g = n; };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { put('new', 1); return; }
  const t0 = performance.now(), T = 1500, ease = k => 1 - (1 - k) ** 3;
  const step = now => { const k = Math.min(1, (now - t0) / T); put('new', Math.max(.02, ease(k))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
