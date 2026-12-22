// The download: a picture from every angle, one sheet with all of them, and the file that brings the car back.
import { zip, unzipText } from './zip.js';
export const KIND = 'garage-build';
// name, [camera x, y, z, looking at x, y, z, lens], how the car is posed. `if` leaves out what a car doesn't have.
export const ANGLES = [
  ['Front left', [-5.0, 1.35, 4.2, 0, .58, 0, 34]], ['Front', [-6.6, .95, 0, 0, .62, 0, 28]], ['Front right', [-5.0, 1.35, -4.2, 0, .58, 0, 34]], ['Right side', [0, 1.0, -6.0, 0, .66, 0, 38]],
  ['Rear right', [5.0, 1.45, -4.2, 0, .60, 0, 34]], ['Rear', [6.6, 1.05, 0, 0, .64, 0, 28]], ['Rear left', [5.0, 1.45, 4.2, 0, .60, 0, 34]], ['Left side', [0, 1.0, 6.0, 0, .66, 0, 38]],
  ['From above', [-3.9, 5.0, 3.9, 0, .45, 0, 34]], ['Roof', [2.9, 2.5, 4.4, .2, .85, 0, 34]], ['Low', [-5.2, .32, 3.0, 0, .55, 0, 36]], ['Lights on', [-5.6, 1.05, 1.9, 0, .56, 0, 34], { lights: true }],
  ['Front wheel', [-1.95, .78, 2.75, -1.40, .44, .80, 28]], ['Rear wheel', [1.95, .78, 2.75, 1.40, .44, .80, 28]], ['Doors open', [-3.9, 2.1, 4.9, 0, .62, 0, 36], { doors: 1 }],
  ['Engine', [-3.30, 1.95, 1.05, -1.42, .72, 0, 30], { hood: 1, if: 'bay' }], ['Engine from above', [-2.35, 2.55, .02, -1.42, .70, 0, 32], { hood: 1, if: 'bay' }],
  ['Dash', [.74, 1.42, .22, -.42, .74, .06, 44], { bare: true, if: 'inside' }], ['Front seats', [-.95, 2.05, 1.35, .45, .58, -.08, 36], { bare: true, if: 'inside' }], ['Back seat', [.02, 1.95, .95, 1.22, .60, -.08, 40], { bare: true, if: 'inside' }], ['Door panel', [.10, 1.36, .28, -.02, .70, -.85, 50], { bare: true, if: 'inside' }], ['Trunk', [4.2, 1.95, .95, 1.95, .60, 0, 32], { lid: 1, if: 'inside' }],
];
const blob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No picture came back')), 'image/jpeg', q)), pause = () => new Promise(r => setTimeout(r));
export const record = (name, setup, when = new Date()) => JSON.stringify({ kind: KIND, version: 1, car: setup.car, name, savedOn: when.toISOString().slice(0, 10), setup }, null, 1);
const safe = s => s.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'My build';
export async function album({ scene, car, name, setup, code, onStep }) {
  const list = ANGLES.filter(([, , p]) => !p?.if || car[p.if]), files = [], W = 1920, H = 1080, cols = 4, w = 640, h = 360, top = 110, foot = 44, sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  sheet.width = cols * w; sheet.height = top + Math.ceil(list.length / cols) * (h + foot); g.fillStyle = '#1b1a19'; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = '#fff'; g.font = '700 54px "Saira Condensed",sans-serif'; g.fillText(name, 28, 74);
  scene.shootStart();
  try {
    for (const [i, [title, at, pose = {}]] of list.entries()) { onStep(i, list.length, title); await pause(); const c = scene.shoot(at, pose, W, H), x = i % cols * w, y = top + (i / cols | 0) * (h + foot); g.drawImage(c, x, y, w, h); g.font = '600 25px "Saira Condensed",sans-serif'; g.fillText(title, x + 14, y + h + 31); files.push([`${String(i + 1).padStart(2, '0')} ${title}.jpg`, await blob(c, .92)]); }
  } finally { scene.shootEnd(); }
  onStep(list.length, list.length, 'Packing'); const base = safe(name);
  return { filename: base + '.zip', pictures: list.length, data: await zip([['00 All angles.jpg', await blob(sheet, .90)], ...files, [base + '.build.json', record(name, setup)], ['Build code.txt', code + '\n'], ['Read me.txt', `${name}\r\n\r\nThe pictures show the car from every angle.\r\nThe file ending in .build.json is the car itself. Keep it safe.\r\nTo bring the car back: open the garage, go to the Garage tab, choose "Open a build file" and pick that file, or this whole zip.\r\n`]]) };
}
// Reads a build out of a .json file or one of these zips. Gives { name, setup } or null.
export async function readBuild(file) {
  const buf = await file.arrayBuffer(), z = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)), text = z[0] === 80 && z[1] === 75 ? await unzipText(buf, n => /\.json$/i.test(n) && !/__MACOSX/.test(n)) : new TextDecoder().decode(buf);
  try { const o = JSON.parse(text); return o?.kind === KIND && o.setup && typeof o.setup === 'object' ? { name: String(o.name ?? ''), setup: { ...o.setup, car: o.car ?? o.setup.car } } : null; } catch { return null; }
}
