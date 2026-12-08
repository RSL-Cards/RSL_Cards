# App Store listing draft: RSL Cards 1.0.2

Everything below is checked against the dealer app's code (Dec 8, 2026).
Removed from the live 1.0.1 description because the app doesn't do them:
PDF export, bulk photo uploads, portfolio daily valuation, buyer/seller
history, "other major marketplaces" auto-delisting. Apple can reject (2.3.1)
for listing features an app doesn't have.

## App name (30 max)
RSL Cards: Sports Card Dealer          (29, unchanged)

## Subtitle (30 max)
Card Show POS, Scanner & Comps         (30, unchanged)

## Keywords (100 max, comma-separated, no spaces, no words already in name/subtitle)
inventory,profit,tracker,slab,graded,grading,tcg,collector,sell,buy,trade,price,breaker,booth,ledger
(100 chars. No competitor or third-party brand names: Apple 2.3.7.)

## Promotional text (170 max, can change any time without review)
Run your card show table from your phone: scan cards and slabs, check sold comps, log every buy, sale and trade, and see today's profit before you pack up.

## Description
RSL Cards is the point-of-sale and inventory app for sports card and TCG dealers. Built for the card show table, the shop counter and the home office.

SCAN CARDS AND SLABS
• Photograph a raw card and RSL Cards identifies it for you.
• Snap several cards at once when you buy a lot.

CHECK SOLD COMPS BEFORE YOU PAY
• See recent sold prices for the exact card while you're negotiating.
• Set your buy price and sell price with real market data, not guesses.

BUY, SELL AND TRADE IN SECONDS
• Log purchases, sales and trades as they happen, with cash, card or app payments.
• Inventory updates the moment a card comes in or goes out.
• Works when the show Wi-Fi doesn't: deals save offline and sync later.

KNOW YOUR NUMBERS
• Daily show logs with starting cash, revenue, purchases, expenses, net profit, margin and expected ending cash.
• Track table fees, shipping, grading and supplies as expenses.
• Export transactions and inventory to CSV for your bookkeeping.

YOUR INVENTORY, ORGANIZED
• Cost basis, purchase date, grade and location for every card.
• Filter by sport and see unrealized profit across everything you hold.

Built by card dealers, for card dealers.

## What's New in 1.0.2
New app icon. Bug fixes and performance improvements.

## Screenshots (6.9", 1320 x 2868) — docs/app-store/screenshots-1.0.2/
Real captures of build 1.0.2 on an iPhone 16 Pro Max simulator, using a disposable
demo account with public-domain (pre-1930) vintage cards. Gemini made only the
background art; nothing inside the phone frame is edited.
1. "Run Your Show From Your Phone" (home, live show)
2. "Every Card. Every Cost." (inventory)
3. "Know Your Profit Every Show" (daily show log)
4. "Log Trades In Seconds" (record trade)
5. "Scan It. Track It." (card details)
6. "Daily to YTD Profit Reports" (reports)

Dropped from the earlier plan:
- "Check Sold Comps": production comps return nothing right now (see below).
- "List on eBay, Whatnot & TCGplayer": no screen links to listings/create, and
  its publish button only calls /v1/listings/publish-ebay. Removed from the
  description too.

## Problems found while capturing (Dec 8, 2026)
- Sold comps are empty in production: /v1/listings/ebay/sold and /myslabs/sold
  return 0 sales for every query tried (incl. "Luka Doncic Prizm rookie PSA 10"),
  with and without variant_id. /v1/listings/ebay/search returns 500.
  Card details show "No sales for Raw yet". App Review may notice this.
- Scanner misreads: T206 Tris Speaker -> "1911 T205 Gold Border"; 1915 Cracker
  Jack Joe Jackson #103 -> "1914 #88"; Hal Chase -> Cobb's #30.
- Card details shows Payment "—" for a card bought via Zelle.
- The "Ask RSL" button covers the last list row on Home, Inventory and Reports.
