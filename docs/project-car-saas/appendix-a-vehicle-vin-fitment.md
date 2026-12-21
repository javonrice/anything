# Appendix A: Vehicle identity, classic VINs and fitment databases

Research date: 2026-12-21.

Labels:
- **[doc]**: documentation
- **[pricing page]**: the vendor's published prices
- **[terms]**: license or terms text
- **[marketing]**: a vendor's own claim
- **[test]**: a call we actually ran
- **[could not verify]**: we could not confirm it

## Headline

1. **No public or industry-standard decoder handles a 1977 VIN.**
2. **Classic VIN decoding comes only from small commercial vendors, and they match patterns rather than confirm records.**
3. **The big fitment sources either don't cover the 1977 Regal or can't be shown to end users.**

## Our own live tests against NHTSA vPIC (no key needed)

| Call | Result |
|---|---|
| `GET /api/vehicles/GetModelsForMakeYear/make/buick/modelyear/1977?format=json` | `Count: 0` [test] |
| `GET …/GetModelsForMakeYear/make/buick/modelyear/1981` | 7 models, including Regal (Model_ID 1822, Make_ID 468) [test] |
| `GET /api/vehicles/DecodeVinValuesExtended/<13-char 1977 VIN>?format=json&modelyear=1977` | `"ERROR: Invalid Year Submitted – Pre-1981 Year Decode Attempt"` [test] |
| `GET …/DecodeVin/<13-char VIN>` without a model year | Error codes 6, 7, 11 and 400: "Incomplete VIN… Incorrect Model Year" [test] |

vPIC's own FAQ says "Prior to 1980 we do not have data in vPIC" ([FAQ](https://vpic.nhtsa.dot.gov/api/home/index/faq)). It is free, needs no registration, and handles about 1,000–2,000 requests per minute. **Use it only for cars from 1981 on.**

## 1977 Buick VIN layout (13 characters)

| Position | Meaning | Example `4J57R7Z1xxxxx` |
|---|---|---|
| 1 | GM division (4 = Buick) | 4 |
| 2 | Series (J = Regal) | J |
| 3–4 | Body style (57 = 2-door Colonnade hardtop coupe) | 57 |
| 5 | Engine code | R |
| 6 | Model year, last digit | 7 |
| 7 | Assembly plant | Z (Fremont, CA, per the decoder) |
| 8–13 | Sequence number | masked here |

Sources for the layout:
- A real VIN posted publicly online, decoded by DecodeThis as a 350 CID V8 built at Fremont. DecodeThis cites "GM Passenger VIN System cards; Flory, American Cars" ([decodethis](https://decodethis.com/web/classics)) [test].
- A repair-manual page states that "Fifth character of VIN … is the engine code letter" and gives the 231 two-barrel V6 as code `C`. We read this on an unofficial mirror. [doc, unofficial]

We found no official GM document online. Engine codes other than `C` are deliberately left out until we have a sourced table.

**Trap:** DecodeThis also "decoded" a VIN we made up, at 95% confidence [test]. A decode only means the VIN is *plausible*. It does not prove the car exists, and it says nothing about options, brakes or axle.

## Classic VIN decoders

| | DecodeThis | Vehicle Databases | Hagerty |
|---|---|---|---|
| Endpoint | `GET https://decodethis.com/api/v1/vins/{vin}/decode`, with `make` to break ties on classic VINs; Bearer auth ([docs](https://decodethis.com/web/api-docs)) | Classic VIN decoder takes a 5–14 character VIN. Exact path not public ([page](https://vehicledatabases.com/api/classic-vin-decoder)) | Web lookup only; no API found |
| Coverage | Buick 1954–1980, 144 models. The same page also lists Buick as "seeking patterns" | "Pre-1981, all US makes" [marketing] | Pre-1981 [marketing] |
| Price | Free tier 100/month with ads; $49/month for 30k; $99 adds pattern data ([plans](https://decodethis.com/web/subscription/plans)) | Testing $50 for 200 credits; monthly $100–2,500 ([pricing](https://vehicledatabases.com/pricing)) | Membership |
| Cache and display terms | not found | not found | — |

## Year, make and model APIs

| API | Coverage for 1977 | Price and terms |
|---|---|---|
| CarAPI | Year/make/model/submodel 1900–2027, but trims, specs and VIN only from 1990. The keyless demo returned nothing for 1977 [test]. | $199–299/year. "Caching data is permitted." ([pricing](https://carapi.app/pricing)) |
| Auto.dev | VIN products assume 17-character VINs | Free 1k/month; $299/month plus per-call fees ([pricing](https://www.auto.dev/pricing)) |
| CarsXE | not verified | $69–299/month, credit-based ([pricing](https://carsxe.com/pricing)) |
| CarQuery | Connection failed from our test environment. The other agent found its HTTPS certificate doesn't match the host. | Treat as unreliable |

## Auto Care Association: ACES, PIES, VCdb, PCdb, Qdb

- **Price:** Light-duty VCdb is $3,150 a year for members or $4,410 for non-members, at the under-$1M revenue level. Formats include JSON/API, SQL and Access ([subscriptions](https://www.autocare.org/data-standards/subscriptions)).
- **License:** the standard license allows "Internal Business Use by Authorized Users only" and defines third parties as "including clients, end users" ([license PDF](https://www.autocare.org/docs/default-source/data-standards/technology-license-agreement_02282025.pdf)). **We can't show VCdb data in a consumer app under the standard license.** Software-provider terms aren't public; you have to email them.
- **What it isn't:** the FAQ says the VCdb doesn't tell you what your parts fit. That comes from each brand's ACES files.
- **How an ACES record is built:** BaseVehicle (year, make, model), plus optional SubModel and EngineBase, plus position and Qdb qualifiers, plus a PCdb part type. We know this from industry practice; the subscription pages don't confirm it.
- **Is there a 1977 Regal BaseVehicle ID?** Could not verify; it sits behind the subscription.

## SEMA Data

- Only **approved resellers** can use it, "for the purpose of marketing and selling" a brand's products. Each brand must give consent, and the data stays the manufacturer's property ([resellers](https://www.semadata.org/resellers), [registration](https://apps.semadata.org/ResellerRegistration)).
- It provides **no 3D or CAD files**.
- The API docs are behind a login [test]. Prices are not public.
- **Fit for us:** possible only if we also sell, or link to the sale of, those brands' products.

## Wheel-Size API v2

- Endpoints such as `/search/by_model/?make=&model=&year=&region=usdm` take a `user_key` query parameter ([swagger](https://api.wheel-size.com/v2/swagger/)).
- Results include `tire_alpha_numeric`, which covers old letter sizes like `GR70-15`.
- Terms: no redistribution, calls must be started by a human, no competing site ([ToS](https://api-demo.wheel-size.com/api-tos/)).
- **The public Regal pages start at 1987 [test], so the 1977 Regal is not covered.** Pricing is in Appendix B.

## Valuation

Hagerty has no public API. Vehicle Databases, CarsXE and Auto.dev sell valuation calls, but none has been verified for classics.

## Open dimension data

- **Wikidata:** the Buick Regal entry (Q1002872) is model-level only, with no wheelbase [test].
- **Lug thread:** a retailer says 7/16 UNF and another says M12x1.5, so the sources conflict.
- **Plan:** build our own A-body spec table from factory service manuals and owner measurements, with a citation on every value.
