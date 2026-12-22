"""Neutral car -> FiveM add-on vehicle resource (CodeWalker XML + textures + meta files).
usage: python build.py <neutral dir> <vehicle id> <output dir>
Only this file knows the game's names. Another game gets its own folder next to this one.
Needs: szio, numpy, pillow, manifold3d."""
import base64, dataclasses as dc, enum, io, json, math, pathlib, struct, sys, time, typing, xml.dom.minidom as md
import numpy as np, manifold3d as mf
from PIL import Image
import szio.gta5 as g, szio.types as T
from szio.gta5.drawables import SkelBoneRotationLimit
V = T.Vector; B = g.SkelBoneFlags; C = g.CollisionFlags

# ---------- neutral name -> game name ----------
SIDE = {'l': 'dside', 'r': 'pside'}
BONE = {'body': 'bodyshell', 'interior': 'bodyshell', 'hood': 'bonnet', 'trunk': 'boot', 'windscreen_f': 'windscreen', 'windscreen_r': 'windscreen_r', 'bumper_f': 'bumper_f', 'bumper_r': 'bumper_r', 'steering': 'steering', 'engine': 'engine', 'exhaust': 'exhaust', 'fuel': 'petroltank'}
for e in 'fr':
    for s in 'lr':
        BONE |= {f'door_{e}{s}': f'door_{SIDE[s]}_{e}', f'seat_{e}{s}': f'seat_{SIDE[s]}_{e}', f'window_{e}{s}': f'window_{s}{e}', f'wheel_{e}{s}': f'wheel_{s}{e}', f'lamp_{e}{s}': f"{'headlight' if e == 'f' else 'taillight'}_{s}"}
LIGHT = {'headlight_l': 1, 'headlight_r': 2, 'taillight_l': 3, 'taillight_r': 4}  # 1-4 confirmed by modders' lists
LAYER = {'primary': (2, 1, 1, 0), 'secondary': (2, 2, 2, 0), 'interior': (2, 6, 6, 0), 'dash': (2, 7, 7, 0)}  # to confirm in game

