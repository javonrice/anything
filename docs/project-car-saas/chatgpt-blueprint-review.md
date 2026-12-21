# Review of ChatGPT's "Project car garage" blueprint (Dec 2026)

The two studies reached the same core design. The items below are what changes once both are read together. ChatGPT's vendor claims were **not re-verified** here unless this note says so.

## Where both agree
- **Rendering:** the editor renders in the browser with three.js and React Three Fiber. Blender runs only behind the scenes, in a worker or job, never during a user's request.
- **Data:** Supabase for authentication, Postgres and storage, with Stripe for billing.
- **First car:** start with one car template and parts generated from numbers. The base 3D model and artist time are the biggest cost.
- **Kept separate:** how a part looks, what a catalog claims, and what was physically checked. A change to the car, such as bigger brakes, sends the affected checks back to review.
- **Vehicle data:** NHTSA has nothing before 1981. Wheel-Size does not cover the 1977 Regal. Auto Care and SEMA licensing restrict what can be displayed.
- **AI edits:** the AI produces the same typed commands as the buttons. It never invents parts, fitment, prices or stock.

## Corrections to our memo
1. **A 1977 Regal coupe model does exist.** ChatGPT found a TurboSquid listing for $120. It has separate wheels, millimetre scale and Blender, OBJ and FBX files, but only a "shadow" interior. Our "no model exists" came from a Sketchfab-only search. The licence problem stays the same:
   - TurboSquid requires that models can't be extracted, and allows WebGL only in Unity, Unreal or Lumberyard unless approved ([Appendix C](appendix-c-3d-scanning-ai.md)).
   - GM reviews uses case by case.
   - **Next step:** ask TurboSquid in writing about browser delivery, or commission an original model. Either way, the cabin still needs an artist.
2. **Evidence states:** ChatGPT's six labels are better than our three lights: Concept, Unknown, Needs review, Conflict, Catalog match and Inspection record. Its decision order is: no record means Unknown, never incompatible; an explicit exclusion means Conflict; a missing condition means Needs review. **Adopted** in the proof of concept's build sheet.
3. **Shop inspection record:** a dated check by a shop, limited to one car and one build version, and reopened after any related change. **Add** an `inspection_record` table next to `fit_check`.

## Sources to add to our appendices (from ChatGPT; we have not verified them)
- **TireConnect fitment API:** takes an ACES `vehicle_id` or `base_vehicle_id` and returns `fitment_id` and `alternate_fitment_ids`.
- **Fitment Group:** advertises thousands of pre-1982 vehicles, which makes it a candidate for classic cars.
- **FitmentCore:** reverse search by bolt pattern and diameter.
- **Catalog vendors:** ShowMeTheParts, plan.parts and TecDoc.
- **Wheel visualizers and configurators:** AutoViz for brand wheels; Shopify Storefront, whose product media can include `Model3d`.
- **Competitors to study:** Mody 3D and ModIQ.
- **Real fitment cases:** Stock Interiors upholstery 23164 vs 23098 for bench and bucket seats. These make good fitment test cases.
- **SEMA Data v2 endpoints** (`/lookup/modelnames`, `/lookup/products`, `/lookup/vehiclesbyproduct`): our check hit the login wall, so treat these as documented by ChatGPT but unverified by us.

## Small differences
- **Blender version:** ChatGPT's local wheel test used Blender 4.3.2. Pin the current LTS, 5.2.
- **Costs:** ChatGPT's cost table covers only conversion jobs and review time. Ours adds AI edits, storage and hosting. Its artist example ($4,500 for one car plus ten wheels at $50 an hour) falls inside our $2k–12k range.
- **File storage:** ChatGPT says start with Supabase Storage and move to R2 later. That's fine; move when download volume grows, since R2 has no egress fees.

## Lovable-style experience (now in the proof of concept)
The proof of concept's loop:
1. **Prompt first:** the app opens on a prompt box ("What are we building?") and builds a first version.
2. **Chat and preview:** chat sits next to a live 3D preview.
3. **Build and Plan modes:** Build applies changes immediately. Plan proposes changes and waits for **Approve**.
4. **Versions:** every AI or manual change becomes a numbered version with **Restore**. Restoring creates a new version, so nothing is lost.
5. **Visual edit:** click a part to get its controls and its evidence state.
6. **Suggestions:** follow-up chips after each turn.
7. **Remix and Share:** Remix copies the build into a new project. Share is a stand-in that copies the build to the clipboard; in the product it becomes a link.
8. **Build sheet:** every line carries an evidence state and a next step.

AI and manual edits write to the same version history.
