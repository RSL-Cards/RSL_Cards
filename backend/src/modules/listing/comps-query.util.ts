export interface CompsCardContext {
  player_name: string;
  year?: number | string | null;
  set_name?: string | null;
  variant_name?: string | null;
  variation?: string | null;
  card_number?: string | null;
  grade_key?: string | null;
  grade_company?: string | null;
  grade_value?: number | string | null;
  grading?: { company?: string; grade?: string | number } | null;
  search_string?: string | null;
}

export function parseGradeParts(input: {
  grade_key?: string | null;
  grade_company?: string | null;
  grade_value?: number | string | null;
  grading?: { company?: string; grade?: string | number } | null;
}): { selectedGrade: string; company: string } {
  const rawKey = input.grade_key?.trim();
  const companyFromFields =
    input.grade_company?.trim() ||
    input.grading?.company?.trim() ||
    "PSA";
  const valueFromFields =
    input.grade_value != null && input.grade_value !== ""
      ? String(input.grade_value)
      : input.grading?.grade != null
        ? String(input.grading.grade)
        : null;

  if (!rawKey || rawKey === "RAW") {
    if (valueFromFields) {
      return { selectedGrade: valueFromFields, company: companyFromFields };
    }
    return { selectedGrade: "RAW", company: companyFromFields };
  }

  const companyGradeMatch = rawKey.match(/^([A-Z]+)[_\s]([\d.]+)$/i);
  if (companyGradeMatch) {
    return {
      selectedGrade: companyGradeMatch[2],
      company: companyGradeMatch[1].toUpperCase(),
    };
  }

  if (/^\d+(?:\.\d+)?$/.test(rawKey)) {
    return { selectedGrade: rawKey, company: companyFromFields };
  }

  if (valueFromFields) {
    return { selectedGrade: valueFromFields, company: companyFromFields };
  }

  return { selectedGrade: "RAW", company: companyFromFields };
}

/** Numeric grade key for comps cache (matches dealer-app API + Gemini classifications). */
export function normalizeCompsGradeKey(
  grade_key?: string | null,
  grade_company?: string | null,
  grade_value?: number | string | null,
): string {
  return parseGradeParts({ grade_key, grade_company, grade_value }).selectedGrade;
}

/**
 * Grading companies as they appear in card titles and in the app's searches ("HGC 10",
 * "Arena Club 9.5"). Words that also mean something on raw cards (ACE, MNT, Beckett) are left out.
 */
const GRADING_COMPANIES = [
  "PSA", "BGS", "BVG", "SGC", "CGC", "CSG", "TAG", "HGA", "HGC", "GMA", "KSA", "WCG", "ISA", "AGS", "PGI",
  "Arena Club",
];
export const GRADING_COMPANY_PATTERN = GRADING_COMPANIES.map((c) => c.replace(/\s+/g, "\\s+")).join("|");
const TRAILING_GRADE = new RegExp(`\\s+(?:${GRADING_COMPANY_PATTERN})\\s*\\d+(?:\\.\\d+)?\\s*$`, "i");

/**
 * The card part of a comps search, without its grade terms. The app asks for each grade
 * separately ("… PSA 10", "… PSA 9", "… -psa -bgs …" for raw). Sending the provider this one
 * base search instead lets every grade share a single cached fetch; the sales are then sorted
 * into grades from their titles. One card costs a few provider requests instead of a few per grade.
 */
export function soldSearchBaseQuery(query: string, gradeKey?: string | null): string {
  let base = query
    .replace(/(^|\s)-\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(TRAILING_GRADE, "")
    .trim();
  // A company missing from the list: the search ends in "<ONE ALL-CAPS WORD> <the requested grade>".
  if (gradeKey && /^\d+(?:\.\d+)?$/.test(gradeKey)) {
    const grade = gradeKey.replace(".", "\\.");
    const m = base.match(new RegExp(`^(.*\\S)\\s+[A-Z]{2,5}\\s+${grade}$`));
    if (m) base = m[1].trim();
  }
  return base || query.trim();
}

export function buildCompsSearchQuery(card: CompsCardContext): string {
  const { selectedGrade, company } = parseGradeParts(card);
  const rawNegativeTerms = "-psa -bgs -sgc -cgc -slab -graded";

  if (card.search_string?.trim()) {
    const base = card.search_string.trim().replace(/\s+/g, " ");
    if (selectedGrade === "RAW") {
      return `${base} ${rawNegativeTerms}`.trim();
    }
    return `${base} ${company} ${selectedGrade}`;
  }

  const formattedCardNum = card.card_number
    ? (card.card_number.startsWith("#") ? card.card_number : `#${card.card_number}`)
    : "";

  const base = [
    card.player_name,
    card.year,
    card.set_name,
    (card.variant_name || card.variation) &&
    (card.variant_name || card.variation) !== "Base"
      ? card.variant_name || card.variation
      : "",
    formattedCardNum,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  if (selectedGrade === "RAW") {
    return `${base} ${rawNegativeTerms}`.trim();
  }
  return `${base} ${company} ${selectedGrade}`.trim();
}

export function buildCompsFetchParams(
  card: CompsCardContext & { variant_id?: string | null },
  limit = 20,
) {
  const gradeKey = normalizeCompsGradeKey(
    card.grade_key,
    card.grade_company,
    card.grade_value,
  );
  return {
    q: buildCompsSearchQuery(card),
    grade_key: gradeKey,
    variant_id: card.variant_id?.trim() || undefined,
    limit,
  };
}
