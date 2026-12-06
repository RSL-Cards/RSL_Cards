/**
 * Money and number formatting used everywhere amounts appear, so the same
 * value never shows as "$1200.00" on one screen and "$1,200" on another.
 */

const toNumber = (value: number | string | null | undefined): number => {
  const n = typeof value === "string" ? parseFloat(value) : value ?? 0;
  return Number.isFinite(n) ? (n as number) : 0;
};

/** $1,200.00 — exact amounts: prices, transactions, receipts. */
export function formatMoney(value: number | string | null | undefined): string {
  const n = toNumber(value);
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** $1,200 — summaries and tiles where cents add noise (rounds to whole dollars). */
export function formatMoneyShort(value: number | string | null | undefined): string {
  const n = toNumber(value);
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
}

/** +$1,150 / -$40 — profit and gain figures, always signed. */
export function formatSignedMoney(value: number | string | null | undefined, short = true): string {
  const n = toNumber(value);
  const body = (short ? formatMoneyShort : formatMoney)(Math.abs(n));
  return `${n >= 0 ? "+" : "-"}${body}`;
}

/** +12.5% / -3% — one decimal at most, trailing ".0" dropped. */
export function formatPercent(value: number | string | null | undefined, signed = true): string {
  const n = toNumber(value);
  const rounded = Math.round(n * 10) / 10;
  const text = `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
  return signed && n > 0 ? `+${text}` : text;
}

/**
 * Readable grade for a card: "PSA 10", "BGS 9.5" or "Raw".
 * Prefers the card's grade_company / grade_value; otherwise reads the stored
 * key ("PSA_10", "BGS_95", "BGS_9_5"). Keys drop the decimal point, so a
 * two-digit value above 10 such as 95 means 9.5.
 */
export function formatGradeKey(
  gradeKey?: string | null,
  card?: { grade_company?: string | null; grade_value?: string | null } | null,
): string {
  const company = card?.grade_company?.trim();
  const value = card?.grade_value?.trim();
  if (company && /^raw$/i.test(company)) return "Raw";
  if (company && value) return `${company.toUpperCase()} ${value}`;
  if (!gradeKey || /^raw$/i.test(gradeKey.trim())) return "Raw";
  const [co, ...rest] = gradeKey.trim().split(/[_\s]+/);
  if (!rest.length) return co.toUpperCase();
  let v = rest.join(".");
  if (/^\d{2}$/.test(v) && Number(v) > 10) v = `${v[0]}.${v[1]}`;
  return `${co.toUpperCase()} ${v}`;
}

/** Turns stored grade keys inside free text ("Sold X (PSA_9)") into readable grades ("PSA 9"). */
export function humanizeGradeKeys(text?: string | null): string {
  return (text ?? "").replace(/\b([A-Z]{2,4})_(\d+)(?:_(\d+))?\b/g, (_m, co, a, b) => formatGradeKey(b ? `${co}_${a}_${b}` : `${co}_${a}`));
}
