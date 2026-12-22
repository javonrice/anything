import { build, sample } from './builder.js';
self.onmessage = async e => { const { n, kind, arg } = e.data; try { const { out, moved } = await (kind === 'sample' ? sample(arg) : build(arg)); self.postMessage({ n, out }, moved); } catch (err) { self.postMessage({ n, error: String(err?.stack || err) }); } };
self.postMessage({ ready: true });
