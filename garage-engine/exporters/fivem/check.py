"""Reopen an exported resource and test it against the game's own shader and skeleton rules.
usage: python check.py <resource dir> <vehicle id> [dump.json]"""
import json, pathlib, re, struct, sys, xml.dom.minidom as md
import numpy as np, szio.gta5 as g
out, vid = pathlib.Path(sys.argv[1]), sys.argv[2]; bad, info = [], {}
def need(ok, msg):
    if not ok: bad.append(msg)
tex = g.try_load_asset(out / 'convert_these' / f'{vid}.ytd.xml').textures; info['textures'] = len(tex)
for k in tex:  # the texture file only lists pictures; they have to be there too
    pic = out / 'convert_these' / vid / f'{k}.dds'
    if not pic.exists(): bad.append(f'texture picture missing: {k}'); continue
    d = pic.read_bytes(); h, w, mips = struct.unpack_from('<I', d, 12)[0], struct.unpack_from('<I', d, 16)[0], struct.unpack_from('<I', d, 28)[0]; block = {b'DXT1': 8, b'DXT5': 16}[d[84:88]]
    need(len(d) == 128 + sum(max(1, (w >> i) // 4) * max(1, (h >> i) // 4) * block for i in range(mips)), f'texture {k}: file size does not match {w}x{h} with {mips} levels')
info['texture_KB'] = round(sum(f.stat().st_size for f in (out / 'convert_these' / vid).glob('*.dds')) / 1024) if (out / 'convert_these' / vid).exists() else 0
dump = {}
for f in (vid, vid + '_hi'):
    a = g.try_load_asset(out / 'convert_these' / f'{f}.yft.xml'); dr = a.drawable; bones = dr.skeleton.bones; names = [b.name for b in bones]; tags = [b.tag for b in bones]; sh = dr.shader_group.shaders; r = {}
    need(len(set(names)) == len(names), f'{f}: repeated bone name'); need(len(set(tags)) == len(tags), f'{f}: two bones share an id'); need(all(b.parent_index < i for i, b in enumerate(bones)), f'{f}: child bone before its parent')
    for s in sh:
        for p in s.parameters:
            if isinstance(p.value, str) and p.value: need(p.value in tex, f'{f}: {s.name} wants missing texture {p.value}')
    ph = a.physics.lod1 if hasattr(a.physics, 'lod1') else a.physics; tag2 = dict(zip(tags, names)); verts = 0; tris = {}; bytes_ = 0
    def look(models, where, skinned):
        nonlocal_v = 0; t = 0; b = 0
        for m in models:
            for q in m.geometries:
                v = q.vertex_buffer; n = len(v); need(n < 65536, f'{where}: {n} points in one piece'); need(q.index_buffer.max() < n, f'{where}: index past the end'); need(len(q.index_buffer) % 3 == 0, f'{where}: broken triangle')
                lay = g.ShaderManager.find_shader(sh[q.shader_index].preset_filename).layouts; have = frozenset(v.dtype.names); ok = have in {frozenset(x) for x in lay} or (not skinned and have | {'BlendWeights', 'BlendIndices'} in {frozenset(x) for x in lay}); need(ok, f'{where}: {sh[q.shader_index].name} does not take {sorted(have)}')
                need(np.isfinite(v['Position']).all() and np.isfinite(v['Normal']).all(), f'{where}: bad number'); need(abs(np.linalg.norm(v['Normal'], axis=1) - 1).max() < .02, f'{where}: normal not unit length')
                if skinned: need(v['BlendIndices'][:, 0].max() < len(q.bone_ids) and max(q.bone_ids) < len(bones), f'{where}: skinned to a missing bone'); need((v['BlendWeights'].sum(1) == 255).all(), f'{where}: weights do not add up')
                nonlocal_v += n; t += len(q.index_buffer) // 3; b += n * sum(4 if x in ('BlendWeights', 'BlendIndices', 'Colour0') else v.dtype[x].itemsize for x in v.dtype.names) + 2 * len(q.index_buffer)
        return nonlocal_v, t, b
    for l, ms in dr.models.items():
        if ms: n, t, b = look(ms, f'{f}/{l.name}', True); tris[l.name] = t; verts += n; bytes_ += b
    wheels = [c for c in ph.children if c.drawable and c.drawable.models and any(c.drawable.models.values())]; need(len(wheels) == 1, f'{f}: expected one wheel mesh, found {len(wheels)}')
    for c in wheels:
        for l, ms in c.drawable.models.items():
            if ms: n, t, b = look(ms, f'{f}/wheel/{l.name}', False); tris['wheel_' + l.name] = t; bytes_ += b
    comp = ph.archetype.bounds; need(len(comp.children) == len(ph.children), f'{f}: collision shapes and physics pieces differ in number'); mass = sum(c.pristine_mass for c in ph.children); need(abs(mass - ph.archetype.mass) < 1, f'{f}: piece weights add to {mass}, car weighs {ph.archetype.mass}')
    for x in ph.groups: need(x.bone_tag in tag2, f'{f}: physics group {x.name} has no bone')
    for must in ('chassis', 'bodyshell', 'bonnet', 'boot', 'door_dside_f', 'door_pside_f', 'windscreen', 'wheel_lf', 'wheel_rf', 'wheel_lr', 'wheel_rr', 'headlight_l', 'headlight_r', 'taillight_l', 'taillight_r', 'seat_dside_f', 'seat_pside_f', 'steering', 'engine'): need(must in names, f'{f}: no {must} bone')
    info[f] = dict(triangles=tris, points=verts, est_binary_MB=round(bytes_ / 1e6, 1), shaders=len(sh), bones=len(bones), collision=len(comp.children), groups=len(ph.groups), mass=round(mass), pieces=sum(len(m.geometries) for ms in dr.models.values() for m in ms))
    if f.endswith('_hi') and len(sys.argv) > 3:
        W = lambda i: np.array(bones[i].position[:3]) + (W(bones[i].parent_index) if bones[i].parent_index >= 0 else 0); P = []
        for m in dr.models[g.LodLevel.HIGH]:
            for q in m.geometries: d = [p.value for p in sh[q.shader_index].parameters if p.name == 'DiffuseSampler'][0].removeprefix(vid + '_'); col = [list(p.value) for p in sh[q.shader_index].parameters if p.name == 'matDiffuseColor']; P.append(dict(shader=sh[q.shader_index].name, tex=d, layer=col and col[0], p=np.round(q.vertex_buffer['Position'], 4).ravel().tolist(), n=np.round(q.vertex_buffer['Normal'], 3).ravel().tolist(), b=[int(q.bone_ids[k]) for k in q.vertex_buffer['BlendIndices'][:, 0]], i=q.index_buffer.tolist()))
        WH = [dict(shader=sh[q.shader_index].name, tex=[p.value for p in sh[q.shader_index].parameters if p.name == 'DiffuseSampler'][0].removeprefix(vid + '_'), p=np.round(q.vertex_buffer['Position'], 4).ravel().tolist(), n=np.round(q.vertex_buffer['Normal'], 3).ravel().tolist(), i=q.index_buffer.tolist()) for m in wheels[0].drawable.models[g.LodLevel.HIGH] for q in m.geometries]
        COL = []
        for c, k in zip(comp.children, ph.children):
            if hasattr(c, 'geometry_vertices') and c.bound_type.name == 'GEOMETRY': COL.append(dict(bone=ph.groups[k.group_index].name, p=[x for v in c.geometry_vertices for x in list(v.co)[:3]], i=[x for t in c.geometry_primitives for x in t.vertices]))
        dump = dict(bones=[dict(name=b.name, at=W(i).tolist(), parent=b.parent_index, lim=[list(b.rotation_limit.min)[:3], list(b.rotation_limit.max)[:3]] if b.rotation_limit else None) for i, b in enumerate(bones)], parts=P, wheel=WH, col=COL); pathlib.Path(sys.argv[3]).write_text(json.dumps(dump, default=float))
man = (out / 'fxmanifest.lua').read_text()
for p in set(re.findall(r"'((?:data/|names)[^']*)'", man)): need((out / p).exists(), f'manifest names a missing file: {p}')
for f in (out / 'data').glob('*.meta'): md.parse(str(f))
print(json.dumps(info, indent=1)); print('PROBLEMS' if bad else 'ALL CHECKS PASS', *sorted(set(bad))[:20], sep='\n'); sys.exit(bool(bad))
