# Appendix C: 3D models, scanning, reconstruction and AI

Research date: 2026-12-21. Labels:
- **[doc]**: official documentation
- **[pricing page]**: the vendor's own pricing page
- **[license]**: license text
- **[marketing]**: a vendor claim
- **[test]**: something we actually ran
- **[could not verify]**: not checked or not public

## Live test: is there a 1977 Regal model on Sketchfab?

We searched with `GET https://api.sketchfab.com/v3/search?type=models&q=…` [test]:
- "Buick Regal 1977" returned **0 results**.
- "Buick Regal" (downloadable only) returned 10 hits. All were 1987 GNX/Grand National or modern Regals. Licenses were mixed: some CC BY, some CC BY-NC or BY-NC-SA.
- None of them works as a stand-in. The 1977 car is the 1973–77 Colonnade A-body; the GNX is the 1978–87 G-body, a different shell.
- **Conclusion: for the main example car, assume no licensable ready-made model exists.**

## Marketplaces

| Source | API | License for a web configurator |
|---|---|---|
| Sketchfab | Data API v3 `/v3/search` with `license` and `downloadable` filters. The [Download API](https://sketchfab.com/developers/download-api) gives glTF/GLB/USDZ and needs the end user to sign in with OAuth. | Per model. CC BY needs credit; NC licenses can't be used commercially; "ed" means editorial only. The store moved to Fab; free models and the API are supported "for the foreseeable future" ([post](https://sketchfab.com/blogs/community/sketchfab-update-what-you-need-to-know-now-that-fabs-live/)). The NoAI tag is binding ([post](https://sketchfab.com/blogs/community/restricting-generative-ai-use-of-free-models)). |
| Fab.com | No official public API | Standard License bans standalone redistribution ([EULA](https://www.fab.com/eula)) |
| TurboSquid | No public API | Models must not be extractable. WebGL use is allowed only in Unity, Unreal or Lumberyard. "Editorial" cars can't be used commercially. AI use needs authorization ([license](https://blog.turbosquid.com/turbosquid-3d-model-license/)). TurboSquid is an [official GM licensee](https://blog.turbosquid.com/2018/11/15/turbosquid-official-general-motors-licensee). |
| CGTrader | No public API checked | Use in a platform is allowed only if users can't download the file (§21A.3). Editorial models are for news use only. Trademarks "may require additional licensing" ([terms](https://www.cgtrader.com/pages/terms-and-conditions)). |
| GM licensing | [gm.com/licensing](https://gm.com/licensing), [2025 application PDF](https://www.gm.com/content/dam/company/docs/us/en/gmcom/GM_Licensing_Application_2025.pdf) | We found no published policy for apps or 3D. Using Buick names, badges and likeness in a paid product is a trademark and trade-dress question. |

## Image- and text-to-3D

| Tool | Endpoint | Output | Price | License of the output |
|---|---|---|---|---|
| Meshy | `POST https://api.meshy.ai/openapi/v1/image-to-3d`, `…/multi-image-to-3d` (1–4 images), Bearer token ([doc](https://docs.meshy.ai/en/api/multi-image-to-3d)) | GLB, FBX, OBJ, USDZ, STL with PBR textures; `target_polycount`; result links expire | API from Pro $20/mo (1,000 credits); about 30–40 credits per multi-image task ([pricing](https://www.meshy.ai/pricing)) | Free tier is CC BY. Paid is "customer owned", but full ownership may need Premium (ambiguous). |
| Tripo | `https://openapi.tripo3d.ai`, e.g. `POST /v3/generation/text-to-model` ([doc](https://developers.tripo3d.ai/)) | GLB/FBX/OBJ/USDZ, plus segmentation and retopology | $0.20–0.30 per image-to-3D; segmentation $0.30–0.50 | could not verify |
| Hyper3D Rodin Gen-2.5 | `POST https://api.hyper3d.com/api/v2/rodin` ([doc](https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5.md)) | 1–5 images to GLB/USDZ/FBX; quad mesh 4k–50k faces | 0.5+ credits per run | could not verify |
| Stable Fast 3D / SPAR3D | self-hosted ([HF](https://huggingface.co/stabilityai/stable-fast-3d)) | textured mesh from one image | free under $1M revenue ([license](https://stability.ai/license)) | you own outputs |
| TRELLIS / TRELLIS.2 | self-hosted ([repo](https://github.com/microsoft/TRELLIS.2)) | GLB, Gaussian PLY; needs a GPU with 24 GB or more | GPU time only | MIT; submodules have their own licenses |
| Hunyuan3D 2.1 | self-hosted | mesh with PBR | — | **Doesn't apply in the EU, UK or South Korea.** Over 1M MAU needs a Tencent license ([license](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/main/LICENSE)). |
| Luma | API covers image and video only; no 3D capture ([doc](https://docs.lumalabs.ai/docs/api)) | — | — | — |

**Realistic quality for cars** (engineering judgment, not tested): the silhouette is right. Proportions, panel gaps, chrome, glass and the interior are wrong or missing. The output is one fused mesh with no separate parts. Use it as a preview only, never for fitment.

## Photogrammetry and Gaussian splatting

| Tool | Notes |
|---|---|
| KIRI Engine API | Photo scan, featureless scan and 3DGS from video. $1 per call, 500-credit minimum top-up ([page](https://www.kiriengine.app/api), [docs](https://docs.kiriengine.app)). |
| Polycam API | Enterprise-only content management API, not processing as a service ([doc](https://poly.cam/docs/api)) |
| RealityScan | Free under $1M revenue, $1,250 per seat per year above ([license](https://www.realityscan.com/en-US/license)). The EULA appears to ban hosted or service-bureau use, so it is probably not usable as a SaaS backend. |
| Original 3DGS (Inria) | **Non-commercial only** ([license](https://github.com/graphdeco-inria/gaussian-splatting/blob/main/LICENSE.md)). Don't ship it. |
| gsplat (Nerfstudio) | Apache-2.0, safe for commercial splat training ([repo](https://github.com/nerfstudio-project/gsplat)) |
| Scaniverse / SPZ | Free capture app; the SPZ format is MIT ([repo](https://github.com/nianticlabs/spz)) |
| Spark | MIT three.js splat renderer that mixes splats with meshes ([repo](https://github.com/sparkjsdev/spark)). Recommended viewer. |

**Key point:** splats look photoreal, but you can't edit them part by part. Use the splat as the "your actual car" backdrop and lay editable mesh parts over it.

## Segmentation and part detection

- **SAM 3:** text-prompted masks such as "wheel" or "bumper". Royalty-free use with trade-control and other conditions ([license](https://raw.githubusercontent.com/facebookresearch/sam3/main/LICENSE)).
- **SAM 3D Objects:** image plus mask to a 3D Gaussian object; good for a rough 3D part from a screenshot ([repo](https://github.com/facebookresearch/sam-3d-objects)).
- **PartField (NVIDIA):** **non-commercial only** ([repo](https://github.com/nv-tlabs/PartField)).
- **SAMPart3D:** MIT, but slow because it trains per object ([repo](https://github.com/Pointcept/SAMPart3D)).
- **Vision LLMs:** they can propose year, make, model and part type. They need confirmation from a catalog or part number, and are never fitment evidence.

## CAD

- **[opencascade.js](https://github.com/donalffons/opencascade.js):** STEP and B-rep in the browser through WASM, LGPL-2.1.
- **Server side:** CadQuery or FreeCAD workers convert STEP to GLB.
- **[Onshape](https://onshape.com/en/pricing):** the API is included on every plan; the free plan is non-commercial.

## Scale recovery

1. **Known dimensions:** wheelbase from a cited source, plus tire size math from the sidewall code.
2. **Printed ArUco or ChArUco marker:** OpenCV gives about 1% scale error.
3. **iPhone LiDAR or depth.**

Cross-check at least two methods. If they disagree by more than 2%, flag the model as `visual_only`.

## License traps (summary)

1. Inria 3DGS and PartField are non-commercial.
2. Hunyuan3D has territory exclusions.
3. TurboSquid and CGTrader require that models can't be extracted, but any GLB streamed to a browser can be extracted.
4. Editorial cars can't be used commercially.
5. Sketchfab NC models can't be used commercially.
6. Marketplace models can't be fed to AI where the AI or NoAI clauses forbid it.
7. Meshy free-tier output is CC BY.
8. Stability needs an Enterprise license above $1M revenue.
9. RealityScan bans hosted use.
10. **GM trademark and trade dress.**
