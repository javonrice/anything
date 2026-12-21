// Turns choices into packed meshes. Runs in a worker so the picture never freezes; also works on the main thread.
import { garage, partsFor } from '../core/assemble.js';
import { wheel } from '../parts/wheels.js';
import kaido from '../vehicles/kaido.js';
import bellamar from '../vehicles/bellamar.js';
import vandal from '../vehicles/vandal.js';
import extra from '../vehicles/extra.js';
export const vehicles = { kaido, bellamar, vandal, ...extra };
const g = garage(); let next = 1, sent = new Set();
const id = m => m.uid ??= next++;
const pack = (m, have, moved) => { const u = id(m); if (have.has(u)) return { uid: u }; const v = Float32Array.from(m.v), i = Uint32Array.from(m.i); moved.push(v.buffer, i.buffer); return { uid: u, v, i }; };
export function build(cfg) {
  const t = performance.now(), d = vehicles[cfg.car], r = g.build(d, cfg), moved = [], now = new Set();
  const comps = r.comps.map(c => { const m = pack(c.m, sent, moved); now.add(m.uid); return { id: c.id, part: c.part, mat: c.mat, m }; });
  const parts = Object.fromEntries(Object.entries(r.wheel.parts).filter(([, m]) => m.i.length).map(([k, m]) => { const p = pack(m, sent, moved); now.add(p.uid); return [k, p]; }));
  sent = now; return { out: { car: cfg.car, comps, rig: r.rig, wheel: { parts, radius: r.wheel.radius, half: r.wheel.half, all: r.wheel.all, chromeLip: r.wheel.chromeLip, chromeCap: r.wheel.chromeCap, darkLip: r.wheel.darkLip }, ms: performance.now() - t }, moved };
}
export function sample([car, style]) { const moved = [], w = wheel({ style, own: partsFor(vehicles[car], 'wheel')[style], rim: 18, width: 225, profile: 40, whitewall: 0 }), parts = {}; for (const [k, m] of Object.entries(w.parts)) if (m.i.length) parts[k] = pack(m, new Set(), moved); return { out: { style, parts, all: w.all }, moved }; }
