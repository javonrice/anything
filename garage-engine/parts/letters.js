// Plain block lettering, cut from straight strokes. Used for raised tire letters and engine badges.
import { mesh, ST } from '../core/geom.js';
const F = { A: '00 04 26 44 40|02 42', B: '00 06 36 45 44 33 42 41 30 00|03 33', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 40 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '46 41 30 10 01', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 43 32 02', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40', Y: '06 23 46|23 20', Z: '06 46 00 40', 0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 42 41 30 10 01|33 13', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43', '/': '00 46', '-': '03 43', '.': '20 21', '&': '40 14 15 26 35 34 01 10 20 42', ' ': '' };
export const spell = s => String(s).toUpperCase().replace(/[^A-Z0-9/.& -]/g, '');
// Strokes of a word as [x, y] lines, centered, letters 1 tall.
export function strokes(text, gap = .30) {
  const o = []; let x = 0; for (const ch of spell(text)) { const g = F[ch] ?? ''; for (const l of g.split('|')) { const p = l.trim().split(/\s+/).filter(Boolean).map(q => [x + q[0] / 6, q[1] / 6]); if (p.length > 1) o.push(p); } x += (ch === 'I' || ch === '.' || ch === '1' ? .5 : ch === ' ' ? .45 : 4 / 6) + gap; if (ch === 'I' || ch === '1' || ch === '.') for (const l of o.slice(-g.split('|').length)) for (const q of l) q[0] -= .10; }
  const w = Math.max(.01, x - gap); // soften the wide corners, so round letters look round
  const soft = l => l.flatMap((p, i) => { const loop = Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 1e-6; if (!loop && (!i || i === l.length - 1)) return [p]; const a = l[i ? i - 1 : l.length - 2], b = l[i < l.length - 1 ? i + 1 : 1], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); if ((u[0] * v[0] + u[1] * v[1]) / (lu * lv) < .35) return [p]; const c = Math.min(lu, lv) * .32, q = s => { const m = 1 - s, A = [p[0] - u[0] / lu * c, p[1] - u[1] / lu * c], B = [p[0] + v[0] / lv * c, p[1] + v[1] / lv * c]; return [0, 1].map(k => m * m * A[k] + 2 * m * s * p[k] + s * s * B[k]); }; return !i ? [q(.5), q(1)] : i === l.length - 1 ? [q(0), q(.5)] : [q(0), q(.5), q(1)]; });
  return { w, lines: o.map(l => soft(l).map(([a, b]) => [a - w / 2, b])) };
}
// Lay strokes on any surface: at(x, y) gives [point, normal].
export function lay(lines, t, at, step = .12) {
  const m = mesh(); for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
    const [a, b] = [l[i], l[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], e0 = i ? t * .42 : t * .5, e1 = i < l.length - 2 ? t * .42 : t * .5, n = Math.max(1, Math.ceil(L / step)), base = m.v.length / ST;
    for (let k = 0; k <= n; k++) { const s = -e0 + (L + e0 + e1) * k / n; for (const q of [t / 2, -t / 2]) { const [p, N] = at(a[0] + u[0] * s - u[1] * q, a[1] + u[1] * s + u[0] * q); m.v.push(...p, ...N, 0, 0, 0, 0); } }
    for (let k = 0; k < n; k++) { const j = base + k * 2; m.i.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); }
  } return m;
}
