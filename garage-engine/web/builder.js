// Turns choices into packed meshes. Runs in a worker so the picture never freezes; also works on the main thread.
import { garage, partsFor } from '../core/assemble.js';
import { wheel } from '../parts/wheels.js';
import { cards } from '../vehicles/catalog.js';
export { cards };
export const vehicles = {}; // the cars fetched so far
export const need = async id => vehicles[id] ??= (await cards[id].load()).default;
const g = garage(); let next = 1, sent = new Set();
const id = m => m.uid ??= next++;
const pack = (m, have, moved, now) => { const u = id(m); if (have.has(u) || now?.has(u)) return { uid: u }; const v = Float32Array.from(m.v), i = Uint32Array.from(m.i); moved.push(v.buffer, i.buffer); return { uid: u, v, i }; };
export async function build(cfg) {
  await need(cfg.car);
  const t = performance.now(), d = vehicles[cfg.car], r = g.build(d, cfg), moved = [], now = new Set();
  const comps = r.comps.map(c => { const m = pack(c.m, sent, moved, now); now.add(m.uid); return { id: c.id, part: c.part, mat: c.mat, m }; });
  const wheels = Object.fromEntries(Object.entries(r.wheels).map(([k, w]) => [k, { parts: Object.fromEntries(Object.entries(w.parts).filter(([, m]) => m.i.length).map(([q, m]) => { const p = pack(m, sent, moved, now); now.add(p.uid); return [q, p]; })), radius: w.radius, half: w.half, all: w.all, chromeLip: w.chromeLip, chromeCap: w.chromeCap, darkLip: w.darkLip }]));
  sent = now; return { out: { car: cfg.car, comps, rig: r.rig, hole: r.hole, wheels, ms: performance.now() - t }, moved };
}
export async function sample([car, style]) { await need(car); const moved = [], w = wheel({ style, own: partsFor(vehicles[car], 'wheel')[style], rim: 18, width: 225, profile: 40, whitewall: 0 }), parts = {}; for (const [k, m] of Object.entries(w.parts)) if (m.i.length) parts[k] = pack(m, new Set(), moved); return { out: { style, parts, all: w.all }, moved }; }
