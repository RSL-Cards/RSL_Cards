# Sold-price ("comps") data sources for sports cards and TCG: options for RSL Cards (as of Dec 2026)

Research date: 2026-12-08. Many of the most detailed pages on this topic are written by vendors who sell eBay-sold APIs (CompsAPI, CompSniper, SoldComps, SellerComps, CardsAI). Their claims about competitors are self-interested and are labelled as such. Prices were read from live pages in Dec 2026 unless a date is given.

## 1. eBay official APIs: Marketplace Insights, and what happened to Finding API findCompletedItems

### Takeaway
eBay has no sold-data API that a small, pre-revenue developer can realistically get in 2026. findCompletedItems was shut down with the whole Finding API in February 2025. Marketplace Insights is a Limited Release API for approved partners only, and per third parties new applications are routinely declined. The Browse API, which RSL already uses, returns active listings only.

### Cited Findings
- eBay staff (developer_support, "eBay Staff" badge): "Marketplace Insights API is a (Limited Release) API available only to select developers approved by business units." Staff point to the "Production access process" and give no self-serve path. The post is undated on the page. — [eBay Community: Add scope buy.marketplace.insights](https://community.ebay.com/forum/browse-57957/topic/add-scope-buymarketplaceinsights-467737/)
- A non-staff community member says applicants must enroll in the eBay Partner Network and explain how the use case brings business to eBay. They also say eBay will not approve an application that only wants to compare prices. This is not an eBay statement. — [same thread](https://community.ebay.com/forum/browse-57957/topic/add-scope-buymarketplaceinsights-467737/)
- eBay's Buy API requirements page says: "The use of eBay's Buy APIs in production is intended for eBay partners only"; "You must apply for production access through the eBay Partner Network"; approval depends on the "proposed business model"; and "There is no guarantee that your application ... will be approved." Many Buy APIs are "Limited Release." Marketplace Insights is not listed on that page. — [eBay Buy API requirements](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html)
- Marketplace Insights needs the `buy.marketplace.insights` OAuth scope, which needs an Application Growth Check and business approval. It returns about 90 days of sales, up to 200 results per page and 10,000 per search. Even approved partners may get only some categories. (Vendor-sourced; one vendor quotes eBay docs as "restricted and not open to new users at this time", which I could not confirm on eBay's own page.) — [SoldComps.io blog](https://www.soldcomps.io/blog/ebay-marketplace-insights-api-access); [SellerComps blog](https://sellercomps.com/blog/ebay-marketplace-insights-api-alternatives)
- CompsAPI, a competitor, says "eBay retired findCompletedItems and closed the Marketplace Insights API to new applicants," and that "new applications are routinely declined." — [CompsAPI alternatives (Nov/Dec 2026)](https://compsapi.com/alternatives)
- An eBay developer forum notice said the Finding API calls would be decommissioned on Feb 5, 2025. Other sources give Feb 4, 2025, with the Shopping API retired at the same time. eBay also says it does not support "data mining" to build historical pricing. — [SerpApi/eBay forum summary](https://community.ebay.com/t5/eBay-APIs-Talk-to-your-fellow/findCompletedItems-does-not-work/td-p/34819558); [SellerComps/SoldComps blogs](https://www.soldcomps.io/blog/ebay-marketplace-insights-api-access)
- The Browse API has no sold filter, no completed filter, and no way to reach ended items. — [DEV: eBay sold listings API in 2026](https://dev.to/trawl/ebay-sold-listings-api-in-2026-findcompleteditems-is-gone-heres-what-still-works-2407)
- Terapeak (Seller Hub Product Research) shows up to 3 years of sold data, but only as a browser tool with no API and no bulk export. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- eBay developer program membership is free, and the free tier gives "5,000 API calls per day" (general, not Marketplace Insights). Signing up requires accepting the eBay API License Agreement. — [eBay developer program page](https://developer.ebay.com/api-docs/buy/marketplace-insights/static/overview.html) (this URL served the generic program page when fetched)

### Inferences
- RSL Cards is a pre-revenue iPhone POS app whose use case is price comparison. It has no affiliate or checkout flow that sends buyers to eBay, so a Marketplace Insights application is very unlikely to succeed. Even if approved, it would give only 90 days of data and possibly limited categories. It is worth one application attempt through eBay Partner Network, at no cost, but RSL should not plan around it.
- The only official eBay source RSL can count on is the Browse API, for active asking prices.

### Gaps
- I could not open the current Marketplace Insights overview page text with its exact "closed to new users" wording. The fetched URL returned the generic developer-program page.
- I could not find any documented case in 2025–2026 of a small developer being granted Marketplace Insights.
- I did not review the eBay API License Agreement for clauses on combining Browse API data with scraped sold data in the same UI. This should be checked before shipping.

## 2. Hobby data platforms and marketplaces: who offers a B2B or data API, and at what price

### Takeaway
Of the big hobby brands, only PriceCharting/SportsCardsPro and Card Hedge sell self-serve API access. PriceCharting's licence requires written permission to show its data in an app used by others. Card Hedge is the only hobby-native vendor with documented, self-serve, multi-marketplace sold comps (raw and graded, sports and TCG) through an API, from about $49/mo. Card Ladder, Market Movers, 130point, Alt, Fanatics Collect, Goldin, Beckett, CollX and Ludex publish no public data API. Their data reaches developers only through unofficial scrapers or wrappers. The TCGplayer and Cardmarket APIs are closed to new applicants.

### Cited Findings

**PriceCharting / SportsCardsPro (sister sites)**
- PriceCharting API: "You must have a paid subscription to access the API." The token is on the Subscriptions page. Rate limit is 1 call per second, and exceeding it can get calls blocked and permissions revoked. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- PriceCharting tiers: Free (no API), Collector $6/mo or $59/yr (no API), Legendary $49/mo ("Full access" API plus full price-list CSVs). — [PriceCharting Pro pricing](https://www.pricecharting.com/pricecharting-pro?f=api)
- Card-specific fields: ungraded price, grade 7/7.5, grade 9, CGC 10, and PSA 10 (mapped oddly to `manual-only-price`), plus BGS 9.5. The API returns a current guide price only: "Historic prices and historic sales are not supported," apart from a yearly `sales-volume` count. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- Licence: data is "licensed for internal use only." Making it available "in an app or service used by others" needs a commercial licence and written permission, with attribution preferred. Cached data must be purged when the subscription ends. — [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- SportsCardsPro returns an ungraded price plus grade 7, 8, 9, BGS 9.5 and PSA 10 prices and yearly sales volume, looked up by product ID or text search. A paid subscription includes an API token. Full-set CSVs go to Retailer subscribers and regenerate every 24 h. — [CardsAI: Best sports card APIs (Oct 10, 2026, vendor)](https://www.cardsaiapp.com/blog/best-sports-card-apis)
- A developer note describes SportsCardsPro as "paid-only, with a hard 1 req/sec ceiling and account-suspension risk." — [GitHub CardStorm PR #27](https://github.com/CardStormedge/cardstorm/pull/27)
- SportsCardsPro's API documentation page returned HTTP 403 to my fetch, so its exact tier price and licence text are unverified. — [sportscardspro.com/api-documentation](https://www.sportscardspro.com/api-documentation)

**Card Hedge (CardHedger)**
- Official API at api.cardhedger.com covers search, identification, pricing, comps, card-details and card-fmv endpoints. It covers 44+ categories, including baseball, basketball, football, Pokémon, MTG, Yu-Gi-Oh! and One Piece, and recognises PSA, BGS, SGC and CGC slabs. Authentication uses an `X-API-Key` header, and there is an MCP server. — [Card Hedge API](https://api.cardhedger.com/); [Card Hedge API docs](https://api.cardhedger.com/docs)
- Pricing: "flexible API plans starting at $49/month" with a 7-day free trial. App-only billing is $14.99/mo, $49.99 per 6 months or $99.99/yr. Doc tiers are "Unlimited + API", "API Pro", "API Elite" and Enterprise, with figures of 5,000 and 50,000 shown for the API tiers; I could not tell what those figures measure. Price-update webhooks are Enterprise-only. — [Card Hedge sign-up](https://ai.cardhedger.com/signup); [Card Hedge API docs](https://api.cardhedger.com/docs)
- Pay-per-call option: 24–29 "agent" endpoints from $0.01 per call (comps about $0.02), paid in USDC on Base over x402 with no key. — [Card Hedge API](https://api.cardhedger.com/); [OpenSea x402 listing](https://opensea.io/tools/x402-bazaar/base/3458070786907936810)
- Scale claims are inconsistent: "3.5M+ cards analyzed" with "400M+ indexed sales" from eBay, Fanatics and others in one place, and "40M+ weekly sales" on the API home page. — [Card Hedge API](https://api.cardhedger.com/)
- A February 2025 article listed a single $14.99/mo or $149.99/yr tier, so pricing has changed since then. — [Cardvestr competitive analysis (Feb 11, 2025)](https://cardvestr.com/2025/02/11/competitive-analysis-of-card-ladder-card-hedge-and-market-movers-app/)
- The api-services page returned 403 to my fetch, so I could not read the commercial display or licence terms. — [ai.cardhedger.com/api-services](https://ai.cardhedger.com/api-services)

**Card Ladder** (Ladder Studios, Inc.)
- Pro costs $20/mo or $200/yr from Feb 1, 2025, up from $15/$150. — [Card Ladder pricing](https://www.cardladder.com/pricing)
- Pro includes "full all-time sales history from every marketplace," with sales sources including PWCC/Fanatics, eBay and MySlabs. A directory says the database covers every public sale back to 2000. — [App Store listing](https://apps.apple.com/us/app/card-ladder/id1541535971); [AlternativeTo](https://alternativeto.net/software/card-ladder/about)
- No public developer API. Third parties (ReefAPI, Parse, an Apify actor) wrap it without an official agreement. — [Parse Card Ladder API](https://parse.bot/marketplace/5554022d-8a04-46d0-b2c5-56f3b5abcea2/cardladder-com-api); [ReefAPI](https://reefapi.com/cardladder-api)
- Claims of enterprise API access exist but have no detail (weak evidence). — [Consignr](https://consignr.com/blog/top-trading-card-platforms)

**Market Movers (Sports Card Investor)**
- No public API. An Apify actor reads the app's own "anonymous tRPC API" with no key, and says prices are aggregated from eBay, Goldin and other auction houses. — [Apify Market Movers scraper](https://apify.com/rl1987/marketmovers-api-scraper)
- Premium was cited at $7.99/mo in mid-2026 (vendor blog, unverified). — [PreGradeCards (Jun 2026)](https://pregradecards.com/blog/card-price-data-sources-compared-2026)

**130point**
- Free website with no official API. It is known for surfacing eBay "Best Offer accepted" prices. A third-party Parse wrapper claims sold data across 6 marketplaces, including eBay, Goldin and Heritage. — [Parse 130point API](https://parse.bot/marketplace/e3b4a6b9-14b1-42bf-ae20-efd1b5728bdc/130point-com-api); [PreGradeCards](https://pregradecards.com/blog/card-price-data-sources-compared-2026)

**Fanatics Collect (formerly PWCC), Goldin, Alt**
- No public developer API for Fanatics Collect sales data, per vendor pages. Aggregators say they hold about 5.5M Fanatics Collect/PWCC sales back to 2008, with cert numbers, grade and buyer's premium included. — [CompSniper Fanatics Collect API](https://compsniper.com/fanatics-collect-api); [SellerComps Fanatics Collect API](https://sellercomps.com/fanatics-collect-api)
- Goldin data reaches developers only through aggregators. Price basis varies (hammer vs. total paid), Goldin rows lack cert numbers, and Goldin's buyer's premium is cited at 22%. — [CompsAPI Goldin](https://compsapi.com/marketplaces/goldin); [Sports Collectors Daily](https://www.sportscollectorsdaily.com/sports-card-single-sales-on-ebay-hit-1-36-billion-in-first-half-of-2026/)
- I found no official Alt API. Only an Apify "ALT Sold" scraper exists. — [Apify ALT Sold Scraper](https://apify.com/crawloop/alt-sold-scraper)

**PSA (APR and Public API)**
- The PSA Public API exists (cert lookup via GetByCertNumber). Free accounts get 100 calls/day, and higher limits need a paid plan arranged by email. I could not confirm an Auction Prices Realized endpoint. — [PSA Public API docs](https://www.psacard.com/publicapi/documentation)
- APR data is available through Apify scrapers (sale price, date, auction house, grade, cert). — [Apify PSA APR scraper](https://apify.com/jungle_synthesizer/psa-auction-prices-realized-scraper)

**Beckett, CollX, Ludex**
- I found no official data API or licence terms for any of the three. Beckett data appears only through scrapers (Apify, from $10 per 1,000 results) and a Parse wrapper. Ludex and CollX are consumer apps: Ludex costs $4.99, $9.99 or $24.99/mo, and CollX Pro is $9.99/mo or $99.99/yr. — [Apify Beckett scraper](https://apify.com/lulzasaur/beckett-scraper/api); [PreGradeCards CollX vs Ludex](https://pregradecards.com/blog/collx-vs-ludex-vs-card-ladder-vs-pregradecards-2026)

**Other card-data APIs found (vendor-reported, Oct 2026)**
- Hobby Card Index: Enterprise plan $49.99/mo or $499.99/yr. Limits are 1 req/s per key and up to 100,000 requests/day. Covers 16M+ card records and 22M+ prices across sports, Pokémon and Yu-Gi-Oh, with raw, PSA 10/9/8, BGS 9.5/10, CGC 10 and SGC 10 fields. The Enterprise key is for "internal use"; public display or a paid product needs a separate Commercial Data License. — [CardsAI (Oct 10, 2026)](https://www.cardsaiapp.com/blog/best-sports-card-apis)
- CardSight AI: free tier of 750 calls/mo, Starter $14.95/mo for 5,000 calls, Ultra $199.95/mo for 100,000 calls. Covers 7.5M+ cards (four US sports plus soccer), raw and slabs, completed-sales pricing, history and pop reports. CardsAI is a vendor of its own; CardSight's licence terms were not stated. — [CardsAI (Oct 10, 2026)](https://www.cardsaiapp.com/blog/best-sports-card-apis)

**TCG: TCGplayer and Cardmarket**
- TCGplayer (owned by eBay): "We are no longer granting new API access at this time." Keys can be revoked at any time, and access is at TCGplayer's sole discretion. — [TCGplayer Getting Started](https://docs.tcgplayer.com/docs/getting-started); [TCGplayer API Terms](https://help.tcgplayer.com/hc/en-us/articles/360061115874)
- Cardmarket (EU-focused): "currently, we are not accepting applications for access to the Cardmarket API." The daily price-guide and product-catalogue files are downloadable by all users on the website. — [Cardmarket help](https://help.cardmarket.com/en/cardmarket-api); [Cardmarket news](https://news.cardmarket.com/en/FoW/adding-non-singles-and-accessories-to-the-price-guide)

### Inferences
- For a paid app that shows prices to dealers, PriceCharting/SportsCardsPro and Hobby Card Index both require a separate commercial licence beyond the $49–50/mo key. Budget for negotiation, or treat these as internal-reference only.
- Card Hedge is the closest fit to "raw + graded, sports + TCG, multi-marketplace, self-serve" and is the strongest candidate to complement or replace MySlabs for graded comps. Its display licence terms must be confirmed in writing before launch.
- Card Ladder, Market Movers and 130point data used through unofficial wrappers carries high terms-of-service risk and the risk of breaking without warning. It is not suitable for a commercial product.
- TCG sold data for US prices has no open official API. Card Hedge's TCG coverage and eBay-sold resellers are the practical routes.

### Gaps
- I could not confirm SportsCardsPro's own API price or licence text (403). It is probably similar to PriceCharting's ($49/mo Legendary-equivalent, internal-use licence), but that is unverified.
- Card Hedge per-tier call quotas and licence terms are unverified (api-services page returned 403).
- No details on Beckett data licensing, Goldin, Alt or Fanatics B2B data deals. These would need direct contact.
- I did not research MySlabs API terms (already in use).
- Company age and reliability history were not found for Card Hedge, Hobby Card Index, CardSight, or most eBay-sold resellers.

## 3. eBay-sold resellers and alternatives (sold-comps.com, Apify, SerpApi, RapidAPI and similar): cost and legal or terms risk

### Takeaway
Several sold-comps API resellers now sell eBay sold data at roughly $9 for 2,000, $29 for 10,000 and $79 for 50,000 requests, with 90 days to about 3 years of history. SerpApi dropped sold/completed support. Apify actors bill per row (about $1.50–$3.40 per 1,000 sold rows), which costs more per lookup when each lookup returns dozens of rows. All of these scrape eBay. eBay's User Agreement bans unauthorised scrapers, and the February 2026 update names AI and LLM bots explicitly. The legal exposure falls mainly on the scraper, but the supply risk falls on RSL: blocking or a sign-in wall can break a vendor overnight.

### Cited Findings

**sold-comps.com (RSL's current vendor)**
- Plans per month: Basic $0 for 100 requests; Starter $9 for 2,000; Growth $29 for 10,000; Scale $79 for 50,000 (all at 60 req/min); $129 for 100k, $179 for 150k, $299 for 250k and $549 for 500k (120 req/min); $699 for 1M and $999 for 2M (240 req/min). Over-quota requests are blocked until the next cycle. — [sold-comps.com](https://sold-comps.com/)
- History is up to 90 days per search. It covers 8 eBay sites (US, UK, DE, FR, IT, ES, CA, AU) and returns up to 240 results per request. Fields include title, sold price, shipping, currency, sold date, condition, URL, item ID and seller info. — [sold-comps.com](https://sold-comps.com/)
- "Every request fetches data in real time directly from eBay. Nothing is cached." The company updates parsers when eBay changes its HTML, which implies it scrapes eBay pages. The site says "Every plan — including free — permits commercial use" and that it is "Not affiliated with the marketplaces it supports." — [sold-comps.com](https://sold-comps.com/)
- A credits option of $3 per 1,000 requests is also reported. — [CompsAPI alternatives](https://compsapi.com/alternatives)

**Competing eBay-sold APIs (from a competitor's comparison, Nov/Dec 2026)**
- CompsAPI: free 100 requests; $9 for 5,000; $29 for 25,000; $79 for 100,000; $199 for 300,000; $999 for 2M. Claims 1,095 days of history on all plans. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- CompSniper: free 100; $9 for 2,000; $29 for 10,000; $79 for 50,000; $129 for 100k; up to $2,699 for 4M. Up to 3 years of history. — [CompsAPI alternatives](https://compsapi.com/alternatives); [compsniper.com/alternatives](https://compsniper.com/alternatives)
- SoldComps.io: $10 for 50k credits, $39 for 300k, $99 for 850k. Each search costs 20 credits plus 1 per sale returned. About 90 days of history. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- ebaysoldlistingsapi.com: $9.99 for 3,000; $29.99 for 15,000; $59.99 for 40,000; $129.99 for 100,000; "Unlimited" $299 at 120/min. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- Trawl: $20 for 3,000 credits up to $250 for 200,000. Soldgraph: $9 for 2,000 up to $149 for 100,000. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- SellerComps also covers Fanatics Collect (about 5.5M sales back to 2008), Goldin, Pristine and PSA, plus eBay. Free tier is 100 requests/mo. — [SellerComps Fanatics Collect API](https://sellercomps.com/fanatics-collect-api)

**Apify actors (eBay sold)**
- Prices per 1,000 sold rows: DataSteady from $1.49; cmfapps $1.50; Tagada $1.75; alextyt $2.50; yumitori $2.99; santamaria $3.00; Parsebird $3.40 ($2.40 on the Gold tier); brilliant_gum $20. Most bill only for returned results. — [Apify DataSteady](https://apify.com/datasteady/ebay-sold-listings); [Apify tagadanar](https://apify.com/tagadanar/ebay-sold-comps); [Apify alextyt](https://apify.com/alextyt/ebay-sold-listings-scraper); [Apify parsebird](https://apify.com/parsebird/ebay-sold-listings-scraper); [Apify yumitori](https://apify.com/yumitori/ebay-sold-items-scraper)
- Apify sold data covers about 90 days, and raw-sales APIs leave the cleaning to the developer. — [CompsAPI alternatives](https://compsapi.com/alternatives); [DEV: soldcomps](https://dev.to/soldcomps/ebay-sold-listings-api-in-2026-replacements-for-findcompleteditems-compared-3pa9)

**SerpApi**
- The eBay Search API says "The `Sold` and `Complete` options are deprecated and no longer supported." One summary says SerpApi attributed this to eBay showing sold listings only to signed-in users. A comparison dates the deprecation to Sept 28 (year implied 2025 or 2026; unverified). — [SerpApi eBay Search API](https://serpapi.com/ebay-search-api); [DEV: trawl](https://dev.to/trawl/ebay-sold-listings-api-in-2026-findcompleteditems-is-gone-heres-what-still-works-2407)
- A vendor claims eBay began requiring sign-in to view sold or completed results on July 22, 2026, across all marketplaces. I could not confirm this from eBay sources, and the cited page did not contain the claim when fetched. — [OpenWebNinja blog](https://www.openwebninja.com/blog/how-to-get-ebay-sold-and-completed-listings)

**Zyla and RapidAPI**
- sold-comps.com is also listed on Apify and RapidAPI. — [sold-comps.com](https://sold-comps.com/)
- I did not find specific Zyla eBay-sold pricing (see Gaps).

**Legal and terms risk**
- eBay User Agreement update posted Jan 20, 2026, effective Feb 20, 2026: the existing ban on robots, spiders, scrapers and automated data gathering now explicitly covers "buy-for-me agents, LLM-driven bots," with access only by eBay's prior express permission. eBay also added AI agents to robots.txt. — [Value Added Resource](https://valueaddedresource.net/ebay-bans-ai-agents-updates-arbitration-user-agreement-feb-2026/); [The Register (Jan 22, 2026)](https://www.theregister.com/2026/01/22/ebay_updates_legalese_to_ban/); [EcommerceBytes](https://www.ecommercebytes.com/2026/01/21/ebay-bans-ai-shopping-agents-updates-arbitration-provision/)
- Precedent: in *eBay v. Bidder's Edge* (2000), eBay won a preliminary injunction against an auction aggregator's crawler on a trespass-to-chattels theory, after a demand letter and blocking 169 IPs. The case's precedential value fell after *Intel v. Hamidi*. Courts now weigh whether scrapers bypassed technical barriers such as robots.txt, CAPTCHAs or IP blocks. — [Wikipedia: eBay v. Bidder's Edge](https://en.wikipedia.com/wiki/EBay_v._Bidder%27s_Edge)
- I found no reported 2024–2026 eBay lawsuit against a sold-comps reseller or its customers. — (search: no result found)
- TCGplayer's docs warn against working around API closure by scraping. Vendor guides note that public display or a paid product can need a separate commercial licence. — [CardGrader TCGplayer alternatives](https://cardgrader.ai/blog/tcgplayer-api-alternatives); [CardsAI](https://www.cardsaiapp.com/blog/best-sports-card-apis)

### Inferences
- Contract (User Agreement) liability falls mainly on whoever accesses eBay, which is the reseller. RSL is a downstream customer and is not itself agreeing to eBay's terms by calling sold-comps.com. RSL does have a direct eBay relationship through its Browse API keys and the API License Agreement, which eBay could use against it (for example by revoking keys) if it saw RSL as benefiting from scraping. This is an inference, not legal advice; get it checked.
- Sold prices are facts and generally not copyrightable in the US. The main exposure is therefore contractual or technical (vendor shutdown, blocking), not copyright. This is a general legal principle, not sourced here. Avoid displaying eBay listing photos or seller descriptions pulled from scraped data.
- If eBay's reported sign-in wall for sold results holds, resellers must scrape with logged-in accounts. That is a clearer User Agreement breach and easier for eBay to detect and ban, which raises supply risk for every eBay-sold reseller at once. This argues for a non-eBay-scrape backup (for example Card Hedge, or MySlabs and auction-house aggregators for graded).
- Apify's per-row billing makes it expensive per lookup. At about 50 rows per lookup and $1.50–$3.40 per 1,000 rows, a lookup costs about $0.075–$0.17, versus about $0.0016–$0.0045 per request at the resellers. Apify is only competitive when RSL needs a few rows per lookup.
- SoldComps.io's credit model (20 + 1 per sale) works out to about $0.008 per search at 50 sales, between the resellers and Apify.

### Gaps
- Zyla API Hub eBay-sold pricing, specific RapidAPI listings, and SerpApi pricing were not found.
- Whether sold-comps.com (by "SoldComps") and SoldComps.io are the same company is unclear. CompsAPI lists them separately.
- I did not read sold-comps.com's Terms page for redistribution, indemnity or uptime language.
- Uptime and reliability track records and company age for any reseller were not found.
- I could not confirm the reported eBay sign-in wall for sold listings in eBay's own announcements.

## 4. Best coverage per dollar for a startup, and a two-source (primary + backup) cost at about 2,000, 10,000 and 50,000 lookups per month

### Takeaway
For raw cards, an eBay-sold reseller is by far the cheapest per lookup at $9, $29 or $79/mo for 2k, 10k or 50k requests. CompsAPI claims more volume and a longer history for the same price. For graded slabs and cross-marketplace comps, Card Hedge (from $49/mo, sports and TCG) is the strongest documented self-serve option, and it also works as a backup that does not depend on scraping eBay. A sensible stack is an eBay-sold reseller as primary, with a second reseller or Card Hedge as backup. It costs roughly $18–58/mo at 2k, $38–78/mo at 10k, and $128–158/mo or more at 50k, before any caching savings.

### Cited Findings (prices used in the scenarios)
- sold-comps.com: $9 for 2,000, $29 for 10,000, $79 for 50,000; 90-day window. — [sold-comps.com](https://sold-comps.com/)
- CompsAPI: $9 for 5,000, $29 for 25,000, $79 for 100,000; 1,095-day history (self-reported). — [CompsAPI alternatives](https://compsapi.com/alternatives)
- CompSniper: $9 for 2,000, $29 for 10,000, $79 for 50,000; up to 3 years. — [CompsAPI alternatives](https://compsapi.com/alternatives)
- Card Hedge: API plans from $49/mo (quotas unverified); pay-per-call from $0.01–$0.02. — [Card Hedge sign-up](https://ai.cardhedger.com/signup); [Card Hedge API](https://api.cardhedger.com/)
- PriceCharting Legendary: $49/mo; internal-use licence only without written permission. — [PriceCharting pricing](https://www.pricecharting.com/pricecharting-pro?f=api); [PriceCharting API docs](https://www.pricecharting.com/api-documentation)
- Hobby Card Index: $49.99/mo; a commercial display licence is extra. — [CardsAI](https://www.cardsaiapp.com/blog/best-sports-card-apis)
- CardSight AI: free for 750, $14.95 for 5,000, $199.95 for 100,000 calls. — [CardsAI](https://www.cardsaiapp.com/blog/best-sports-card-apis)

### Inferences: cost scenarios (my calculations from the listed prices; vendor quotas not independently verified)

| Monthly lookups | Option A: two eBay-sold resellers (sized for full failover) | Option B: reseller primary + Card Hedge backup and graded | Option C: lean (reseller + other vendor's free tier for failover) |
|---|---|---|---|
| ~2,000 | sold-comps $9 + CompsAPI $9 (5k) = **$18** | $9 + Card Hedge from $49 = **~$58** | $9 + CompSniper/CompsAPI free 100 = **$9** (failover covers only about 5% of a month) |
| ~10,000 | sold-comps $29 + CompsAPI $9 (5k) or $29 (25k) = **$38–58** | $29 + $49+ = **~$78+** | $29 + free tier = **$29** |
| ~50,000 | sold-comps $79 + CompsAPI $79 (100k) = **$158**; or CompsAPI $79 primary + sold-comps $29 partial backup = **$108** | $79 + Card Hedge (tier for that volume unknown; $49 is a floor) = **$128+** | $79 + free tier = **$79** |

- Per-request cost at these tiers is about $0.0016–$0.0045 for resellers. Apify at about 50 rows per lookup works out to about $150–340/mo for 2,000 lookups, so it is not competitive as a primary.
- Caching cuts billable calls. Dealers at a show often re-check the same cards, so caching each comp result for 24–72 h could plausibly cut calls by a large fraction (not measured). A backup does not need to be sized for 100% of traffic unless the primary fails for a whole cycle. Pay-as-you-go credits (sold-comps $3 per 1,000) or Card Hedge per-call ($0.01–0.02) suit backup traffic.
- Diversifying across two eBay-scraping resellers protects against one vendor failing, but not against eBay-wide blocking or the reported sign-in wall. Option B gives real source diversity, and also covers graded comps beyond MySlabs and TCG.
- Coverage vs. price: CompsAPI's claimed 3-year history and 2.5x larger quotas at the same price make it worth testing as primary. Its claims are self-reported, so check accuracy on a sample of about 50 known sales against sold-comps.com before switching.
- Data-quality note: raw eBay-sold rows need cleaning (lot sales, reprints, wrong parallels, graded rows mixed into raw searches, Best Offer prices hidden). 130point is the known source for accepted Best Offer prices, but it has no API. Resellers may report the list price rather than the accepted offer. That is unverified per vendor and worth testing.

### Gaps
- Card Hedge call quotas per tier, and whether its licence permits display inside a paid third-party app, are unverified. Request this in writing.
- CompsAPI, CompSniper and sold-comps quotas and history claims come partly from a competitor's page. Each vendor's own pricing page should be checked at sign-up.
- No independent accuracy benchmark across these providers was found.
- RSL's actual cache-hit rate and lookup volume per dealer are unknown, so the 2k, 10k and 50k scenarios are planning ranges, not forecasts.
