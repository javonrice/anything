# "Lovable for project cars": technical cofounder memo

Example car: a 1977 Buick Regal. Written 2026-12-21. Every claim about a vendor links to its own documentation in Appendices A–D:
- [A: vehicle identity, classic VINs, fitment databases](appendix-a-vehicle-vin-fitment.md)
- [B: parts, pricing, inventory](appendix-b-parts-pricing.md)
- [C: 3D models, scanning, AI](appendix-c-3d-scanning-ai.md)
- [D: Blender, rendering, infrastructure, competitors](appendix-d-pipeline-infra.md)

Plus a [database schema](schema.sql) and a [working proof of concept](../../garage-poc/index.html).

Nothing was bought, no accounts were opened and no vendor was contacted. Tags used throughout:
- **[test]** marks something actually run in this session
- **[doc]** marks something read in official documentation
- **[marketing]** marks a vendor's own claim
- **[could not verify]** marks a gap

---

## 1. Recommendation in plain English

**Build it, but not as the product you described first.** The exciting part — find any car, get a perfect editable model, click any part, see real fitment — rests on three things no one sells for a 1977 Regal:

1. **An accurate, part-separated 3D model of the car.** We searched Sketchfab's API for "Buick Regal 1977" and got zero results [test]. Every "Regal" hit was a different body. AI image-to-3D tools produce one fused, roughly shaped blob with no interior [doc + judgment].
2. **Machine-readable vehicle data.** NHTSA's free decoder refuses any VIN before 1981 [test]. Wheel-Size's data starts at the 1987 Regal [test]. The industry fitment database (Auto Care VCdb) is licensed for internal use only, and "end users" count as third parties under it [terms].
3. **Licensed, displayable fitment for classic and performance parts.** The best structured feed (Turn14) is for dealers only. SEMA Data is for approved resellers only, and each brand must consent. A retailer listed a Wilwood brake kit as fitting the 1977 Regal while the same page says it "WILL NOT FIT OEM FACTORY SPINDLES" [doc].

**So the product is a platform-first garage.**
- **One hero platform.** Hand-build one excellent, part-separated base model for the 1973–77 GM A-body: Regal, Cutlass, Grand Prix, Monte Carlo, Malibu and Century share the chassis. That one model serves several hundred thousand surviving cars' worth of owners, rather than one user.
- **Parametric parts that need no artist.** Wheels, tires, brakes, ride height, paint, glass tint and decals are generated from numbers. These are 80% of what people change first.
- **The user's own car as a skin.** Photos or a walkaround video become a photoreal Gaussian splat of *their* car. It is shown next to, or registered to, the editable base model. It is never presented as editable or measured.
- **An AI editor that only emits validated JSON patches**, like the proof of concept. It works on the scene graph, never on pixels, so every change can be undone, priced and checked.
- **Three separate status lights on every part.**
  - Visual preview: we can draw it.
  - Catalog match: a named source says it fits, with the source and date.
  - Physical fit: a rule checked it against *this* car's measurements and modifications.

  They never merge into a single "fits" claim.
- **Money:** a subscription for builders, plus affiliate revenue from eBay (once approved) and the Summit/JEGS programs on Impact, plus a paid "artist build" for unsupported cars.