# neutral material -> (shader, paint layer or colour, diffuse, spec, bump)
_ = lambda sh, col=(1, 1, 1), dif='white', spec='spec_soft', bump='flat_n': (sh, col, dif, spec, bump)
CABIN = ('hide', 'insert', 'pipe', 'pad', 'wood', 'belt', 'rug', 'lining', 'ink', 'ledink')  # colors the owner picks inside
ENGINE = ('engine', 'covers', 'lid', 'header', 'wires', 'bay')  # colors the owner picks under the hood
MAT = {'paint': _('vehicle_paint1', 'primary', spec='spec_paint'), 'paint2': _('vehicle_paint1', 'secondary', spec='spec_paint'), 'chrome': _('vehicle_mesh', dif='chrome', spec='spec_chrome'), 'chromeDim': _('vehicle_mesh', dif='steel', spec='spec_chrome'), 'mirror': _('vehicle_mesh', dif='chrome', spec='spec_chrome'),
  'black': _('vehicle_mesh', dif='black', spec='spec_none'), 'blackGloss': _('vehicle_mesh', dif='black', spec='spec_paint'), 'plastic': _('vehicle_mesh', dif='plastic'), 'rubber': _('vehicle_mesh', dif='black'), 'carbon': _('vehicle_mesh', dif='weave', spec='spec_paint'), 'meshGrille': _('vehicle_mesh', dif='plastic'), 'vinyl': _('vehicle_mesh', dif='vinyl', bump='grain_n'),
  'seat': _('vehicle_interior2', 'interior', dif='cloth'), 'seatTrim': _('vehicle_interior2', 'interior', dif='cloth_d'), 'trim': _('vehicle_interior2', 'dash', dif='cloth_d'), 'headliner': _('vehicle_interior2', dif='cloth'), 'carpet': _('vehicle_interior2', dif='plastic', spec='spec_none'),
  'glass': _('vehicle_vehglass', dif='glass', spec='spec_glass'), 'glassRoof': _('vehicle_vehglass', dif='glass_d', spec='spec_glass'), 'lensClear': _('vehicle_vehglass', dif='lens', spec='spec_glass'), 'lensSmoke': _('vehicle_vehglass', dif='glass_d', spec='spec_glass'), 'lampBowl': _('vehicle_mesh', dif='steel', spec='spec_chrome'), 'lampRed': _('vehicle_mesh', dif='red'),
  'red': _('vehicle_lightsemissive', dif='red', spec='spec_glass'), 'redGlow': _('vehicle_lightsemissive', dif='red', spec='spec_glass'), 'amber': _('vehicle_lightsemissive', dif='amber', spec='spec_glass'), 'amberGlow': _('vehicle_lightsemissive', dif='amber', spec='spec_glass'), 'glow': _('vehicle_lightsemissive', dif='bulb', spec='spec_glass'), 'halo': _('vehicle_lightsemissive', dif='halo', spec='spec_glass'), 'lensYellow': _('vehicle_vehglass', dif='lens_y', spec='spec_glass'), 'plate': _('vehicle_mesh', dif='plate'),
  'pocket': _('vehicle_mesh', dif='black', spec='spec_paint'), 'badge': _('vehicle_mesh', dif='chrome', spec='spec_chrome'), 'badgeBack': _('vehicle_mesh', dif='black', spec='spec_paint'), 'enamel': _('vehicle_mesh', (.06, .12, .29), spec='spec_paint'), 'enamelRed': _('vehicle_mesh', (.42, .02, .04), spec='spec_paint'),
  'tire': _('vehicle_tire', dif='tire', spec='spec_none', bump='tire_n'), 'tread': _('vehicle_tire', dif='tread', spec='spec_none', bump='tread_n'), 'tireInk': _('vehicle_mesh', dif='black', spec='spec_soft'), 'whitewall': _('vehicle_mesh', dif='white', spec='spec_none'), 'goldwall': _('vehicle_mesh', dif='stripe', spec='spec_soft')} | {k: _('vehicle_mesh', dif='rim', spec='spec_chrome') for k in ('rim', 'lip', 'hub', 'cap')} | {k: _('vehicle_mesh', dif='e_' + k, spec='spec_chrome' if k in ('covers', 'lid', 'header') else 'spec_paint') for k in ENGINE} | {k: _('vehicle_mesh', c, spec=sp) for k, (c, sp) in {'iron': ((.16, .12, .09), 'spec_soft'), 'steelPipe': ((.42, .38, .33), 'spec_chrome'), 'brass': ((.45, .32, .10), 'spec_chrome'), 'filter': ((.70, .62, .42), 'spec_none'), 'tank': ((.68, .62, .44), 'spec_soft'), 'redPart': ((.46, .01, .01), 'spec_paint'), 'bluePart': ((.02, .05, .50), 'spec_paint'), 'whitePart': ((.85, .85, .80), 'spec_none'), 'label': ((.70, .70, .65), 'spec_none'), 'letters': ((.84, .82, .77), 'spec_none')}.items()} | {k: _('vehicle_interior2', dif='i_' + k, spec=sp, bump=b) for k, sp, b in (('hide', 'spec_soft', 'grain_n'), ('insert', 'spec_none', 'flat_n'), ('pipe', 'spec_soft', 'flat_n'), ('pad', 'spec_none', 'grain_n'), ('wood', 'spec_paint', 'flat_n'), ('belt', 'spec_none', 'flat_n'), ('rug', 'spec_none', 'flat_n'), ('lining', 'spec_none', 'flat_n'))} | {'dialInk': _('vehicle_mesh', dif='i_ink'), 'led': _('vehicle_mesh', dif='i_ledink')} | {k: _('vehicle_mesh', c, spec=sp) for k, (c, sp) in {'rimWood': ((.26, .09, .02), 'spec_paint'), 'suede': ((.010, .010, .011), 'spec_none'), 'dialFace': ((.006, .007, .008), 'spec_none'), 'dialArc': ((.60, .20, .06), 'spec_none'), 'needle': ((.75, .06, .01), 'spec_none'), 'ledDim': ((.02, .03, .04), 'spec_none'), 'screen': ((.004, .015, .06), 'spec_paint'), 'screenInk': ((.75, .85, .95), 'spec_none'), 'glowIn': ((.5, .6, .9), 'spec_none'), 'lampLens': ((.80, .74, .60), 'spec_soft'), 'speckle': ((.05, .05, .055), 'spec_none'), 'matting': ((.16, .16, .155), 'spec_none'), 'yellowPart': ((.78, .42, .01), 'spec_paint')}.items()} | {'cast': _('vehicle_mesh', dif='steel', spec='spec_soft'), 'blower': _('vehicle_mesh', dif='chrome', spec='spec_chrome'), 'blowerDull': _('vehicle_mesh', dif='steel', spec='spec_chrome'), 'pan': _('vehicle_mesh', dif='black', spec='spec_paint'), 'lettersIn': _('vehicle_mesh', dif='black', spec='spec_none')} | {'lugs': _('vehicle_mesh', dif='steel', spec='spec_chrome'), 'disc': _('vehicle_mesh', dif='steel', spec='spec_chrome'), 'caliper': _('vehicle_mesh', dif='caliper')}

def fill(cls, **kw):
    """Make a library record, giving every field not named here a neutral value."""
    hints, out = typing.get_type_hints(cls), {}
    for f in dc.fields(cls):
        if f.name in kw: out[f.name] = kw[f.name]; continue
        if f.default is not dc.MISSING or f.default_factory is not dc.MISSING: continue
        h, s = hints[f.name], str(hints[f.name])
        out[f.name] = 1.0 if h is float else 0 if h is int else False if h is bool else '' if h is str else None if 'None' in s else [] if 'list' in s else V((0, 0, 0, 0)) if 'Vector' in s else T.Matrix() if 'Matrix' in s else (h(0) if issubclass(h, enum.Flag) else list(h)[0])
    return cls(**out)

def bone_tag(name):
    h = 0
    for ch in name.upper():
        h = (h << 4) + ord(ch); x = h & 0xF0000000
        if x: h ^= x >> 24
        h &= ~x
    return h % 0xFE8F + 0x170

