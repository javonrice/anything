# Appendix D: Blender, rendering, infrastructure, competitors and LLM costs

Research date: 2026-12-21. Labels:
- **[doc]**: official documentation
- **[pricing page]**: the vendor's own pricing page
- **[license]**: license text
- **[registry]**: live npm or PyPI metadata
- **[test]**: something we actually ran
- **[marketing]**: a vendor claim

## Server-side 3D processing

| Item | Finding |
|---|---|
| Blender | 5.3 (2026-11-10). **5.2 LTS** (2026-07-14) is the one to pin ([releases](https://www.blender.org/download/releases/)). |
| `bpy` as a module | PyPI `bpy` 5.3.1 needs Python 3.13 exactly; GPL-3.0 ([pypi](https://pypi.org/project/bpy/)) [registry]. Headless use: `blender -b file.blend -P script.py`. |
| GPL and a SaaS | Output files are yours ("free for you to use as you like"); scripts must be GPL only "if published" ([license](https://www.blender.org/about/license/)). Running Blender on our own servers is not distribution (our reading, not legal advice). |
| glTF exporter | Exports Draco, meshopt, KTX2/basisu, `KHR_materials_variants`, clearcoat, transmission, volume, sheen, IOR, `texture_transform`. **No iridescence export.** ([doc](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)) |
| glTF-Transform | v4.5.1, MIT: `simplify`, `meshopt`, `draco`, `weld`, `dedup`, `etc1s`/`uastc` ([cli](https://gltf-transform.dev/cli)) |
| trimesh / Open3D / PyMeshLab | MIT / MIT / GPL-3 [registry] |
| Houdini Engine | Contact sales; prices not public ([buy](https://www.sidefx.com/buy/)) |
| Omniverse | Free for development and production under the NVIDIA EULA ([doc](https://www.nvidia.com/en-us/omniverse/download/)). Not needed. |

**Pipeline:** headless Blender 5.2 LTS splits parts, sets pivots and slots, and builds variants. glTF-Transform then welds, simplifies, compresses with meshopt and converts textures to KTX2.

## Browser rendering

| Library | Version | License | Notes |
|---|---|---|---|
| three.js | r188 | MIT | `WebGPURenderer` falls back to WebGL 2 automatically ([doc](https://threejs.org/docs/pages/WebGPURenderer.html)) |
| React Three Fiber / drei | 9.8.2 / 10.7.9 | MIT | [registry] |
| Babylon.js | 9.40.0 | Apache-2.0 | Strongest alternative: built-in PBR tools and an inspector |
| PlayCanvas | engine 2.25.0 | MIT | Editor $15–50 per seat per month ([plans](https://playcanvas.com/plans)) |
| Needle Engine | 6.0 alpha | npm says MIT, but the pricing page asks €49/user/mo for commercial use. Conflicting; check before using. ([pricing](https://cloud.needle.tools/pricing)) |
| model-viewer | 4.4.0 | Apache-2.0 | Fallback viewer and AR |

**WebGPU** works in about 88% of browsers globally: Chrome/Edge 113+ and Safari 26+. It is off by default in Firefox desktop ([caniuse](https://caniuse.com/webgpu)). MDN still calls it limited availability ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)). Keep a WebGL 2 fallback.

## GPUs, streaming and storage

| Service | Price |
|---|---|
| Unreal Pixel Streaming | 5% royalty over $1M for apps "licensed to third party end users". Whether a streamed SaaS counts is ambiguous ([license](https://www.unrealengine.com/en-US/license)). |
| AWS on-demand, us-east-1 | g6f.large (1/8 L4) $0.202/h; g6.xlarge (L4) $0.8048/h; g5.xlarge (A10G) $1.006/h. Pulled from AWS's pricing JSON [test]. |
| Modal | L4 $0.74/h, A10 $0.99/h, H100 $4.29/h, billed per second ([pricing](https://modal.com/pricing)) |
| RunPod | L4 pod $0.69/h; L4 serverless $0.75/h ([pricing](https://www.runpod.io/pricing)) |
| Cloudflare R2 | $0.0185/GB-month; Class A ops $4.50/M; Class B $0.36/M; **no egress fees**; first 10 GB free ([pricing](https://developers.cloudflare.com/r2/pricing/)) |
| Supabase Pro | $25/mo: 8 GB database, 100 GB storage, 250 GB egress, 100k MAU ([pricing](https://supabase.com/pricing)) |
| Vercel Pro | $20 per seat per month plus usage ([pricing](https://vercel.com/pricing)) |

**Verdict:** render in the user's browser. Pixel streaming costs about $0.20–1.00 per user-hour in GPU time and brings Unreal licensing uncertainty.

## Competitors

| Product | What it is | Price |
|---|---|---|
| 3DTuning | Free 3D tuning app with in-app purchases. Car count could not be checked: the site blocked us. | free + IAP |
| RideStyler | 2D wheel visualizer plus fitment API. Claims 84,000+ vehicles. | quote only ([site](https://www.ridestyler.com/)) |
| VizTunr | AI-edited photos of wheels, wraps and kits. **No fitment check.** | $49–199/mo; $0.35 per extra render ([page](https://viztunr.com/comparison/ridestyler)) |
| Car Editor, AutoStyle.AI, Cartomizer and similar | AI photo-mod apps | $0.99–4.99 per render or per month |
| Expivi | Generic 3D configurator | €450–750/mo ([pricing](https://www.expivi.com/pricing)) |
| Zakeke | Product customizer | $59–255/mo plus a 1.5–1.9% fee ([pricing](https://admin.zakeke.com/en-US/pricing)) |
| Threekit | Generic configurator | custom pricing |

**Gap:** photo-AI tools show the user's own car but have no fitment. 3D tools use hand-built catalog cars with no link to real parts. Fitment tools are 2D and sold to retailers. **We found nobody who combines an editable 3D model of the user's own car with catalog and fit status.**

## LLM pricing for the edit agent (per million tokens)

| Provider | Price |
|---|---|
| Anthropic ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | Sonnet 5.5: $2 in / $10 out, cache hit $0.10. Haiku 5.5: $0.10 / $0.50. Opus 5.5: $4 / $20. |
| OpenAI ([pricing](https://developers.openai.com/api/docs/pricing)) | mid tier $2 / $10 |
| Google ([pricing](https://aistudio.google.com/docs/pricing)) | Gemini 3.8 Flash $0.75 / $3.75; image output about $0.067 per image |

A typical edit is about 3k cached input tokens and 300 output tokens as a tool call. That is roughly **$0.003–0.006 per edit** on a Sonnet-class model.
