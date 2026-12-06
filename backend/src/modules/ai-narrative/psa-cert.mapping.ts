// Pure helpers for PSA cert lookups: parse what a slab barcode holds and map PSA's
// cert record onto the card shape the photo scan returns. No I/O, so they unit-test cleanly.
// Field list from https://api.psacard.com/publicapi/swagger.json (PublicPSACert).

export interface PsaCert {
  CertNumber: string;
  SpecID?: number;
  LabelType?: string;
  Year?: string;
  Brand?: string;
  Category?: string;
  CardNumber?: string;
  Subject?: string;
  Variety?: string;
  IsPSADNA?: boolean;
  IsDualCert?: boolean;
  GradeDescription?: string;
  CardGrade?: string;
  AutographGrade?: string;
  PrimarySigners?: unknown[];
  TotalPopulation?: number;
  PopulationHigher?: number;
}

/**
 * Pulls a PSA cert number out of what a slab's barcode or QR code holds: either the bare
 * number or a psacard.com/cert/<number> link. Anything else (product barcodes, other
 * graders' formats) returns null.
 */
export function parseCertNumber(raw: string): string | null {
  const value = (raw || "").trim();
  const fromUrl = value.match(/psacard\.com\/cert\/(\d{7,10})(?!\d)/i);
  if (fromUrl) return fromUrl[1];
  return /^\d{7,10}$/.test(value) ? value : null;
}

const ROMAN_OR_SUFFIX = /^(ii|iii|iv|v|vi|jr\.?|sr\.?)$/i;

/** PSA labels are upper case: "PATRICK MAHOMES II" -> "Patrick Mahomes II". */
export function titleCase(s: string | null | undefined): string {
  return (s || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (ROMAN_OR_SUFFIX.test(w)) return /^(jr|sr)/i.test(w) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toUpperCase();
      return w
        .toLowerCase()
        .replace(/(^|[-'./])([a-z])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
    })
    .join(" ");
}

const MANUFACTURERS = ["UPPER DECK", "PANINI", "TOPPS", "BOWMAN", "DONRUSS", "FLEER", "LEAF", "SCORE", "SKYBOX", "PACIFIC", "PLAYOFF", "HOOPS", "POKEMON"];

/** "GEM MT 10" -> "10", "NM-MT 8 (OC)" -> "8", "AUTHENTIC" -> "Authentic". */
export function gradeFromLabel(label: string | null | undefined): string | null {
  const text = (label || "").trim();
  if (!text) return null;
  const numbers = text.match(/\d+(?:\.5)?/g);
  if (numbers) return numbers[numbers.length - 1];
  return /authentic/i.test(text) ? "Authentic" : titleCase(text);
}

/** Maps a PSA cert to the same card shape the photo scan returns, so the app treats both alike. */
export function psaCertToCard(cert: PsaCert) {
  const playerName = titleCase(cert.Subject);
  const year = parseInt(cert.Year || "", 10);
  const brand = (cert.Brand || "").trim().toUpperCase();
  const setName = titleCase(brand);
  const variety = titleCase(cert.Variety);
  const variation = variety || "Base";
  const cardNumber = (cert.CardNumber || "").replace(/^#/, "").trim() || null;
  const maker = MANUFACTURERS.find((m) => brand.startsWith(m));
  const category = (cert.Category || "").toLowerCase().replace(/\s*cards?$/, "").trim();
  const sport = category === "tcg" && brand.includes("POKEMON") ? "pokemon" : category || null;
  const autoGrade = gradeFromLabel(cert.AutographGrade);
  const isAutograph = Boolean(autoGrade) || (cert.PrimarySigners?.length ?? 0) > 0 || /\bauto(graph)?\b/i.test(variety);

  return {
    player_name: playerName,
    year: Number.isFinite(year) ? year : null,
    set_name: setName,
    variation,
    sport,
    card_number: cardNumber,
    manufacturer: maker ? titleCase(maker) : null,
    search_string: [playerName, Number.isFinite(year) ? year : "", setName, variation !== "Base" ? variation : "", cardNumber ? `#${cardNumber}` : ""]
      .filter(Boolean)
      .join(" "),
    is_rookie: /\b(rc|rookie)\b/i.test(`${variety} ${cert.Subject || ""}`),
    is_autograph: isAutograph,
    is_relic: /\b(patch|relic|jersey|mem(orabilia)?)\b/i.test(variety),
    grading: {
      company: "PSA",
      grade: gradeFromLabel(cert.CardGrade || cert.GradeDescription) ?? "",
      cert_number: cert.CertNumber,
      ...(autoGrade ? { auto_grade: autoGrade } : {}),
    },
    confidence: 1,
  };
}