# ---------- textures ----------
def dds(im, alpha):
    """Compressed DDS with a full mip chain."""
    im = im.convert('RGBA'); fmt = 'DXT5' if alpha else 'DXT1'; lv, w, h = [], *im.size
    while True:
        b = io.BytesIO(); im.resize((w, h), Image.LANCZOS).save(b, 'DDS', pixel_format=fmt); lv.append(b.getvalue()[128:])
        if w <= 4 and h <= 4: break
        w, h = max(4, w // 2), max(4, h // 2)
    W, H = im.size; head = struct.pack('<4s7I44x', b'DDS ', 124, 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, H, W, len(lv[0]), 0, len(lv)) + struct.pack('<2I4s5I', 32, 4, fmt.encode(), 0, 0, 0, 0, 0) + struct.pack('<5I', 0x1000 | 0x8 | 0x400000, 0, 0, 0, 0)
    return head + b''.join(lv)

def textures(car):
    r = np.random.default_rng(7); cfg = car['config']; flat = lambda c, n=16: Image.new('RGBA', (n, n), tuple(c) + ((255,) if len(c) == 3 else ()))
    def noise(c, k, n=128): return Image.fromarray(np.clip(np.array(c)[None, None] + r.normal(0, k, (n, n, 1)), 0, 255).astype(np.uint8))
    rgb = {k: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for k, h in car['colors'].items() if isinstance(h, str)}
    y, x = np.mgrid[0:256, 0:256]; hgt = np.sin(x * .37 + 2 * np.sin(y * .24)) * np.cos(y * .41 + 2 * np.sin(x * .17)) + r.normal(0, .15, (256, 256)); gx, gy = np.roll(hgt, -1, 1) - hgt, np.roll(hgt, -1, 0) - hgt; n = np.dstack([-gx * .8, -gy * .8, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True); grain = Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8))
    q = (np.arange(64)[:, None] // 8 + np.arange(64)[None] // 8) % 4 < 2; weave = Image.fromarray(np.where(q[..., None], 46, 16).astype(np.uint8).repeat(3, 2))
    from PIL import ImageDraw, ImageFont
    pl = Image.new('RGB', (256, 128), (239, 233, 218)); dr = ImageDraw.Draw(pl); dr.rectangle((0, 0, 256, 24), fill=(31, 74, 134)); dr.text((128, 74), cfg['plate'], fill=(35, 31, 28), anchor='mm', font=ImageFont.load_default(54));
    t = {'white': (flat((255,) * 3), 0), 'black': (flat((14, 14, 15)), 0), 'plastic': (noise((30, 31, 33), 3), 0), 'chrome': (flat((225, 227, 230)), 0), 'steel': (flat((140, 143, 147)), 0), 'red': (flat((170, 10, 12)), 0), 'amber': (flat((230, 120, 20)), 0), 'bulb': (flat((255, 248, 230)), 0), 'cloth': (noise(rgb['seat'], 6), 0), 'cloth_d': (noise(rgb['seatTrim'], 5), 0), 'vinyl': (noise(rgb['vinyl'], 5), 0), 'weave': (weave, 0), 'stripe': (flat(rgb['stripe']), 0),
         'glass': (flat((20, 28, 25, int(40 + cfg['tint'] * 1.9))), 1), 'glass_d': (flat((8, 9, 10, 215)), 1), 'lens': (flat((255, 255, 255, 40)), 1), 'lens_y': (flat((255, 184, 0, 140)), 1), 'halo': (flat(rgb['halo']), 0), 'plate': (pl, 0), 'flat_n': (flat((128, 128, 255)), 0), 'grain_n': (grain, 0), 'rim': (flat(rgb['rim']), 0), 'caliper': (flat(rgb['caliper']), 0), 'dirt': (noise((120, 100, 78), 14), 0)}
    for k, (size, deep, dark, full, base) in {'tire': ((85, 130), 2.2, .35, 1.9, (38, 38, 41)), 'tread': ((95, 220), 2.6, .08, 1., (52, 53, 57))}.items():  # the same relief the garage draws
        h = np.frombuffer(base64.b64decode(car['rubber'][k]), np.uint8).reshape(512, 512)[::-1] / 255.; gx, gy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * deep * 512 / (2 * size[0]), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * deep * 512 / (2 * size[1]); gy[0] = gy[-1] = 0; n = np.dstack([gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
        t[k] = (Image.fromarray(np.clip(np.array(base)[None, None] * (dark + (1 - dark) * np.minimum(1, h * full))[..., None] + r.normal(0, 1.5, (512, 512, 1)), 0, 255).astype(np.uint8)), 0); t[k + '_n'] = (Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)), 0)
    t |= {'i_' + k: (noise(rgb[k], 5) if k not in ('ink', 'ledink', 'pipe') else flat(rgb[k]), 0) for k in CABIN if k in rgb}
    t |= {'e_' + k: (flat(rgb[k]), 0) for k in ENGINE if k in rgb}
    for k, c in {'spec_none': (8, 20, 0), 'spec_soft': (60, 90, 0), 'spec_paint': (190, 220, 0), 'spec_chrome': (255, 245, 0), 'spec_glass': (220, 250, 0)}.items(): t[k] = (flat(c), 0)
    return {f"{car['id']}_{k}": (im.size, dds(im, a)) for k, (im, a) in t.items()}

# ---------- meshes ----------
class Car:
    def __init__(s, folder, vid):
        s.d = json.loads((folder / f'{vid}.json').read_text()); s.b = (folder / f'{vid}.bin').read_bytes(); assert s.d['format'] == 'garage-neutral/1'
        s.lift = np.array([0, 0, -.55], np.float32)  # the game keeps a car's origin near its middle, not on the road
    def arr(s, r, t): return np.frombuffer(s.b, t, r[1], r[0])
    def lod(s, L): return s.arr(L['pos'], np.float32).reshape(-1, 3) + s.lift, s.arr(L['nor'], np.float32).reshape(-1, 3), s.arr(L['uv'], np.float32).reshape(-1, 2), s.arr(L['ix'], np.uint32).reshape(-1, 3)

def shader(car, mat, L):
    name, col, dif, spec, bump = MAT[mat]; sd = g.ShaderManager.find_shader(name + '.sps'); tx = {'DiffuseSampler': dif, 'SpecSampler': spec, 'DirtSampler': 'dirt', 'BumpSampler': bump}; ps = []
    for p in sd.parameters:
        if p.is_texture: ps.append(g.ShaderParameter(p.name, f"{car.d['id']}_{tx[p.name]}" if p.name in tx else None))
        elif p.name == 'matDiffuseColor': ps.append(g.ShaderParameter(p.name, V(LAYER[col] if isinstance(col, str) else (*col, 1))))
        elif p.is_vector and p.default is not None: ps.append(g.ShaderParameter(p.name, p.default))
    alpha = name in ('vehicle_vehglass',); return g.ShaderInst(name, name + '.sps', g.RenderBucket.ALPHA if alpha else g.RenderBucket.OPAQUE, ps), max(sd.layouts, key=len), sd

def along(p, uv, tri):
    """Which way a picture runs across each point: its sideways and its upward direction."""
    a, b, c = tri.T; e, f = p[b] - p[a], p[c] - p[a]; (u1, v1), (u2, v2) = (uv[b] - uv[a]).T, (uv[c] - uv[a]).T; d = u1 * v2 - u2 * v1; k = np.where(np.abs(d) > 1e-12, np.sign(d), 0)[:, None]; tu, tv = (e * v2[:, None] - f * v1[:, None]) * k, (f * u1[:, None] - e * u2[:, None]) * k
    U, W = np.zeros((len(p), 3)), np.zeros((len(p), 3))
    for q in (a, b, c): np.add.at(U, q, tu); np.add.at(W, q, tv)
    return U, W

def geometry(car, chunks, want, si, bones, skin, origin=0):
    """chunks: [(bone index, light id, soft 0-1, pos, nor, uv, tri)] -> geometries of at most 65,535 points"""
    out, cur, n = [], [], 0
    def flush():
        nonlocal cur, n
        if not cur: return
        used = sorted({c[0] for c in cur}); at = {b: i for i, b in enumerate(used)}; vb = np.zeros(n, np.dtype([g.STANDARD_VERTEX_ATTR_DTYPES[a] for a in ('Position', 'BlendWeights', 'BlendIndices', 'Normal', 'Colour0', 'TexCoord0', 'TexCoord1', 'TexCoord2', 'Tangent') if a in want and (skin or not a.startswith('Blend'))])); ib, o = [], 0
        for b, light, soft, p, nr, uv, tri in cur:
            s = slice(o, o + len(p)); vb['Position'][s] = p - origin; vb['Normal'][s] = nr; vb['TexCoord0'][s] = uv * [1, -1] + [0, 1]
            if skin: vb['BlendWeights'][s, 0] = 255; vb['BlendIndices'][s, 0] = at[b]
            shade = np.clip(150 + nr[:, 2] * 70 + (p[:, 2] + .5) * 70, 60, 255); vb['Colour0'][s] = np.column_stack([shade, np.full(len(p), soft * 255), np.zeros(len(p)), np.full(len(p), light)]).astype(np.uint32)
            if 'TexCoord1' in vb.dtype.names: vb['TexCoord1'][s] = p[:, 1:] * .4
            if 'TexCoord2' in vb.dtype.names: vb['TexCoord2'][s] = p[:, 1:]
            if 'Tangent' in vb.dtype.names:
                a = np.where(np.abs(nr[:, 1:2]) < .9, [[0., 1., 0.]], [[1., 0., 0.]]); t = a - nr * (a * nr).sum(1, keepdims=True); tu, tv = along(p, uv, tri); q = tu - nr * (tu * nr).sum(1, keepdims=True); ok = np.linalg.norm(q, axis=1) > 1e-7; t = np.where(ok[:, None], q, t); t = t / np.maximum(1e-9, np.linalg.norm(t, axis=1, keepdims=True)); vb['Tangent'][s, :3] = t; vb['Tangent'][s, 3] = np.where(ok & ((np.cross(nr, t) * tv).sum(1) < 0), -1, 1)
            ib.append(tri + o); o += len(p)
        out.append(g.Geometry(g.VertexDataType.DEFAULT, vb, np.concatenate(ib).ravel().astype(np.uint32), np.array(used, np.uint32), si)); cur, n = [], 0
    for c in chunks:
        b, light, soft, p, nr, uv, tri = c
        while len(tri):  # split anything too big on its own
            if len(p) <= 60000: part, tri2 = tri, tri[:0]
            else: cut = 20000; part, tri2 = tri[:cut], tri[cut:]
            u, inv = np.unique(part, return_inverse=True)
            if n + len(u) > 60000: flush()
            cur.append((b, light, soft, p[u], nr[u], uv[u], inv.reshape(-1, 3).astype(np.uint32))); n += len(u); tri = tri2
    flush(); return out

def hull(pts, cap=60):
    """A closed convex shape with few corners, for collision."""
    k = np.arange(cap) + .5; ph, th = np.arccos(1 - 2 * k / cap), np.pi * (1 + 5 ** .5) * k; dirs = np.column_stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]); sel = np.unique((pts @ dirs.T).argmax(0)); q = pts[sel].astype(np.float64); sz = np.ptp(q, 0)
    if sz.min() < .03: a = int(sz.argmin()); e = np.zeros(3); e[a] = .02; q = np.vstack([q - e, q + e])
    m = mf.Manifold.hull_points(q); M = m.to_mesh(); return np.asarray(M.vert_properties)[:, :3], np.asarray(M.tri_verts), m.volume()

