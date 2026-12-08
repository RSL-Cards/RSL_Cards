# Scanner accuracy test

This test compares the app's current card scanner (Gemini, using the same prompt and model as production) with CardSight AI. Both scanners get the same photos, and their answers are checked against the correct ones.

It doesn't touch production. No RSL server, database or card catalog is involved.

## Set up (one time)

1. Create a free CardSight account at https://app.cardsight.ai and copy your API key. The free plan includes 750 scans a month.
2. In this folder, copy `.env.example` to `.env`. Paste the CardSight key after `CARDSIGHT_API_KEY=` and a Gemini key after `GEMINI_API_KEY=`. The `.env` file is never committed.

## Add test cards

1. Put one photo per card in `photos/`. Phone photos taken on a table like at a show are best. Use a mix:
   - modern base cards;
   - parallels and refractors;
   - rookies;
   - a few vintage cards;
   - a few slabs;
   - cards the current scanner got wrong.
2. Add one line per photo to `answers.csv`:

   ```
   file,player,year,set,number,parallel
   prizm-mahomes.jpg,Patrick Mahomes,2017,Panini Prizm,269,Silver
   t206-plank.jpg,Eddie Plank,1909-11,T206,,
   ```

   - Leave `number` empty if the card has none (like T206).
   - Leave `parallel` empty for base cards.
   - Years can be a range, like `1909-11`.

20 to 50 cards gives a useful answer.

## Run

From the project folder:

```bash
bun scripts/scanner-test/run.ts
```

It prints each result as it goes and writes three files:

- `results.md`: the score table and every miss;
- `results.csv`: one row per photo per scanner;
- `raw-responses.json`: what each scanner returned.

A card counts as **right** only if the player, year, set and card number all match, plus the parallel when `answers.csv` gives one.
