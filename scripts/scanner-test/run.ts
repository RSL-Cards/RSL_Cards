/**
 * Scanner accuracy test: the app's current scanner (Gemini with the production scan prompt)
 * against CardSight AI, on photos whose correct answers we know.
 *
 * Input:  scripts/scanner-test/photos/      one photo per card (jpg, jpeg, png or webp)
 *         scripts/scanner-test/answers.csv  file,player,year,set,number,parallel
 * Keys:   scripts/scanner-test/.env         GEMINI_API_KEY=... and CARDSIGHT_API_KEY=...
 *         (either key may be left out to test only the other scanner)
 * Run:    bun scripts/scanner-test/run.ts
 * Output: scripts/scanner-test/results.csv and results.md
 *
 * Nothing touches production: no RSL server, database or catalog is called.
 * Each photo uses one CardSight call (free plan: 750 a month) and one Gemini call.
 */
import { GoogleGenAI } from "@google/genai";
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { CARD_SCAN_PROMPT } from "../../backend/src/config/prompts.ts";

const DIR = import.meta.dir;
const GEMINI_MODEL = "gemini-3.1-flash-lite"; // same model as production card scans

// --- keys (from .env next to this script; never printed) ---
const envFile = join(DIR, ".env");
const keys: Record<string, string> = {};
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
    if (m) keys[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const GEMINI_KEY = keys.GEMINI_API_KEY || process.env.GEMINI_API_KEY || "";
const CARDSIGHT_KEY = keys.CARDSIGHT_API_KEY || process.env.CARDSIGHT_API_KEY || "";
if (!GEMINI_KEY && !CARDSIGHT_KEY) {
  console.error("No keys found. Put GEMINI_API_KEY and/or CARDSIGHT_API_KEY in scripts/scanner-test/.env");
  process.exit(1);
}

// --- answers ---
type Answer = { file: string; player: string; year: string; set: string; number: string; parallel: string };
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { cells.push(cur); cur = ""; }
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells.map((s) => s.trim()));
  }
  return rows;
}
const answerRows = parseCsv(readFileSync(join(DIR, "answers.csv"), "utf8"));
const header = answerRows.shift()!.map((h) => h.toLowerCase());
const col = (name: string) => header.indexOf(name);
const answers: Answer[] = answerRows
  .filter((r) => r[col("file")])
  .map((r) => ({
    file: r[col("file")],
    player: r[col("player")] ?? "",
    year: r[col("year")] ?? "",
    set: r[col("set")] ?? "",
    number: r[col("number")] ?? "",
    parallel: col("parallel") >= 0 ? r[col("parallel")] ?? "" : "",
  }));

const photoDir = join(DIR, "photos");
const onDisk = new Set(readdirSync(photoDir));
const missing = answers.filter((a) => !onDisk.has(a.file));
if (missing.length) {
  console.error(`answers.csv lists photos that aren't in photos/: ${missing.map((m) => m.file).join(", ")}`);
  process.exit(1);
}

// --- comparison helpers ---
const norm = (s: unknown) =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const numNorm = (s: unknown) => norm(s).replace(/^no /, "").replace(/\s/g, "").replace(/^0+(?=\d)/, "");
function playerMatch(truth: string, got: unknown) {
  const g = norm(got);
  const last = norm(truth).split(" ").pop() || "";
  return !!last && g.split(" ").includes(last);
}
function setMatch(truth: string, got: unknown) {
  // Every word of the true set name (ignoring years and filler) must appear in the answer.
  const filler = new Set(["the", "and", "of", "card", "cards", "set", "series", "base"]);
  const want = norm(truth).split(" ").filter((w) => w && !filler.has(w) && !/^\d{4}$/.test(w));
  const g = new Set(norm(got).split(" "));
  return want.length > 0 && want.every((w) => g.has(w));
}
// A card like T206 can carry a year range ("1909-11"): any of its years counts.
const yearMatch = (truth: string, got: unknown) => {
  const years: string[] = [...(truth.match(/\d{4}/g) ?? [])].concat((truth.match(/\d{4}-(\d{2})\b/) ?? []).slice(1).map((yy) => truth.slice(0, 2) + yy));
  const g = norm(got);
  return years.some((y) => g.includes(y));
};
const numberMatch = (truth: string, got: unknown) => !truth ? true : numNorm(got) === numNorm(truth);
function parallelMatch(truth: string, got: unknown) {
  const t = norm(truth);
  if (!t || t === "base") return !norm(got) || norm(got) === "base";
  return t.split(" ").every((w) => norm(got).split(" ").includes(w));
}