MATERIAL = {'metal': 116, 'glass': 121, 'plastic': 117, 'rubber': 125}  # collision material numbers, to confirm in game
def bound(pts, kind, wheel=None):
    mat = fill(g.CollisionMaterial, material_index=MATERIAL[kind])
    if wheel:
        r, w = wheel; b = g.create_bound(g.BoundType.DISC); c = pts; b.extent = (V((-w / 2, -r, -r)), V((w / 2, r, r))); b.volume = math.pi * r * r * w; b.radius_around_centroid = math.hypot(r, w / 2); c0 = np.zeros(3); tris = 0; size = np.array([w, 2 * r, 2 * r])
    else:
        v, t, vol = hull(pts); c0 = (v.min(0) + v.max(0)) / 2; b = g.create_bound(g.BoundType.GEOMETRY); b.geometry_center = V(tuple(c0)); b.geometry_vertices = [g.BoundVertex(V(tuple(map(float, p))), None) for p in v]; b.geometry_primitives = [g.BoundPrimitive.new_triangle(*map(int, q), mat) for q in t]; b.bb_min, b.bb_max = V(tuple(v.min(0))), V(tuple(v.max(0))); b.margin = .005; b.volume = float(vol); b.radius_around_centroid = float(np.linalg.norm(v - c0, axis=1).max()); size = np.ptp(v, 0)
    b.material = mat; b.centroid = b.cg = V(tuple(map(float, c0))); b.inertia = V(tuple(float((size @ size - s * s) / 12) for s in size)); b.composite_collision_type_flags = C.VEHICLE_NON_BVH_TYPE | (C.WHEEL_TEST if wheel else C(0)); b.composite_collision_include_flags = C.MAP_TYPE_MOVER | C.MAP_TYPE_VEHICLE | C.VEHICLE_NON_BVH_TYPE | C.VEHICLE_BVH_TYPE | C.PED_TYPE | C.RAGDOLL_TYPE | C.OBJECT_TYPE | C.PROJECTILE_TYPE | C.EXPLOSION_TYPE | C.WEAPON_TEST | C.CAMERA_TEST | C.SCRIPT_TEST | (C.GLASS_TYPE if kind == 'glass' else C(0)); return b, size

