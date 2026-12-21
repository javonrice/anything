# Appendix B: Parts catalogs, fitment, pricing and inventory APIs

Research date: 2026-12-21. Labels:
- **[doc]**: official documentation
- **[pricing page]**, **[terms]**: the vendor's own pricing or terms page
- **[3rd-party]**: an integrator or directory said it
- **[marketing]**: a vendor claim
- **[test]**: something we actually ran
- **[could not verify]**: not public, or the page blocked automated reading

Nothing was signed up for, bought, or contacted.

## 1977 Regal wheel baseline (published by retailers, not by GM)

| Field | Value | Confidence | Source |
|---|---|---|---|
| Bolt pattern | 5x4.75 in (5x120.65 mm) | reported, several sources agree | [martiniworks](https://martiniworks.com/car-parts/1977/buick/regal/sr), [spurverbreiterung](https://spurverbreiterung.de/en/category-168/buick-3835/regal-1-generation-1973-3878) |
| Center bore | about 70.3 mm | reported | same |
| Lug thread | **conflict**: 7/16 in UNF in most sources, but M12x1.5 at [autofiles](https://autofiles.com/wheels/buick/regal/) | conflicting | store as conflicting; owner verifies on the car |
| Wheel-Size.com coverage | `/size/buick/regal/1977/` returns 404 | [test] | https://www.wheel-size.com/size/buick/regal/1977/ |

## eBay Buy APIs

| Item | Finding |
|---|---|
| Search | `GET https://api.ebay.com/buy/browse/v1/item_summary/search?q=…&category_ids=33559&compatibility_filter=Year:1977;Make:Buick;Model:Regal` [doc](https://developer.ebay.com/develop/api/buy/browse_api/item_summary/search) |
| Compatibility rules | Cars, trucks and motorcycles only. A request needs `q`, a parts-compatibility category and at least one vehicle attribute. Results return `compatibilityMatch` (EXACT or POSSIBLE) and `compatibilityProperties`. [doc] |
| Output IDs | `itemId`, `epid`, `price`, `image`, `itemWebUrl`, `itemAffiliateWebUrl` (required to earn EPN commission) [doc] |
| Vehicle lists | Taxonomy `GET /commerce/taxonomy/v1/category_tree/{id}/get_compatibility_properties` and `…/get_compatibility_property_values` [doc](https://developer.ebay.com/api-docs/commerce/taxonomy/resources/category_tree/methods/getCompatibilityPropertyValues) |
| Auth | OAuth client-credentials token, scope `https://api.ebay.com/oauth/api_scope` [doc] |
| Limits | 5,000 calls/day by default; increases go through an Application Growth Check [doc](https://developer.ebay.com/develop/api/sell/api_call_limits) |
| Access | Buy APIs are **Limited Release**: production access is for eBay partners only, through an EPN application with no guaranteed approval [doc](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html) |
| Caching and display | Displayed listing data may be at most **6 hours** older than eBay's site; other content at most 24 hours [terms](https://developer.ebay.com/join/api-license-agreement) |
| Our test | An unauthenticated call is rejected with 403 at Akamai [test] |

## Amazon

| Item | Finding |
|---|---|
| PA-API 5 | **Retired.** Calls return 403 AccessDeniedException; the Creators API replaces it [doc](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation) |
| Creators API limits | 1 request/second and 8,640/day for the first 30 days, then scaled by shipped revenue up to 10/second. Access ends after 30 consecutive days without qualifying sales. [doc](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/api-rates) |
| Caching | Offers about 1 hour, other data about 1 day; links must not be altered [doc](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/best-programming-practices) |
| Fitment | Not in the affiliate API. Amazon's vehicle fitment data is on the seller side (SP-API) [could not verify] |

## Distributors and B2B (all need a dealer account)

| Source | Data | Evidence |
|---|---|---|
| Turn14 (`api.turn14.com`) | Items, pricing, inventory, orders, **and fitment**. Fitment IDs publish Monday and Thursday; full pull at most once a day. | [Turn14 blog](https://news.turn14.com/2026/06/16/eating-our-own-cooking-building-e-commerce-with-the-turn-14-distribution-api/) [marketing], [Convermax](https://docs.convermax.com/integrations/turn14/) [3rd-party]. Endpoint docs are behind login. |
| PartsTech | Parts search, VIN, PCdb, tires, punchout (`https://api.partstech.com/punchout/quote/create`). Partner approval; aimed at repair shops and OE parts. | [guide](https://sites.google.com/partstech.com/partstech-api/punchout-api/get-started-guide), [terms](https://partstech.com/api-agreement-terms/) |
| Wheel Pros | Wheel catalog, MSRP/MAP/cost, inventory | Approved dealers only [3rd-party](https://help.flxpoint.com/kb/automotive-parts/wheel-pros-as-a-source) |
| Keystone/LKQ, Meyer, Premier | Inventory, price and drop-ship feeds through X-Cart, Rithum, Flxpoint | [X-Cart](https://support.x-cart.com/en/collections/11408224-warehouse-distributor-integrations) [3rd-party] |

**Implication:** we cannot use these feeds ourselves without a dealer account. The workable model is a partner shop that connects its own dealer credentials. Displaying cost or MAP pricing is likely restricted by dealer agreements [could not verify].

## Retailers without a public API

| Retailer | Affiliate program | Fitment in datafeed |
|---|---|---|
| Summit Racing | impact.com ([3rd-party](https://www.affilitizer.com/programs/summitracing.com)) | could not verify |
| JEGS | Impact, 1–3% ([page](https://www.jegs.com/affiliate-program)) | could not verify |
| RockAuto | Only a Cuelinks listing ([3rd-party](https://www.cuelinks.com/campaigns/rockauto-affiliate-program)) | no |
| Classic Industries, OPGI, Ames, Year One | none found | — |

Treat affiliate datafeeds as having **no fitment** until a feed shows otherwise. Scraping these sites breaks their terms.

## Tires and wheels

| Source | Finding |
|---|---|
| Wheel-Size API | `/v2/search/by_model/`, `/search/by_tire/` ([OpenAPI](https://api.wheel-size.com/v2/openapi/)). Returns bolt pattern, center bore, thread, offset and tire sizes ([data](https://developer.wheel-size.com/api-data)). **Pricing** ([page](https://developer.wheel-size.com/)): Sandbox free (300/day, not for production), Basic $450/yr (5,000/day), Business $750/yr (30,000/day), Configurator $1,570/yr (40,000/day). Our unauthenticated call returned "Authentication parameters missing" [test]. Classic coverage is doubtful (the 404 above). |
| RideStyler | `POST https://api.ridestyler.net/Vehicle/GetDescriptions`, `/Vehicle/GetFitmentProfile`, plus a render endpoint. Enterprise sales, no public price. Claims 84,000+ vehicles. ([api](https://www.ridestyler.com/api)) |
| Tire Rack, Discount Tire | Affiliate programs exist; terms could not be read |
| Coker Tire (classic tires) | Sells through distributors; no affiliate program found ([page](https://cokertire.com/Distributors/List)) |
| Tire size math | Ours to compute, no license needed: overall diameter = rim + 2 × width × aspect / 25.4 |

## Google Shopping and SerpApi

- Google's Merchant API manages a merchant's own catalog; it is not a search API. The Content API for Shopping was shut down on 2026-08-18 ([doc](https://developers.google.com/merchant/api/overview)).
- SerpApi: `GET https://serpapi.com/search?engine=google_shopping&q=…` ([doc](https://serpapi.com/google-shopping-api)). Free for 250 searches a month, $75 for 5,000 ([pricing](https://serpapi.com/pricing)).
- **Legal risk:** Google sued SerpApi in December 2025 ([Google](https://blog.google/technology/safety-security/serpapi-lawsuit/)) and dropped the suit **without prejudice** on 2026-12-17, so it can refile ([report](https://seroundtable.com/google-drops-lawsuit-against-serpapi-42792.html)). Use it for internal research only; don't show results to users.

## Brakes and axles: where catalog fitment and physical fit split

- **Wilwood 140-15980, Forged Dynalite 11 in front kit.** A retailer's fitment table lists the 1977 Regal, but the same page says it **"WILL NOT FIT OEM FACTORY SPINDLES"** and needs Wilwood drop spindles 831-15958 ([AccesSpeed](https://accesspeed.com/wil-140-15980-wilwood-140-15980-forged-dynalite-front-11-inch-big-brake-kit-black-fits-1970-1990-gm-abfx-body.html)). OPGI reportedly lists a similar kit for "73-76" [could not verify]. Wilwood's own search is by year/make/model, axle flange and spindle ([search](https://wilwood.com/BrakeKits/BrakeKitSearch)). It announced ACES/PIES files in 2013–2015 ([press release](https://www.wilwood.com/PDF/PressReleases/pr176_wilwood_ACES_and_PIES.pdf)); current availability could not be verified.
- **SSBC rear disc conversion** is listed for 1973–77 Regal with a GM 10/12-bolt axle ([JEGS](https://www.jegs.com/i/ssbc-usa-884-w125-42-comp-s-street-kit-gm-10-12-bolt), [OPGI](https://www.opgi.com/brake-systems/disc-brakes/disc-brake-conv-ssbc-usa-64-77-a-body-rr-gm-10-12-bolt-sport-r1-sl-11-25-CH36068.html)).
- **Ford 9 in swaps.** Moser 9 in for 1973–77 GM A-body, "100% bolt in", $2,970–3,184 ([Spohn](https://spohn.net/shop/1973-1977-GM-A-Body/Drivetrain/Rear-Ends-Components/Moser-Engineering-Ford-9-Rear-End.html)). Strange HF9GAME A-body housing, $1,095 ([Strange](https://strangeengineering.net/product/ford-9-fill-drain-gm-a-body-with-ends-and-mounts.html)). Currie's A-body page covers only 1964–72 ([Currie](https://CURRIEENTERPRISES.COM/64-72-a-body-rear-ends)).
- **The lesson:** after an axle swap, the fitment key for rear brakes and wheels is no longer "1977 Regal". It becomes the axle housing, flange and bolt pattern, which is the same key Wilwood's search uses.