type Guess = { player: string; year: string; set: string; number: string; parallel: string; ms: number; error?: string; raw?: unknown };

// --- scanners ---
const gemini = GEMINI_KEY ? new GoogleGenAI({ apiKey: GEMINI_KEY }) : null;
async function scanGemini(bytes: Buffer, mime: string): Promise<Guess> {
  const t0 = Date.now();
  try {
    const res = await gemini!.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ inlineData: { data: bytes.toString("base64"), mimeType: mime } }, CARD_SCAN_PROMPT],
      config: { temperature: 0.1, topP: 0.95, seed: 0, maxOutputTokens: 8192, responseMimeType: "application/json" },
    });
    const text = (res.text ?? "").replace(/^```(json)?|```$/g, "").trim();
    const j = JSON.parse(text);
    const card = Array.isArray(j) ? j[0] : j;
    return {
      player: card.player_name ?? "", year: String(card.year ?? ""), set: card.set_name ?? "",
      number: String(card.card_number ?? ""), parallel: card.variation ?? "", ms: Date.now() - t0, raw: card,
    };
  } catch (e: any) {
    return { player: "", year: "", set: "", number: "", parallel: "", ms: Date.now() - t0, error: e.message };
  }
}

async function scanCardSight(bytes: Buffer, mime: string, file: string): Promise<Guess> {
  const t0 = Date.now();
  try {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array(bytes)], { type: mime }), file);
    const res = await fetch("https://api.cardsight.ai/v1/identify/card", {
      method: "POST",
      headers: { "X-API-Key": CARDSIGHT_KEY },
      body: form,
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
    const det = (body.detections ?? [])[0];
    const card = det?.card;
    // A detection can come back with an empty card: it saw a card but found no catalog match.
    if (!card || !card.id) {
      return { player: "", year: "", set: "", number: "", parallel: "", ms: Date.now() - t0, error: "no catalog match", raw: body };
    }
    const parallel = card.parallelSuggestions?.[0]?.name ?? (card.variationOf ? card.description ?? "" : "");
    return {
      player: card.name ?? "", year: String(card.year ?? ""),
      set: [card.manufacturer, card.releaseName, card.setName].filter(Boolean).join(" "),
      number: String(card.number ?? ""), parallel, ms: Date.now() - t0,
      raw: body,
    };
  } catch (e: any) {
    return { player: "", year: "", set: "", number: "", parallel: "", ms: Date.now() - t0, error: e.message };
  }
}

// --- run ---
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
type Row = { a: Answer; scanner: string; g: Guess; player: boolean; year: boolean; set: boolean; number: boolean; parallel: boolean; exact: boolean };
const rows: Row[] = [];
const scanners: [string, (b: Buffer, m: string, f: string) => Promise<Guess>][] = [];
if (gemini) scanners.push(["Current scanner (Gemini)", (b, m) => scanGemini(b, m)]);
if (CARDSIGHT_KEY) scanners.push(["CardSight", scanCardSight]);