# ---------- the car ----------
def assemble(car, hi):
    d, rig = car.d, car.d['rig']; at = lambda k: np.array(rig[k]['at'], np.float32) + car.lift
    names, pos, par = ['chassis', 'bodyshell'], [np.zeros(3), np.zeros(3)], [-1, 0]; limits = {}
    for k, r in rig.items():
        n = BONE[k]
        if n in names: continue
        up = BONE.get(r.get('parent') or 'body', 'bodyshell'); up = 0 if up == 'bodyshell' else names.index(up) if up in names else 0; names.append(n); pos.append(at(k)); par.append(up)
        if 'hinge' in r: limits[n] = (r['hinge'], r['open'])
    bones = []
    for i, n in enumerate(names):
        fl = B(0); lim = None
        if n in limits:
            ax, o = limits[n]; sg = {'bonnet': 1, 'boot': -1}.get(n, -1 if 'dside' in n else 1); a = [0, 0, 0]; a['xyz'.index(ax)] = sg * abs(o); lim = SkelBoneRotationLimit(V(tuple(min(0, q) for q in a)), V(tuple(max(0, q) for q in a))); fl |= B.HAS_ROTATE_LIMITS | {'x': B.ROTATE_X, 'z': B.ROTATE_Z}[ax]
        if i in par: fl |= B.HAS_CHILD
        if n.startswith('wheel') or n == 'steering': fl |= B.ROTATE_X | B.ROTATE_Z | B.TRANSLATE_Z
        p = pos[i] - (pos[par[i]] if par[i] >= 0 else 0); bones.append(fill(g.SkelBone, name=n, tag=0 if i == 0 else bone_tag(n), flags=fl, position=V(tuple(map(float, p))), rotation=T.Quaternion((1, 0, 0, 0)), scale=V((1, 1, 1)), parent_index=par[i], translation_limit=None, rotation_limit=lim))
    order = [m for m in MAT if any(p['mat'] == m for p in d['parts'] + d['wheel']['parts'])]; sh = [shader(car, m, 0) for m in order]; sgrp = g.ShaderGroup([s[0] for s in sh], {})
    def geos(parts, level, skin, origin=0):
        o = []
        for si, m in enumerate(order):
            ch = []
            for p in parts:
                if p['mat'] != m: continue
                L = p['lods'][level]
                if not L: continue
                bn = BONE.get(p['part'], 'bodyshell'); emis = MAT[m][0] == 'vehicle_lightsemissive'; ch.append((names.index(bn), LIGHT.get(bn, 0) if emis else 255, 0. if m.startswith('glass') else 1., *car.lod(L)))
            if ch: o += geometry(car, ch, sh[si][1], si, names, skin, origin)
        return o
    levels = {g.LodLevel.HIGH: 0} if hi else {g.LodLevel.HIGH: 1, g.LodLevel.MEDIUM: 2, g.LodLevel.LOW: 3}; dist = {g.LodLevel.HIGH: 60., g.LodLevel.MEDIUM: 150., g.LodLevel.LOW: 500.}
    if hi: dist = {g.LodLevel.HIGH: 9999.}
    models = {l: [g.Model(0, geos(d['parts'], n, True), g.RenderMask.ALL, True, len(names), 1)] for l, n in levels.items()}
    dr = fill(g.AssetFragDrawable, name=d['id'], skeleton=g.Skeleton(bones), shader_group=sgrp, models=models, lod_thresholds=dist)
    # collision, one shape per part that can move or break
    cloud = lambda *ks: np.concatenate([car.lod(p['lods'][min(2, sum(x is not None for x in p['lods']) - 1)])[0] for p in d['parts'] if p['part'] in ks]); body = cloud('body'); belt = np.median([at(k)[2] for k in rig if k in ('hood', 'trunk')]); shapes = [('chassis', body[body[:, 2] < belt], 'metal', None), ('chassis', body[body[:, 2] > belt - .05], 'metal', None)]
    for k in rig:
        n = BONE[k]
        if any(p['part'] == k for p in d['parts']) and n not in ('bodyshell', 'engine') and not n.startswith(('headlight', 'taillight')): shapes.append((n, cloud(k), 'glass' if n.startswith('wind') else 'plastic' if n.startswith('bumper') else 'metal', None))
        elif n.startswith('wheel'): shapes.append((n, None, 'rubber', (d['wheel']['radius'], d['wheel']['width'])))
    mass = d['size']['mass']; share = {'bonnet': 18, 'boot': 16, 'bumper_f': 10, 'bumper_r': 10, 'windscreen': 12, 'windscreen_r': 9}; ch, kids, groups, seen = [], [], [], {}
    fixed = sum(share.get(n, 25 if n.startswith('door') else 4 if n.startswith('window') else 22 if n.startswith('wheel') else 0) for n, *_x in shapes)
    for n, pts, kind, wh in shapes:
        b, size = bound(pts, kind, wh); i = names.index(n)
        if wh: M = T.Matrix(); M = T.Matrix.Translation(V(tuple(map(float, pos[i])))) if hasattr(T.Matrix, 'Translation') else M; b.composite_transform = M
        ch.append(b); ms = (mass - fixed) / 2 if n == 'chassis' else share.get(n, 25 if n.startswith('door') else 4 if n.startswith('window') else 22)
        if n not in seen: up = names[par[i]] if par[i] >= 0 else None; seen[n] = len(groups); groups.append(fill(g.PhysGroup, name=n, parent_group_index=-1 if n == 'chassis' else seen.get(up, 0), bone_tag=bones[i].tag, total_mass=0., strength=-1. if n in ('chassis',) or n.startswith('wheel') else 100., glass_window_index=-1))
        groups[seen[n]].total_mass += ms; cd = fill(g.AssetFragDrawable, name=n)
        if n == 'wheel_lf':
            mid = np.array([0, 0, 0], np.float32); wp = [dict(p, part='wheel_fl') for p in d['wheel']['parts']]; lift = car.lift; car.lift = np.zeros(3, np.float32); cen = np.zeros(3, np.float32)
            wm = {l: [g.Model(0, geos(wp, lv, False, cen), g.RenderMask.ALL, False, 0, 0)] for l, lv in levels.items()}; car.lift = lift; cd = fill(g.AssetFragDrawable, name=n, shader_group=None, models=wm, lod_thresholds=dist)
        kids.append(g.PhysChild(seen[n], float(ms), float(ms), cd, None, 0., V((float(b.inertia.x * ms), float(b.inertia.y * ms), float(b.inertia.z * ms), 0.)), V((0., 0., 0., 0.))))
    comp = g.create_bound(g.BoundType.COMPOSITE); comp.children = ch; allp = np.concatenate([car.lod(p['lods'][2])[0] for p in d['parts'] if p['lods'][2]]); lo, up_ = allp.min(0), allp.max(0); lo[2] = min(lo[2], -.55); comp.extent = (V(tuple(map(float, lo))), V(tuple(map(float, up_)))); c = (lo + up_) / 2; comp.centroid = V(tuple(map(float, c))); comp.cg = V((0., 0., -.15)); comp.radius_around_centroid = float(np.linalg.norm(up_ - lo) / 2); comp.volume = sum(x.volume for x in ch); comp.margin = .04
    s = up_ - lo; I = [float(mass * (s @ s - x * x) / 12) for x in s]; arch = g.PhysArchetype(d['id'], comp, 1., 150., 6.28, 1., float(mass), 1. / mass, V((*I, 0.)), V((*[1 / x for x in I], 0.)))
    z4 = V((0., 0., 0., 0.)); ph = fill(g.PhysLod, archetype=arch, damaged_archetype=None, children=kids, groups=groups, smallest_ang_inertia=min(I), largest_ang_inertia=max(I), min_move_force=0., root_cg_offset=V((0., 0., -.15, 0.)), original_root_cg_offset=V((0., 0., -.15, 0.)), unbroken_cg_offset=z4, damping_linear_c=V((.02, .02, .02, 0.)), damping_angular_c=V((.02, .02, .02, 0.)), damping_angular_v2=V((.1, .1, .1, 0.)), link_attachments=[T.Matrix() for _q in ch])
    return fill(g.AssetFragment, name=d['id'], drawable=dr, physics=g.PhysLodGroup(ph))