**The moat** is the hand-curated platform specs and slot data. Nobody else has measured, cited dimensions for 1970s cars in machine-readable form.

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Garage UI<br/>React + three.js r188<br/>WebGPU, WebGL2 fallback]
    SPL[Spark splat viewer]
    UI --- SPL
  end
  subgraph Edge["API (Workers/Vercel)"]
    API[Build API<br/>JSON patches, undo log]
    AG[AI edit agent<br/>LLM tool calls -> patch]
    FIT[Fit-rule engine<br/>bolt pattern, tire math,<br/>caliper/barrel, arch gap]
  end
  subgraph Data
    PG[(Postgres<br/>schema.sql)]
    R2[(Cloudflare R2<br/>GLB, KTX2, SPZ<br/>no egress fee)]
  end
  subgraph Jobs["GPU/CPU jobs (Modal or RunPod)"]
    ING[Ingest: classify upload]
    REC[Reconstruct:<br/>COLMAP + gsplat -> SPZ<br/>or Meshy/Tripo preview mesh]
    SEG[SAM 3 masks: part<br/>identification in photos]
    BL[Headless Blender 5.2 LTS<br/>slots, variants, CAD->GLB]
    GT[glTF-Transform<br/>meshopt, KTX2]
  end
  subgraph Providers
    VPIC[NHTSA vPIC<br/>1981+ only]
    DT[Classic VIN decoder<br/>DecodeThis / Vehicle DB]
    EB[eBay Browse<br/>compatibility_filter]
    AFF[Affiliate feeds<br/>Impact: Summit, JEGS]
    WS[Wheel-Size API<br/>modern cars]
    DLR[Partner dealer's own<br/>Turn14 / WheelPros keys]
  end
  UI <--> API
  UI --> AG --> API
  API --> FIT
  API <--> PG
  UI <-- signed URLs --> R2
  API --> ING --> REC --> GT --> R2
  ING --> SEG
  REC --> BL --> GT
  API --> VPIC & DT & EB & AFF & WS & DLR
```

**Choices and why:**

| Layer | Pick | Why (source) |
|---|---|---|
| Rendering | Client-side three.js with React Three Fiber. Babylon.js is the backup. | WebGPU covers about 88% of browsers, with an automatic WebGL 2 fallback ([D](appendix-d-pipeline-infra.md)). Pixel streaming costs $0.20–1.00 per user-hour, plus Unreal royalty ambiguity. |
| Asset format | GLB with `KHR_materials_clearcoat` (paint), `transmission`/`volume` (glass), `KHR_materials_variants` (trim sets), meshopt, KTX2 | The Blender 5.2 exporter writes all of these except iridescence ([D](appendix-d-pipeline-infra.md)) |
| 3D processing | Headless Blender (`bpy`) on our own servers, plus glTF-Transform | GPL applies only if we *distribute* the scripts; the output files are ours ([Blender license](https://www.blender.org/about/license/)) |
| Splats | gsplat (Apache-2.0) to train, Spark (MIT) to view, SPZ (MIT) to store | The original Inria 3DGS code is non-commercial ([C](appendix-c-3d-scanning-ai.md)) |
| Storage | R2 | $0.0185/GB-month, no egress fee |
| Database | Postgres (Supabase Pro, $25/month) | Relational fitment plus jsonb for attributes |
| AI editing | An LLM with tools: `set_material`, `set_part`, `set_ride_height`, `explain_fit` | About $0.003–0.006 per edit on a Sonnet-class model ([D](appendix-d-pipeline-infra.md)) |

---

## 3. Database design (summary of [schema.sql](schema.sql))

- **`vehicle_config`** (year, make, model, body, series code, engine code, platform) joins **`vehicle_external_id`** (provider, id_type, value). An id is never assumed to equal another provider's id.
- **`vehicle_spec`**: every dimension carries `source_kind` (provider, document, owner_measured or scan_derived), a `source_ref` and a `confidence`.
- **`project_car`** stores the raw VIN and the positional decode. **`car_modification`** (for example a swapped axle) lists the spec fields it makes stale.
- **`asset`** carries `license`, `scale_method`, `scale_error_pct` and a **`fit_grade`** of visual_only, approx or measured. **`slot`** holds named attach points with a clearance envelope.
- **`part`**, **`part_listing`** (price snapshot with `expires_at`, so we follow eBay's 6-hour rule and Amazon's 1-hour Offers rule) and the three separate truths:
  - **`catalog_fitment`**: a provider says it fits, with position, qualifiers and source.
  - **`visual_binding`**: a mesh and a slot exist.
  - **`fit_check`**: the rule, the result, every input value and an explanation.
- **`build`** and **`build_edit`**: an append-only patch log shared by AI and manual edits.

---

## 4. What happens with each kind of upload

All uploads go to R2, then an ingest job classifies them. A vision LLM proposes a type; the user confirms.

| Input | Pipeline | What the user gets | Honest limit |
|---|---|---|---|
| **One photo** | Vision LLM proposes year range, make, model and body. SAM 3 masks wheels, bumper and grille. If a platform match exists, load the hero base model and match the camera to the photo. Otherwise call an image-to-3D API (Meshy $20/month for 1,000 credits, Tripo about $0.20–0.30 per model). | Preview mesh plus suggested paint colour | Proportions are guessed; marked `visual_only` |
| **Several photos (8–40)** | Multi-image-to-3D (Meshy takes 1–4 images, Rodin 1–5) *or* COLMAP plus gsplat. Scale from a printed ArUco marker or known tire size. | Better mesh or splat, with a scale estimate | Still no interior, no part separation |
| **Walkaround video** | Extract frames, then COLMAP poses, then gsplat, giving an SPZ splat (about $0.05–0.30 of L4 GPU time at $0.74/hour on Modal). KIRI's API is an alternative at $1 per call with a $500 minimum. | Photoreal "your car" in the browser (Spark) | Splats can't be edited by part; editable parts are overlaid on it |
| **Part screenshot** | SAM 3 mask, then vision LLM gives a category and visible text (brand or part number), then a catalog search. SAM 3D Objects can make a rough 3D proxy. | Candidate parts list plus a placeholder | Never presented as an identified part number without a catalog hit |
| **Product link** | Allowlist only: eBay item id via Browse `getItem`, and affiliate-network products. Read the structured fields; don't scrape. | A part record with price and listing | Scraping Summit, RockAuto or Google Shopping breaks their terms; SerpApi is under legal cloud ([B](appendix-b-parts-pricing.md)) |
| **Part number** | Normalize brand and MPN, query eBay (`q=MPN`) and the affiliate feed, plus a partner dealer's Turn14 key if one is linked | Listings plus any catalog fitment, with source | Fitment shown only where a source provides it |
| **Sketch** | Vision LLM turns it into a parametric spec: "lip spoiler, 40 mm drop, full width". Blender geometry nodes build it from slot curves. | Custom fabrication preview with dimensions | Design intent only; marked "fabrication, unverified" |
| **CAD (STEP/IGES)** | opencascade.js (LGPL) or a CadQuery/FreeCAD worker tessellates it to GLB. The user picks the slot; units come from the file. | An accurately sized part | Materials are assigned by hand |
| **3D model (GLB/OBJ/FBX)** | Validate, then normalize units and orientation, then glTF-Transform. The user aligns it to a slot with a gizmo. | An attached custom part | The license is the uploader's responsibility; checked at upload |

**How parts are identified, scaled, separated, attached and edited:**

- **Identify:** the vision LLM plus catalog search, confirmed by the user.
- **Scale:** two independent methods must agree within 2%. The options are a marker, LiDAR, a cited wheelbase, or tire-size math. Otherwise the part stays `visual_only`.
- **Separate:**
  - Hero base models are separated by an artist.
  - Scans and AI meshes are only roughly split with SAM 3 masks projected onto the mesh.
  - Tripo has a paid segmentation option at $0.30–0.50.
- **Attach:** every part declares which slot type it fits (for example `wheel_*`, `bumper_front`). The slot transform positions it, and its envelope drives the visual clash check.
- **Edit:** JSON patches against the scene graph, whether typed or AI-generated, so undo, audit and pricing come free.

---

## 5. Hard cases

### An unsupported car (say a 1974 AMC Matador coupe)

1. The VIN is pre-1981, so vPIC can't decode it [test]. Try a classic decoder; DecodeThis lists 1954–1980 coverage for some makes [doc]. Store the result as "plausible".
2. With no platform model, the user gets a photo or video splat plus a generic coupe proxy, like the one in the proof of concept, scaled to a wheelbase the user enters or a cited one.
3. Parametric wheels, tires, ride height and paint still work, because the user's measured hub positions define the wheel slots.
4. The UI offers an **"Artist build"** product. Demand is counted per platform, and an artist is commissioned when enough owners pre-pay.
5. Every fitment light stays grey ("no source") instead of guessing.

### Upgraded brakes plus a swapped axle (1977 Regal with a Ford 9" rear and front big-brake kit)

1. The owner adds `car_modification` rows:
   - **Rear axle → Ford 9"**, with owner-measured flange-to-flange width and a stated bolt pattern. This invalidates `bolt_pattern_rear`, `rear_track` and `brake_rear`.
   - **Front brakes → Wilwood 11" kit** on drop spindles 831-15958, because the kit page says it won't fit factory spindles [doc, retailer page]. This invalidates `brake_front`, `ride_height_front` and `min_wheel_front`.
2. From then on, rear fitment is no longer keyed to "1977 Regal". It is keyed to the axle (housing, flange, bolt pattern) — the same key Wilwood's own kit search uses [doc].
3. Wheel checks run per axle. If the front and rear bolt patterns differ, the UI warns about staggered lug patterns. Caliper clearance compares the kit's minimum wheel size, from its datasheet, with the wheel's barrel size. A missing number gives `unknown`, never a pass.
4. Catalog listings that say "fits 1977 Regal" still show up, but their physical-fit light reads **"catalog assumes factory axle — not applicable to this car"**.

---

## 6. Two real traces (IDs passing between providers)

### Car to parts: 1977 Regal coupe

| Step | Provider and call | Data passed on | Status |
|---|---|---|---|
| 1 | User enters a 13-character VIN `4J57R7Z1xxxxx` | — | — |
| 2 | Our positional parser (Appendix A table) | division 4 = Buick, series J = Regal, body 57 = 2-door coupe, engine `R`, year 7, plant `Z` | Code meanings beyond those cited are left blank |
| 3 | NHTSA vPIC `DecodeVinValuesExtended` | none: returns "Pre-1981 Year Decode Attempt" | [test] dead end |
| 4 | DecodeThis `GET /api/v1/vins/{vin}/decode?make=buick` (paid; we only tested the web UI) | engine 350 V8, plant Fremont; confidence | [test, web UI] stored as *plausible* |
| 5 | Our `vehicle_config` row, plus `vehicle_external_id`(provider='decodethis') | internal `vehicle_id` | — |
| 6 | Wheel-Size `/search/by_model/?make=buick&model=regal&year=1977` | none: the Regal starts at 1987 | [test via public site] gap |
| 7 | Our `vehicle_spec`: bolt pattern 5x4.75 in, center bore about 70.3 mm, lug thread **conflicting** (7/16 UNF vs M12x1.5) | values, each with its source URL | reported, not verified |
| 8 | eBay Browse `item_summary/search?q=disc brake conversion&category_ids=33559&compatibility_filter=Year:1977;Make:Buick;Model:Regal` | `itemId`, `epid`, `compatibilityMatch` = EXACT/POSSIBLE, `itemAffiliateWebUrl` | Needs Buy API production approval; not run |
| 9 | Results go to `part`, `part_listing` (expires in 6 hours) and `catalog_fitment`(provider='ebay') | — | catalog claim only |
| 10 | Fit engine: wheel bolt pattern = 5x4.75 → pass; rotor diameter versus wheel barrel → unknown until the datasheet is linked | `fit_check` rows | physical |

### Part to cars: Wilwood 140-15980 front kit

| Step | Source | Result |
|---|---|---|
| 1 | Part number `140-15980` (brand Wilwood) | `part.mpn` |
| 2 | Retailer fitment table ([AccesSpeed](https://accesspeed.com/wil-140-15980-wilwood-140-15980-forged-dynalite-front-11-inch-big-brake-kit-black-fits-1970-1990-gm-abfx-body.html)) | Lists 1970–1990 GM A/B/F/X bodies including the 1977 Regal. **Prerequisite:** Wilwood drop spindles 831-15958. Price $766.55. |
| 3 | OPGI listing (search snippet only) | Said "73-76 A-body w/AFX spindle", **which conflicts on 1977** [could not verify] |
| 4 | Wilwood's own search, by year/make/model, axle flange and spindle | The authoritative route; no public API |
| 5 | Stored as two `catalog_fitment` rows with different sources, plus a prerequisite in `qualifiers` | Both kept; the conflict is shown to the user |
| 6 | Reverse lookup "which cars": every `vehicle_config` with platform = GM A-body 1973–77 **and** a `car_modification` for the drop spindle | That's how "fits" becomes physical |

**No records were invented:** the steps marked "not run" or "could not verify" are exactly where a paid key, an approval or a measurement is still needed.

---

## 7. Automated vs. needs a 3D artist, and what costs the most

| Task | Automated? |
|---|---|
| Wheels, tires, rotors and calipers from numbers; paint, clearcoat, tint, decals; ride height and camber; LOD and compression | ✅ fully |
| Splat of the user's car from a video | ✅ (capture coaching in the UI) |
| AI preview mesh from photos | ✅ (preview quality only) |
| Rough part masks in photos | ✅ SAM 3 |
| CAD/STEP to GLB | ✅ |
| **Hero base model per platform:** separate panels with hinges and pivots, glass, chrome, full interior, slots | ❌ an artist, estimated at 40–120+ hours per body [estimate, not quoted] |
| Body kits and branded wheel designs | ❌ an artist, or the manufacturer's CAD |
| Fitment data for classic and performance parts | ❌ curation plus licensing |

**Most expensive, in order:**
1. **Base-car 3D content.** Every platform is a fresh artist job.
2. **Fitment and catalog data licenses and partnerships:**
   - Auto Care VCdb is $3,150–4,410 a year and internal-use only.
   - SEMA Data and Turn14 require being a reseller or dealer.
   - Wheel-Size is $450–1,570 a year and doesn't cover classics.
3. **Legal review:** GM trademark and trade dress (Buick names, badges, likeness), marketplace model licenses that forbid extractable WebGL, and data licenses.
4. **GPU time for reconstructions.** Compute and LLM costs are small next to these.

---

## 8. Cost at 100, 1,000 and 10,000 monthly users

**Assumptions** (all labelled; replace them with real usage data):
- 30% of users upload a video splat each month, at about 15 GPU-minutes on an L4 ($0.74/hour on Modal), so about $0.19 each.
- 20% run an AI preview mesh at about $0.30 (Tripo).
- 50 AI edits per active user at $0.005 each, on a Sonnet-class model with caching.
- 1.5 GB of R2 storage per user; GLB and KTX2 delivery is free because R2 has no egress fee.

**Fixed costs:**
- Supabase Pro $25/month and Vercel Pro $20/month.
- Wheel-Size Configurator about $131/month, optional; it covers modern cars only.
- DecodeThis $49/month.

| Item / month | 100 users | 1,000 users | 10,000 users |
|---|---|---|---|
| Hosting (Supabase + Vercel, plus Supabase overage at scale) | $45 | $60 | $250 |
| R2 storage (1.5 GB × users × $0.0185) plus operations | $3 | $30 | $300 |
| Splat GPU jobs | $6 | $57 | $570 |
| AI preview meshes | $6 | $60 | $600 |
| LLM edits | $25 | $250 | $2,500 |
| Classic VIN decode (DecodeThis, $49 tier) | $49 | $49 | $199 |
| Data licenses: Wheel-Size Configurator (optional) | $0 | $131 | $131 |
| Monitoring, email and similar | $20 | $50 | $300 |
| **Variable plus infrastructure total** | **≈ $155** | **≈ $690** | **≈ $4,850** |
| Per user | $1.55 | $0.69 | $0.49 |

**One-time and step costs that dominate:**
- **Hero A-body model:** 40–120 artist hours. At an assumed $50–100/hour that is about $2k–12k per platform. These rates are not vendor quotes.
- **Legal:** trademark plus data licenses, roughly $5k–20k [estimate].
- **Auto Care VCdb, if needed:** $3,150–4,410 a year, and it still doesn't let you display the data.

**Pricing that survives these numbers:** free to look, about $12–20 a month for builders (saving, uploads, AI). If affiliate links earn a 1–3% commission (the JEGS range) on parts purchases, a $1,500 brake and wheel order earns only $15–45, so affiliate revenue is a bonus, not the business.

---

## 9. Phased build plan

| Phase | Weeks | Ship | Exit test |
|---|---|---|---|
| **0. Proof of concept (done here)** | — | [garage-poc](../../garage-poc/index.html): orbit view, cabin view, click any part, paint/finish/tint, parametric wheels and tires with tire math, ride height, brake sizes, plain-English to JSON patch, undo, three status lights per part | It runs in a browser with no server |
| **1. Demand test** | 2 | Landing page plus PoC video aimed at A-body owner forums and groups. Collect VIN year, platform, and "what would you change first". | ≥300 signups, and ≥30% from one platform family |
| **2. One hero platform** | 6–8 | Commission the 1973–77 A-body coupe base model with slots, interior and variants. Run the Blender slot-export script and the glTF-Transform pipeline. | Loads in under 3 s on a mid-range phone, 60 fps on a laptop |
| **3. Real parts** | 4 | Apply for eBay Buy API production access. Connect the Impact affiliate programs. Build our cited A-body spec table. Fit engine v1: bolt pattern, tire diameter, arch gap, rotor against barrel. | 50 real parts, each with all three status lights filled from real sources |
| **4. Your car** | 4–6 | Video upload to a gsplat SPZ, Spark viewer, marker scale, side by side with the base model | Scale error under 2% against a tape measure on 5 test cars |
| **5. AI agent** | 3 | LLM tool calls replace the rule parser; patch validation; "explain this fit" | 90% of 200 real prompts produce a valid patch |
| **6. Builds and pay** | 3 | Accounts, saved builds, share links, Stripe | 5% free-to-paid conversion among uploaders |

---

## 10. What could break the business, and how to test it cheaply first

| Risk | Why it's real | Cheap test before investing |
|---|---|---|
| **No content for most cars.** Every platform is an artist job. | A Sketchfab search for a 1977 Regal returned 0 results [test]. AI meshes are previews only. | Phase 1 survey: are 30% or more of interested users on one platform? If demand is spread across platforms, change strategy to splats plus parametric parts only. |
| **Data can't be displayed.** | VCdb is internal use only, SEMA Data is resellers only, Wheel-Size forbids redistribution, eBay Buy production access is approval-gated [terms] | Apply for eBay Buy production access now; it is free. Email Auto Care about software-provider terms. The user should send this — we didn't. |
| **Fitment liability.** Someone buys a brake kit that doesn't fit. | Catalogs conflict and carry prerequisites (the Wilwood spindle case) | Never show a green "fits" without a measured rule. Get legal review of the disclaimer copy. |
| **GM trademark and trade dress** | Car likeness is licensed in games. TurboSquid holds a GM license. | Ship with neutral names ("1973–77 A-body coupe") and user-owned scans. Get a one-hour IP lawyer review before using badges. |
| **Marketplace licenses forbid extractable WebGL** | TurboSquid and CGTrader require models that can't be extracted ([C](appendix-c-3d-scanning-ai.md)) | Only use assets we own, commission, or that are CC BY/CC0 |
| **Capture quality.** Bad phone videos give bad splats. | Lighting, reflective paint, chrome | Ten owners record a video with the in-app guide; measure the success rate |
| **Willingness to pay** | Competing photo-AI apps cost $0.99–4.99 per render or month ([D](appendix-d-pipeline-infra.md)) | A pre-sale "founding builder" tier on the landing page |
| **Vendor drift** | Amazon PA-API was retired in 2026. Sketchfab's future after Fab is uncertain. The CarQuery certificate is broken. | Keep every provider behind an adapter and store `provider` plus `fetched_at` everywhere |

---

## 11. Gaps left open (re-check before committing money)

- **Firecrawl ran out of credits partway through, leaving these unchecked:**
  - Hagerty's 1977 Regal page
  - VCdb coverage before 1981
  - terms pages for DecodeThis, Vehicle Databases, CarsXE and Auto.dev
- **Not reachable from our test environment:** the CSM.ai documentation, 3DTuning, Tire Rack and JEGS pages.
- **The factory 1977 Regal wheelbase, track and tire sizes are not cited anywhere in this memo.** The PoC uses a sample setup and says so. The 112-inch proxy wheelbase in the PoC is a placeholder; it is not a cited spec.
