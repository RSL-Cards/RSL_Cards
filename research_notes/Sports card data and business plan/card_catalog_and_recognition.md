# Card Catalog (Checklist) Sources and Card Image Recognition for RSL Cards (as of Dec 2026)

Research date: 2026-12-08. Each fact is labeled with its source. Where a page could not be fetched (403 errors on sportscardspro.com, tcdb.com, scryfall.com/docs/api, cardhedger.com/api), the fact comes from search-result snippets or secondary sources and is flagged as such. Vendor accuracy claims are marketing statements unless noted otherwise.

## Q1. Ximilar Collectibles recognition (sports cards and TCG): pricing, credits per call, accuracy, and returned fields

### Takeaway
Ximilar identifies sports cards and TCG cards in one call at 10 credits each, and slabs at 15 credits. The required Business 100K plan costs about $69/month for 100,000 credits, which works out to roughly 10,000 card IDs a month, or about $0.007 per scan. The response carries structured fields (name, year, set, card number, company, subset) plus eBay, COMC and Beckett links, with optional price stats. It has no stable catalog ID or named parallel field, and Ximilar publishes no numeric accuracy figure.

### Cited Findings
- **Pricing tiers (USD per month).** Free is $0 for 1,000 credits. Business 100K is $69, Business 300K $199 and Business 500K $329. Professional 1M is $579 and Professional 10M $3,629. EUR prices are €59 for Business 100K and €499 for Professional 1M. The price cells on the page rendered jumbled, so the tier-to-price mapping was matched by order and should be re-checked. — [Ximilar pricing](https://www.ximilar.com/pricing/)
- **Credits per call.** Sports card ID costs 10 credits and TCG ID 10. Reading and identifying a graded slab costs 15, slab grade 5, and detecting all collectible items 6. Pricing costs 10, sealed product ID 10, Magic AI 10, and identifying a card via OCR and AI 15. — [Ximilar pricing](https://www.ximilar.com/pricing/)
- **Credit expiry.** Unused monthly credits expire at the end of the month. Separately bought credit packs do not expire and are used only after the monthly supply runs out. — [Ximilar pricing](https://www.ximilar.com/pricing/)
- **Plan gate.** The collectibles identification endpoints need Business 100K or higher, so the free plan cannot be used in production. — [Ximilar docs: Collectibles Recognition](https://docs.ximilar.com/collectibles/recognition)
- **Endpoints.** `POST /v2/sport_id` and `POST /v2/tcg_id` each take up to 10 images per request, by URL or base64. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Sports fields returned.** `name`, `year`, `card_number`, `set_name`, `card_type`, `sub_set`, `company`, `subcategory`, `full_name`, and `links` to ebay.com, comc.com and beckett.com. Visual tags include Foil/Holo and Autograph. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **TCG fields returned.** `name`, `full_name`, `year`, `set`, `set_code`, `series`, `card_number`, `out_of`, `rarity`, and links to tcgplayer.com and ebay.com. Visual tags cover Foil/Holo and language. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **No catalog ID or parallel field.** No dedicated catalog ID field appears in the response; the closest are `set_code` (TCG) and `card_number`. There is no named parallel field either: foil/holo is only a visual tag, and TCG price variants appear only with `price_stats`. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Ranked alternatives.** Responses include ranked alternative matches and a `distances` array, which suggests nearest-neighbour visual search under the hood. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Price.** There is an optional `price_stats` flag and a separate Pricing call at 10 credits. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition); [Ximilar pricing](https://www.ximilar.com/pricing/); [Ximilar blog: automate pricing via API](https://www.ximilar.com/blog/how-to-automate-pricing-of-cards-comics-via-api/)
- **Coverage.** TCG covers "over 15 games", including Pokémon, Yu-Gi-Oh!, MTG, One Piece and Lorcana. Sports covers baseball, basketball, football, hockey, soccer, MMA and racing. The sports database has "several million cards" but "may not cover every set or category". Ximilar recommends the `magic_ai` fallback, which is charged only when the advanced model is used rather than a database match. Missing sets can be requested by email. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Accuracy.** The docs give no numeric accuracy. The OCR-based endpoint warns that results "may occasionally be incomplete or imprecise." Passing known attributes (category, side, set_code) is said to make predictions "faster and more accurate." — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Commercial use.** The pricing page states no commercial-use restriction; you pay for inference. — [Ximilar pricing](https://www.ximilar.com/pricing/)

### Inferences
- **Cost at RSL's scale.** At 10 credits per scan, Business 100K ($69/month) covers about 10,000 raw-card scans, or about 6,600 slab scans at 15 credits. For a pre-revenue app, that is a fixed $69/month floor, while CardSight's entry plan is cheaper (see Q2).
- **No stable key.** Without a stable catalog ID, RSL would still have to key its catalog on Ximilar's text fields (set, year, number, name). That is better than Gemini because the values come from Ximilar's database rather than free-form generation, but it is not a durable foreign key.
- **Not the T206 fix by default.** Vintage coverage such as T206 versus T205 is not documented, so a vintage test set is needed before relying on Ximilar for it.

### Gaps
- Ximilar publishes no independent or self-reported accuracy number for sports or TCG ID.
- Whether the returned card carries any persistent internal ID that could be stored is undocumented.
- Vintage coverage (pre-1980 tobacco and caramel issues such as T206) and parallel or refractor naming accuracy were not verified.
- The pricing table rendered jumbled, so the tier-to-price mapping should be confirmed on the live page.

## Q2. CardSight AI, Card Hedger image search, and other B2B card-scanner APIs in 2025–2026

### Takeaway
At least three B2B scanner APIs return a match against their own catalog. CardSight AI is the cheapest and most transparent: Free has 750 calls, Pro is $14.95 for 5,000, and Ultra is $199.95 for 100,000. It claims a 17M+ card catalog and 99.5% accuracy, unverified. CardHedge has a documented `image-match` endpoint tied to its own card_id and prices, with plans from about $49/month. Ximilar is covered in Q1. Scrydex (TCG) lists image recognition as "coming soon".

### Cited Findings
- **CardSight plans.** Free is $0 for 750 calls with a hard cap. Pro is $14.95 for 5,000 calls with $0.0030 per call overage. Premium is $74.95 for 30,000 calls ($0.0024 overage). Ultra is $199.95 for 100,000 calls ($0.00195 overage). Enterprise is custom on 6- or 12-month terms. Rate limits run from 4 to 10 requests per second. Call packs never expire. — [CardSight pricing](https://cardsight.ai/pricing)
- **CardSight free endpoints.** Card-image, collection-image and autocomplete endpoints "generally don't count toward usage". — [CardSight pricing](https://cardsight.ai/pricing)
- **CardSight coverage.** Sports covers baseball, football, basketball, hockey, MMA, soccer and wrestling. TCG covers Pokémon (including Japanese), MTG, One Piece, Disney and Marvel. The catalog is 17M+ cards, with language detection across 8 languages. — [CardSight pricing](https://cardsight.ai/pricing); [press release: Japanese Pokémon, One Piece, 8-language Magic](https://www.wboc.com/online_features/press_releases/cardsight-ai-adds-japanese-pok-mon-one-piece-and-8-language-magic-identification/article_18a89072-c3a8-5492-8a25-f3a763fd2580.html)
- **CardSight sport-by-sport rollout (2026).** Football launched alongside a new Ultra tier, then basketball, then hockey, completing the four major sports. CardSight also launched slab grade reading and real-time video-stream identification. — [football release](https://lifestyle.kbew98country.com/story/51011/cardsight-ai-launches-football-card-identification-new-ultra-tier-for-growing-apps/); [basketball release](https://lifestyle.kbew98country.com/story/78381/cardsight-ai-launches-basketball-card-identification-expanding-platform-to-three-major-sports/); [hockey release](https://lifestyle.kbew98country.com/story/119894/cardsight-ai-completes-coverage-of-all-four-major-sports-with-hockey-card-identification-launch/); [slab grade (blog repost, Apr 2026)](https://rcnamericame.blogspot.com/2026/04/cardsight-ai-deploys-full-slab-grade.html); [video streaming release](https://lifestyle.myeaglecountry.com/story/180214/cardsight-ai-launches-industry-first-real-time-video-streaming-identification-for-trading-cards/)
- **CardSight accuracy claim.** It claims 99.5% accuracy with responses under 400 ms and calls itself the "world's fastest and most capable" platform. This is self-reported with no methodology. — [CardSight pricing](https://cardsight.ai/pricing)
- **CardSight returns a card ID.** Its Node SDK has an image-identification call that returns a card ID, plus separate catalog search, pricing and marketplace methods. This comes from a search snippet; the response schema was not read directly. — [CardSight Node SDK (GitHub)](https://github.com/CardSightAI/cardsightai-sdk-node)
- **CardSight pricing history.** A Feb 2026 release listed Free at 750 calls and Starter at $14.95 for 5,000; the plan is now called Pro at the same price. A Jul 31, 2026 release mentions "transparent usage pricing". — search snippets summarized from the CardSight press releases above.
- **CardHedge endpoints.** `POST /v1/cards/card-match` resolves free text, such as an eBay listing title, to one card. `POST /v1/cards/image-match` identifies a card from a photo. The marketing page says the vision model handles raw cards, graded slabs and partial images. — [CardHedge API docs](https://api.cardhedger.com/docs) (the page body was not readable by the fetch tool, so this comes from search snippets); [CardHedge API services](https://ai.cardhedger.com/api-services)
- **CardHedge plans.** Plans start at $49/month with a 7-day trial. Rate limits are 10, 100 and 500 requests per minute for the Unlimited+API, Pro and Elite tiers, and Enterprise is uncapped. Daily uncached lookups range from 1,000 to 100,000. There is also pay-per-call from $0.01 over x402 (USDC), with no signup. — [CardHedge signup](https://ai.cardhedger.com/signup); [api.cardhedger.com](https://api.cardhedger.com/); [OpenSea x402 listing](https://opensea.io/tools/x402-bazaar/base/4003125950274702288)
- **Conflicting claim about CardHedge.** A third-party marketplace says CardHedge has no documented public API, which contradicts CardHedge's own docs. — [parse.bot listing](https://parse.bot/marketplace/4fd0be94-6358-4204-a34e-e6cf55617198/ai-cardhedger-com-api)
- **HobbyCardIndex.** It advertises card ID from a photo, prices at every grade, cert lookups and pop reports, with price queries keyed by its own card ID. This comes from a third-party MCP directory, not verified. — [mcpservers.org HobbyCardIndex](https://mcpservers.org/servers/hobbycardindex-com-developers)
- **Scrydex (TCG).** Image recognition is marked "Coming Soon". — [scrydex.com](https://scrydex.com/)
- **CardAPI.dev.** A search snippet shows pricing of Free, Starter $29, Pro $79 and Enterprise $249. Coverage and recognition ability were not verified. — [cardapi.dev pricing](https://cardapi.dev/pricing)

### Inferences
- **Cheapest drop-in candidate.** CardSight is the cheapest test of "photo in, catalog record out". Its Free tier (750 calls) allows a no-cost bake-off against Gemini on RSL's own failure cases (T206 vs T205, wrong numbers), and $14.95/month covers early production.
- **Bundled IDs and prices.** CardHedge's value is that the same card_id keys both identification and sold-price comps, which overlaps with RSL's comps feature.
- **One-vendor dependency.** All of these vendors own the catalog. Adopting one means RSL's catalog keys become that vendor's IDs, a lock-in to weigh against the misread problem.

### Gaps
- No independent accuracy evaluation was found for CardSight, CardHedge, Ximilar or HobbyCardIndex.
- The CardHedge image-match response schema, whether image-match is included in every tier, and the CardHedge redistribution terms could not be read.
- The CardSight commercial terms of service (data redistribution, caching, display of its catalog in a third-party POS) were not read.

## Q3. Catalog and checklist sources: Beckett, TCDB, SportsCardsPro/PriceCharting, CardHedge, COMC, Cardboard Connection, manufacturers, open datasets

### Takeaway
No source found offers an open, commercially licensable, API-accessible checklist for sports cards. Beckett has no public API and has sued over database copying. TCDB has no API, its terms could not be retrieved, and the scraping risk is unresolved. PriceCharting and SportsCardsPro have a paid API with stable product IDs, but the data is licensed for internal use only; showing it to app users needs a written commercial license. The practical paths are a scanner vendor's catalog (CardSight, CardHedge, Ximilar) or a negotiated PriceCharting/SportsCardsPro commercial license.

### Cited Findings
- **Beckett: no public API.** A third-party API marketplace says Beckett "does not offer a public developer API" (secondary source). — [parse.bot Beckett listing](https://parse.bot/marketplace/a8a7a2a8-3386-4e19-be30-d03816d1b597/beckett-com-api)
- **Beckett OPG.** Beckett sells its Online Price Guide and checklist data to collectors by subscription; no partner API is mentioned. — [Beckett new OPG](https://www.beckett.com/new-opg/); [Beckett non-sports price guides](https://www.beckett.com/price-guides/non-sports)
- **Beckett v. COMC.** Beckett sued COMC, alleging COMC used its access to Beckett systems to acquire Beckett's entire database. — [Sports Collectors Daily: Beckett, COMC legal tussle](https://www.sportscollectorsdaily.com/beckett-comc-now-legal-tussle/)
- **COMC's own database.** COMC has said it hopes collectors can help build a card database. — [Sports Collectors Daily](https://www.sportscollectorsdaily.com/ramblings-comc-hoping-can-help-build-card-database/)
- **Copyright in checklists.** Facts are not copyrightable; a checklist creator may own only "the selection and arrangement". This is commentary, not legal advice. — [Cardboard Connection: who owns checklists](https://www.cardboardconnection.com/law-cards-anyone-owns-checklists)
- **TCDB: no API.** A third-party listing says TCDB publishes no documented public API and is community-driven. — [parse.bot TCDB listing](https://parse.bot/marketplace/bc218db9-7d58-420a-858f-0c86440986f5/tcdb-com-api); [TCDB About Us](https://Tcdb.com/AboutUs.cfm)
- **TCDB scrapers exist.** An Apify actor sells scraped TCDB data at about $5 per 1,000 results. An open-source scraper (cardStatX) warns users to respect TCDB's robots.txt and usage policies. Neither shows that TCDB permits it. — [Apify TCDB scraper](https://apify.com/lulzasaur/tcdb-scraper); [cardStatX GitHub](https://github.com/sstockdev/cardStatX)
- **TCDB terms unread.** The TCDB terms page returned HTTP 403 to automated fetch, so its terms on scraping and commercial use were not read. — [tcdb.com/Terms.cfm](https://www.tcdb.com/Terms.cfm)
- **PriceCharting/SportsCardsPro access.** API access needs a paid subscription and token. `/api/product` looks up by ID, UPC or `q`, and `/api/products` returns the top 20 matches for a search. A full CSV export is regenerated daily for Legendary subscribers only. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- **PriceCharting fields and limits.** Fields include ID, name, console (set), release date, UPC, eBay EPID, TCGplayer ID, and graded prices in pennies. The rate limit is 1 call per second, and CSV downloads are limited to one every 10 minutes. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- **PriceCharting licensing.** The API and CSV are "licensed for internal use only". Sharing data with third parties, or making it available in an application used by others, requires a commercial license and written permission. Caching is allowed, but data must be purged when the subscription ends. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- **SportsCardsPro.** The same company runs SportsCardsPro for sports cards with the same API model: a paid subscription token, and CSV for Legendary subscribers only. Its API page returned 403, so this is from search snippets, and the subscription price was not found. — [SportsCardsPro API docs](https://sportscardspro.com/api-documentation); [SportsCardsPro FAQ](https://www.sportscardspro.com/faq)
- **CardHedge card IDs.** CardHedge exposes card IDs that key into its price endpoints (see Q2). — [CardHedge API docs](https://api.cardhedger.com/docs)
- **CollX's database size.** CollX describes its proprietary database as nearly 10M cards (2022 profile: 4.5M baseball, 4M football, 1.5M basketball) and over 20M cards including Pokémon (2023, TechCrunch). — [Technical.ly CollX profile](https://technical.ly/startups/ted-mann-collx.md); [TechCrunch, Feb 2023](https://techcrunch.com/2023/02/27/collx-raises-5-5m-to-scan-and-evaluate-value-of-trading-cards)

### Inferences
- **PriceCharting license blocks direct use.** RSL shows prices and catalog entries to dealers, so it is "an application used by others" under PriceCharting/SportsCardsPro terms and needs a commercial license, not just a subscription.
- **Scraping is the riskiest path.** Scraping Beckett or TCDB carries legal risk (the Beckett v. COMC precedent) and possible terms violations. Building on facts (player, year, set, number) is defensible in principle, but copying a curated database wholesale is not.
- **Vendor catalog as source of truth.** The most practical "authoritative catalog" for a no-revenue app is to adopt a recognition vendor's catalog IDs as the master key and stop creating catalog rows from free-text Gemini output.

### Gaps
- The SportsCardsPro subscription price and the cost of a commercial license were not found.
- No source covered whether Topps, Panini or Fanatics publish machine-readable checklists. Manufacturers typically publish PDF or spreadsheet checklists per release, but this was not verified here.
- The COMC data API, Cardboard Connection checklist licensing, and Beckett's B2B data licensing terms were not found.
- No open sports-card checklist dataset with a commercial-friendly license was found.

## Q4. Graded cards: PSA public API and the BGS, SGC and CGC cert lookups

### Takeaway
PSA is the only grader with a documented public API. It offers cert verification by cert number over OAuth, with a free cap of 100 calls/day; higher limits are paid by email request. BGS, CGC and SGC have no documented public API; their verification is web-only. GemRate is a third-party aggregator API covering certs and population across PSA, Beckett, SGC and CGC.

### Cited Findings
- **PSA API basics.** PSA's REST API returns JSON or XML, uses OAuth 2 with a password grant and a PSA account, and warns never to expose credentials in client-side code. — [PSA Public API](https://www.psacard.com/publicapi)
- **PSA scope and limits.** The API "currently offers access to Cert Verification data for single item searches by cert number". Free accounts have a daily limit of 100 calls, and higher limits are on paid plans by email request. — [PSA Public API documentation](https://www.psacard.com/publicapi/documentation) (from search snippet)
- **Population lookups.** A third-party Apify PSA pop scraper describes the same 100 calls/day free quota, with higher limits via the user's own PSA token. — [Apify PSA pop scraper](https://apify.com/lulzasaur/psa-pop-scraper/api/openapi)
- **GemRate.** It has a certificate endpoint (grader plus cert number, `x-api-key` auth) and a cert images endpoint. Its partner page cites population data across PSA, Beckett, SGC and CGC. — [GemRate docs: get a certificate](https://docs.gemrate.com/api-reference/certificates/get-a-certificate); [GemRate cert images](https://docs.gemrate.com/api-reference/certificates/get-certificate-images); [GemRate partner](https://www.gemrate.com/partner)
- **BGS, CGC and SGC.** Verification is through their websites only (beckett.com/grading, cgccards.com, gosgc.com), per a third-party guide; no documented endpoints were found. — [PreGrade cert lookup guide](https://pregradecards.com/blog/verify-graded-card-cert-lookup-all-companies-2026); [CGC cert lookup](https://www.cgccards.com/CERTLOOKUP/contact/)
- **Ximilar slab endpoint.** "Read & identify the graded slab" costs 15 credits, an image-based alternative to barcode plus API. — [Ximilar pricing](https://www.ximilar.com/pricing/)

### Inferences
- **PSA's free tier is enough to start.** At 100 calls/day it supports a small dealer, but a busy show day could exceed it, so RSL should cache cert results permanently since cert data is immutable.
- **Non-PSA slabs.** For BGS, SGC and CGC, the options are OCR of the slab label (text, then catalog match), Ximilar's slab_id, or a GemRate subscription.

### Gaps
- PSA paid-tier prices, whether population is available through the public API (versus cert only), and PSA API commercial terms were not found.
- GemRate pricing was not found.
- How CollX, Ludex and other competitors scan slab barcodes is not publicly documented.

## Q5. TCG data: TCGplayer, Scryfall, Pokémon TCG API, and similar

### Takeaway
TCGplayer (owned by eBay) is closed to new API developers. Scryfall (MTG) is free with bulk data, but it forbids paywalling its data and has rate limits. pokemontcg.io still works free, but its team is steering users to Scrydex, a paid service. TCG catalogs are far better served by open data than sports cards are.

### Cited Findings
- **TCGplayer.** "We are no longer granting new API access at this time." TCGplayer may revoke keys at its discretion. — [TCGplayer docs: getting started](https://docs.tcgplayer.com/docs/getting-started); [TCGplayer API terms](https://help.tcgplayer.com/hc/en-us/articles/360061115874-TCGplayer-API-Terms-Conditions); [TCGplayer seller blog](https://seller.tcgplayer.com/blog/building-a-more-scalable-and-secure-api-program-at-tcgplayer)
- **Scryfall terms.** You may not paywall access to Scryfall data. Mishandling data or images can lead to blocking, and the artist and source should be identifiable. — [Scryfall API docs](https://scryfall.com/docs/api) (from search snippet; the page returned 403)
- **Scryfall rate limits.** Search, named, random and collection endpoints allow 2 requests per second; other methods allow 10 per second. Bulk data files on *.scryfall.io have no rate limit and should be used for large lookups. — [Scryfall rate limits](https://scryfall.com/docs/api/rate-limits); [Scryfall card imagery](https://scryfall.com/docs/api/images)
- **pokemontcg.io and Scrydex.** Scrydex is built by the pokemontcg.io team as a paid successor. A June 2026 guide says pokemontcg.io still works free but the team is migrating users to Scrydex. — [Scrydex docs](https://scrydex.com/docs); [ScrapingBee: Pokémon card APIs 2026](https://www.scrapingbee.com/blog/pokemon-card-api/)
- **Scrydex pricing (conflicting).** One source says $29/month for 5,000 credits, then $99 and $399. Another claims a free tier. Neither was verified on Scrydex's own pricing page. — [CardGrader blog](https://cardgrader.ai/blog/pokemon-card-api); [ScrapingBee](https://www.scrapingbee.com/blog/pokemon-card-api/)
- **YGOPRODeck.** It offers a free Yu-Gi-Oh! API. — [YGOPRODeck API guide](https://ygoprodeck.com/api-guide.php)
- **TCG IDs via PriceCharting.** PriceCharting records include TCGplayer IDs, which give a cross-reference key for TCG cards. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)

### Inferences
- **Scryfall in a paid POS.** Using Scryfall data inside a paid POS is probably fine as long as the data itself is not gated behind a paywall, but this needs a careful reading of Scryfall's terms.
- **TCG IDs come cheap.** CardSight and Ximilar both return TCG matches; Ximilar links to TCGplayer.

### Gaps
- Scryfall's full terms of service (commercial use, image rehosting) were not retrieved.
- The "TCGapi" product and its terms were not researched in depth.

## Q6. How leading apps (CollX, Ludex, eBay scanner, Card Dealer Pro, Market Movers) build catalogs and recognition

### Takeaway
Little is public. CollX built a proprietary image database of 10–20M+ cards in-house; its founders came from visual-search companies (Slyce, Partium). Ludex says it uses "multiple layers of AI" to match against its own checklist database, plus a separate parallel-detection step. No independent accuracy benchmark exists. One vendor-adjacent guide estimates parallel accuracy at about 85% for Ludex and about 65% for CollX.

### Cited Findings
- **CollX origins.** CollX was founded by Ted Mann and Kostas Nasis. Mann's background is visual search (Slyce, Partium), and Nasis was his CTO at SnipSnap. — [Technical.ly: Ted Mann / CollX](https://technical.ly/startups/ted-mann-collx.md)
- **CollX scale.** Its database is described as about 10M cards (2022) and 20M+ (2023). CollX has grown into a marketplace with about $10M in annual revenue. — [Technical.ly CollX profitable](https://technical.ly/entrepreneurship/collx-trading-card-marketplace-profitable/); [TechCrunch 2023](https://techcrunch.com/2023/02/27/collx-raises-5-5m-to-scan-and-evaluate-value-of-trading-cards)
- **Ludex approach.** Ludex uses "multiple layers of AI technology to correctly identify your cards and match them to our checklist database", then "parallel detection technology" for refractors, Prizm silver, foil and so on. — [Ludex features](https://www.ludex.com/features-old)
- **Ludex image coverage.** A card can be in Ludex's checklist without a reference image yet ("the identifiable image has not yet been added"). This implies Ludex matches against reference images, not text alone. — [Ludex help: card not found](https://ludex.featurebase.app/help/articles/8001597-what-to-do-if-your-card-is-not-found)
- **Ludex failure modes.** Ludex admits confusion between Topps base, Chrome and Sapphire versions of the same card, and says lighting often causes wrong parallels. — [Ludex help: wrong card](https://ludex.featurebase.app/help/articles/5567680-what-to-do-if-ludex-returns-the-wrong-card); [Ludex blog: lighting](https://www.ludex.com/blog/trading-card-university/how-lighting-affects-trading-card-scan-accuracy-in-ludex/)
- **Parallel accuracy estimates.** Ludex is put at about 85% and CollX at about 65%. These come from a grading company's blog with no methodology. — [PreGrade 2026 guide](https://pregradecards.com/blog/scan-sports-cards-for-value-2026)
- **CardGrader.ai review.** It rates both Ludex and CollX as "Good (ID only)", but CardGrader.ai is a competitor. — [CardGrader.ai blog](https://cardgrader.ai/blog/best-ai-powered-apps-scan-value-trading-cards)
- **Ludex ratings.** About 4.7 stars from about 24K App Store ratings. — [Ludex App Store](https://apps.apple.com/us/app/id1616691213)

### Inferences
- **Common architecture.** The leading apps appear to use visual retrieval against their own reference-image catalog, with separate handling for parallels. That is the architecture RSL lacks.

### Gaps
- No public technical detail was found on the eBay scanner, Card Dealer Pro, or the Market Movers scanner, nor on which vendor, if any, powers them. None were researched successfully within the tool budget.
- No independent, methodical head-to-head accuracy test of any consumer scanner was found.

## Q7. Is "general AI model guesses, then text-match to a catalog" viable, compared with visual embedding search?

### Takeaway
The published evidence is indirect but points one way. Production card scanners (Ximilar with distances and ranked alternatives, Ludex with reference images, CardSight and CardHedge with image-match) use visual retrieval against a catalog. Research on vision LLMs shows weaknesses in fine-grained recognition. A hybrid is defensible as a fallback: an LLM or OCR read, then constrained matching against a real checklist, rejecting any card not in the catalog. Even then, look-alike variants such as T205 versus T206, or base versus Chrome, need visual comparison.

### Cited Findings
- **Embedding retrieval in research.** An arXiv paper on TCG card ID frames it as nearest-neighbour search over embeddings. Restricting candidates to a known list improves accuracy, and adding new cards needs only new reference descriptors, not retraining. — [TCG-AR, arXiv 2607.02090](https://arxiv.org/pdf/2607.02090)
- **Vision-LLM weakness.** In fine-grained hierarchical recognition, the visual encoders carry the signal but the LLM component underuses it. — [The LLM Bottleneck, arXiv 2505.24840](https://arxiv.org/pdf/2505.24840)
- **Visual versus text input.** Entity knowledge accuracy drops by up to 18% for some models when the entity is shown visually rather than as text. — [arXiv 2412.14133](https://arxiv.org/html/2412.14133)
- **Text alone falls short.** Practitioners note that identifying a card from text alone is often impossible for variant-heavy sets, and that foil and refractor finishes are hard visually. — [DEV Community: harder than OCR](https://dev.to/rizwan884_11/identifying-a-trading-card-from-a-photo-is-harder-than-ocr-55eg); [Invelocity blog](https://invelocity.app/blog/how-to-identify-trading-cards-from-photos)
- **Ximilar exposes the same design.** Its ranked alternatives and `distances` array point to embedding retrieval, and it offers an LLM fallback (`magic_ai`) only when the database does not match. — [Ximilar docs](https://docs.ximilar.com/collectibles/recognition)
- **Vendor claim.** CardSight claims 99.5% accuracy across 8,250+ sets (unverified). — [CardSight GitHub org](https://github.com/cardsightai); [CardSight pricing](https://cardsight.ai/pricing)

### Inferences
- **RSL's current design breeds misreads.** The Gemini pipeline lets a misread become a catalog entry. The minimum fix is to never create catalog rows from model output: always resolve to an existing record in an authoritative catalog, and send no-match cases to manual review.
- **A plausible low-cost design:**
  1. Run a vendor image-match (CardSight or Ximilar) for the top-k candidates with catalog IDs.
  2. Use Gemini or OCR only to re-rank or confirm the card number and year among those k.
  3. Route low-confidence results to a human pick list.
- **Why T206 vs T205 fails.** These look-alike designs are exactly where a generative guess fails. A catalog constraint (T206 has a known checklist) plus visual comparison is needed.

### Gaps
- No public head-to-head benchmark (vision LLM plus text search versus embedding search) on sports cards exists. RSL would need its own labeled test set (glare, foil, slabs, vintage) to decide; running the CardSight Free tier against its Gemini failures would be the cheapest first step.