# ---------- meta files ----------
def metas(car, out):
    d = car.d; i, N, z = d['id'], d['id'].upper(), d['size']; four = d['doors'] == 4; w = d['wheel']; ride = lambda s: s.strip() + '\n'
    data = out / 'data'; data.mkdir(parents=True, exist_ok=True)
    (out / 'fxmanifest.lua').write_text(ride(f"""
fx_version 'cerulean'
game 'gta5'

files {{
  'data/handling.meta',
  'data/vehicles.meta',
  'data/carvariations.meta',
}}

data_file 'HANDLING_FILE' 'data/handling.meta'
data_file 'VEHICLE_METADATA_FILE' 'data/vehicles.meta'
data_file 'VEHICLE_VARIATION_FILE' 'data/carvariations.meta'

client_script 'names.lua'
""")); rgb = lambda k: ', '.join(str(int(d['colors'][k][i:i + 2], 16)) for i in (1, 3, 5)); (out / 'names.lua').write_text(ride(f"""
CreateThread(function() AddTextEntry('{N}', '{d['name']}') end)

-- Type /{i} in chat to spawn the car next to you in the exact colors chosen in the garage. For testing only.
RegisterCommand('{i}', function()
  local model = `{i}`
  RequestModel(model)
  local tries = 0
  while not HasModelLoaded(model) and tries < 500 do Wait(10) tries = tries + 1 end
  if not HasModelLoaded(model) then print('{i}: the game did not load the model') return end
  local at = GetOffsetFromEntityInWorldCoords(PlayerPedId(), 0.0, 5.0, 0.5)
  local car = CreateVehicle(model, at.x, at.y, at.z, GetEntityHeading(PlayerPedId()) + 90.0, true, false)
  SetVehicleCustomPrimaryColour(car, {rgb('paint')})
  SetVehicleCustomSecondaryColour(car, {rgb('paint2')})
  SetVehicleOnGroundProperly(car)
  SetModelAsNoLongerNeeded(model)
end, false)
"""))
    v3 = lambda t, a: f'<{t} x="{a[0]:.3f}" y="{a[1]:.3f}" z="{a[2]:.3f}" />'; val = lambda t, a: f'<{t} value="{a}" />'
    H = dict(fMass=z['mass'], fInitialDragCoeff=9.5 if four else 11.5, fPercentSubmerged=85, vecCentreOfMassOffset=(0, 0, 0), vecInertiaMultiplier=(1, 1.3, 1.5), fDriveBiasFront=1.0 if four else 0.0, nInitialDriveGears=5 if four else 3, fInitialDriveForce=.24 if four else .22, fDriveInertia=1, fClutchChangeRateScaleUpShift=2.5, fClutchChangeRateScaleDownShift=2.5, fInitialDriveMaxFlatVel=145 if four else 130, fBrakeForce=.7 if four else .5, fBrakeBiasFront=.62, fHandBrakeForce=.6, fSteeringLock=38, fTractionCurveMax=2.15 if four else 1.85, fTractionCurveMin=1.9 if four else 1.6, fTractionCurveLateral=22.5, fTractionSpringDeltaMax=.15, fLowSpeedTractionLossMult=.8, fCamberStiffnesss=0, fTractionBiasFront=.48, fTractionLossMult=1, fSuspensionForce=2.0 if four else 1.5, fSuspensionCompDamp=1.2 if four else .8, fSuspensionReboundDamp=1.9 if four else 1.3, fSuspensionUpperLimit=.1, fSuspensionLowerLimit=-.13, fSuspensionRaise=0, fSuspensionBiasFront=.5, fAntiRollBarForce=.6, fAntiRollBarBiasFront=.55, fRollCentreHeightFront=.3, fRollCentreHeightRear=.3, fCollisionDamageMult=.8, fWeaponDamageMult=1, fDeformationDamageMult=.8, fEngineDamageMult=1.5, fPetrolTankVolume=65, fOilVolume=5, fSeatOffsetDistX=0, fSeatOffsetDistY=0, fSeatOffsetDistZ=0, nMonetaryValue=25000)
    rows = '\n'.join('      ' + (v3(k, a) if isinstance(a, tuple) else val(k, a if k[0] == 'n' else f'{a:.6f}')) for k, a in H.items())
    (data / 'handling.meta').write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<CHandlingDataMgr>
  <HandlingData>
    <Item type="CHandlingData">
      <handlingName>{N}</handlingName>
{rows}
      <strModelFlags>440010</strModelFlags>
      <strHandlingFlags>0</strHandlingFlags>
      <strDamageFlags>0</strDamageFlags>
      <AIHandling>AVERAGE</AIHandling>
      <SubHandlingData>
        <Item type="CCarHandlingData"><fBackEndPopUpCarImpulseMult value="0.050000" /><fBackEndPopUpBuildingImpulseMult value="0.030000" /><fBackEndPopUpMaxDeltaSpeed value="0.600000" /></Item>
        <Item type="NULL" />
        <Item type="NULL" />
      </SubHandlingData>
    </Item>
  </HandlingData>