console.log(`Testing ${answers.length} photos with: ${scanners.map((s) => s[0]).join(", ")}\n`);
for (const a of answers) {
  const bytes = readFileSync(join(photoDir, a.file));
  const mime = MIME[extname(a.file).toLowerCase()] ?? "image/jpeg";
  for (const [name, scan] of scanners) {
    const g = await scan(bytes, mime, a.file);
    const r: Row = {
      a, scanner: name, g,
      player: playerMatch(a.player, g.player),
      year: yearMatch(a.year, g.year),
      set: setMatch(a.set, g.set),
      number: numberMatch(a.number, g.number),
      parallel: parallelMatch(a.parallel, g.parallel),
      exact: false,
    };
    if (g.error) r.player = r.year = r.set = r.number = r.parallel = false;
    r.exact = r.player && r.year && r.set && r.number && (!a.parallel || r.parallel);
    rows.push(r);
    const mark = r.exact ? "OK  " : "MISS";
    console.log(`${mark} ${name.padEnd(25)} ${a.file.padEnd(28)} -> ${g.error ? `[${g.error}]` : `${g.year} ${g.set} ${g.player} #${g.number} ${g.parallel}`.trim()} (${g.ms} ms)`);
  }
}

// --- results files ---
const esc = (s: unknown) => `"${String(s ?? "").replace(/"/g, '""')}"`;
writeFileSync(
  join(DIR, "results.csv"),
  ["file,scanner,correct_answer,scanner_answer,player_ok,year_ok,set_ok,number_ok,parallel_ok,all_ok,ms,error"]
    .concat(rows.map((r) => [
      r.a.file, r.scanner,
      `${r.a.year} ${r.a.set} ${r.a.player} #${r.a.number} ${r.a.parallel}`.trim(),
      `${r.g.year} ${r.g.set} ${r.g.player} #${r.g.number} ${r.g.parallel}`.trim(),
      r.player, r.year, r.set, r.number, r.parallel, r.exact, r.g.ms, r.g.error ?? "",
    ].map(esc).join(",")))
    .join("\n") + "\n",
);
writeFileSync(join(DIR, "raw-responses.json"), JSON.stringify(rows.map((r) => ({ file: r.a.file, scanner: r.scanner, raw: r.g.raw, error: r.g.error })), null, 2));

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const lines = [
  `# Scanner test results`,
  ``,
  `${answers.length} photos, ${new Date().toISOString().slice(0, 10)}.`,
  ``,
  `| Scanner | Everything right | Player | Year | Set | Card # | Parallel (when given) | No answer | Avg time |`,
  `|---|---|---|---|---|---|---|---|---|`,
];
for (const [name] of scanners) {
  const rs = rows.filter((r) => r.scanner === name);
  const withParallel = rs.filter((r) => r.a.parallel);
  const ok = (k: keyof Row) => rs.filter((r) => r[k] === true).length;
  const avg = Math.round(rs.reduce((s, r) => s + r.g.ms, 0) / Math.max(rs.length, 1));
  lines.push(`| ${name} | **${pct(ok("exact"), rs.length)}** (${ok("exact")}/${rs.length}) | ${pct(ok("player"), rs.length)} | ${pct(ok("year"), rs.length)} | ${pct(ok("set"), rs.length)} | ${pct(ok("number"), rs.length)} | ${pct(withParallel.filter((r) => r.parallel).length, withParallel.length)} | ${rs.filter((r) => r.g.error).length} | ${avg} ms |`);
}
lines.push(``, `## Misses`, ``, `| Photo | Scanner | Correct | Scanner said |`, `|---|---|---|---|`);
for (const r of rows.filter((r) => !r.exact)) {
  lines.push(`| ${r.a.file} | ${r.scanner} | ${r.a.year} ${r.a.set} ${r.a.player} #${r.a.number} ${r.a.parallel} | ${r.g.error ? `_${r.g.error}_` : `${r.g.year} ${r.g.set} ${r.g.player} #${r.g.number} ${r.g.parallel}`} |`);
}
writeFileSync(join(DIR, "results.md"), lines.join("\n") + "\n");
console.log(`\n${lines.slice(4, 6 + scanners.length).join("\n")}\n\nFull results: scripts/scanner-test/results.md and results.csv`);