</CHandlingDataMgr>
"""); r = w['radius']
    (data / 'vehicles.meta').write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<CVehicleModelInfo__InitDataList>
  <residentTxd>vehshare</residentTxd>
  <residentAnims />
  <InitDatas>
    <Item>
      <modelName>{i}</modelName>
      <txdName>{i}</txdName>
      <handlingId>{N}</handlingId>
      <gameName>{N}</gameName>
      <vehicleMakeName />
      <expressionDictName>null</expressionDictName>
      <expressionName>null</expressionName>
      <animConvRoofDictName>null</animConvRoofDictName>
      <animConvRoofName>null</animConvRoofName>
      <animConvRoofWindowsAffected />
      <ptfxAssetName>null</ptfxAssetName>
      <audioNameHash>{'schafter2' if four else 'virgo'}</audioNameHash>
      <layout>{'LAYOUT_STANDARD' if four else 'LAYOUT_LOW'}</layout>
      <coverBoundOffsets>SCHAFTER2_COVER_OFFSET_INFO</coverBoundOffsets>
      <explosionInfo>EXPLOSION_INFO_DEFAULT</explosionInfo>
      <scenarioLayout />
      <cameraName>DEFAULT_FOLLOW_VEHICLE_CAMERA</cameraName>
      <aimCameraName>DEFAULT_THIRD_PERSON_VEHICLE_AIM_CAMERA</aimCameraName>
      <bonnetCameraName>VEHICLE_BONNET_CAMERA_STANDARD</bonnetCameraName>
      <povCameraName>DEFAULT_POV_CAMERA</povCameraName>
      <vfxInfoName>VFXVEHICLEINFO_CAR_GENERIC</vfxInfoName>
      <shouldUseCinematicViewMode value="true" />
      <wheelScale value="{r:.4f}" />
      <wheelScaleRear value="{r:.4f}" />
      <dirtLevelMin value="0.000000" />
      <dirtLevelMax value="0.400000" />
      <envEffScaleMin value="0.000000" />
      <envEffScaleMax value="1.000000" />
      <envEffScaleMin2 value="0.000000" />
      <envEffScaleMax2 value="1.000000" />
      <damageMapScale value="0.600000" />
      <damageOffsetScale value="1.000000" />
      <diffuseTint value="0x00FFFFFF" />
      <steerWheelMult value="1.000000" />
      <HDTextureDist value="5.000000" />
      <lodDistances content="float_array">
        60.0
        150.0
        500.0
        500.0
        500.0
        500.0
      </lodDistances>
      <identicalModelSpawnDistance value="20" />
      <maxNumOfSameColor value="10" />
      <defaultBodyHealth value="1000.000000" />
      <pretendOccupantsScale value="1.000000" />
      <visibleSpawnDistScale value="1.000000" />
      <trackerPathWidth value="2.000000" />
      <weaponForceMult value="1.000000" />
      <frequency value="30" />
      <swankness>SWANKNESS_2</swankness>
      <maxNum value="10" />
      <flags>FLAG_EXTRAS_REQUIRE FLAG_HAS_INTERIOR_EXTRAS</flags>
      <type>VEHICLE_TYPE_CAR</type>
      <plateType>VPT_NONE</plateType>
      <dashboardType>VDT_GENTAXI</dashboardType>
      <vehicleClass>{'VC_SEDAN' if four else 'VC_COUPE'}</vehicleClass>
      <wheelType>VWT_HIEND</wheelType>
      <trailers />
      <additionalTrailers />
      <drivers />
      <extraIncludes />
      <doorsWithCollisionWhenClosed />
      <driveableDoors />
      <bumpersNeedToCollideWithMap value="false" />
      <needsRopeTexture value="false" />
      <requiredExtras />
      <rewards />
      <cinematicPartCamera>
        <Item>WHEEL_FRONT_RIGHT_CAMERA</Item>
        <Item>WHEEL_FRONT_LEFT_CAMERA</Item>
      </cinematicPartCamera>
      <NmBraceOverrideSet />
      <buoyancySphereOffset x="0.000000" y="0.000000" z="0.000000" />
      <buoyancySphereSizeScale value="1.000000" />
      <pOverrideRagdollThreshold type="NULL" />
      <firstPersonDrivebyData />
    </Item>
  </InitDatas>
  <txdRelationships>
    <Item><parent>vehshare</parent><child>{i}</child></Item>
  </txdRelationships>
</CVehicleModelInfo__InitDataList>
""")
    (data / 'carvariations.meta').write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<CVehicleModelInfoVariation>
  <variationData>
    <Item>
      <modelName>{i}</modelName>
      <colors>
        <Item><indices content="char_array">{50 if four else 33} 0 0 156 0 0</indices><liveries /></Item>
      </colors>
      <kits><Item>0_default_modkit</Item></kits>
      <windowsWithExposedEdges />
      <plateProbabilities><Probabilities><Item><Name>Standard White</Name><Value value="100" /></Item></Probabilities></plateProbabilities>
      <lightSettings value="1" />
      <sirenSettings value="0" />
    </Item>
  </variationData>
</CVehicleModelInfoVariation>
""")
    for f in data.glob('*.meta'): md.parse(str(f))

if __name__ == '__main__':
    src, vid, out = pathlib.Path(sys.argv[1]), sys.argv[2], pathlib.Path(sys.argv[3]); t = time.perf_counter(); car = Car(src, vid); st = out / 'convert_these'; st.mkdir(parents=True, exist_ok=True); tgt = [g.AssetTarget(g.AssetFormat.CWXML, g.AssetVersion.GEN8)]; log = {}
    for hi in (False, True): a = time.perf_counter(); g.save_asset(assemble(car, hi), tgt, st, vid + ('_hi' if hi else '')); log['hi' if hi else 'main'] = round(time.perf_counter() - a, 2)
    a = time.perf_counter(); tx = textures(car.d); g.save_asset(g.AssetTextureDictionary(textures={k: g.EmbeddedTexture(k, w, h, T.DataSource.create(b, k + '.dds')) for k, ((w, h), b) in tx.items()}), tgt, st, vid); pics = st / vid; pics.mkdir(exist_ok=True); xml = (st / f'{vid}.ytd.xml').read_text()
    for k, (_sz, b) in tx.items(): (pics / f'{k}.dds').write_bytes(b); at = xml.index(f'<Name>{k}</Name>'); xml = xml[:at] + xml[at:].replace('<MipLevels value="0" />', f'<MipLevels value="{struct.unpack_from("<I", b, 28)[0]}" />', 1)
    (st / f'{vid}.ytd.xml').write_text(xml); log['textures'] = round(time.perf_counter() - a, 2); metas(car, out)
    print(vid, 'done in', round(time.perf_counter() - t, 1), 's', log, {str(f.relative_to(out)): f.stat().st_size for f in sorted(out.rglob('*')) if f.is_file() and f.suffix != '.dds'})
