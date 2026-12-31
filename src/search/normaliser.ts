import type { LegalFormIntent, NormalisedName, ParsedQuery } from './types';

/**
 * Minimum alphanumeric characters required for partial CIN matching.
 * Backed by scripts/inspect_data.py collision analysis on data/companies.csv:
 * - len=4 matches up to 506/600 rows ("PTC1")
 * - len=5 matches up to 56/600 rows ("PTC10")
 * - len=6 makes both CIN prefixes ("U63241") and 6-digit sequences ("100000") unique.
 */
export const MIN_PARTIAL_CIN_LENGTH = 6;

/**
 * Sector words observed in data/companies.csv.
 * Used by the ranker to prevent a sector word alone from counting as a
 * strong match when a user searches "brand + sector".
 */
export const SECTOR_WORDS = new Set<string>([
  'agro',
  'chemicals',
  'electricals',
  'foods',
  'healthcare',
  'infra',
  'logistics',
  'packaging',
  'software',
  'steels',
  'textiles',
  'trading',
]);

const LEGAL_SUFFIX_TOKENS = new Set<string>(['private', 'limited']);

export function normaliseCin(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Strip surrounding quotes (straight or curly) and trailing sentence/list
 * punctuation while keeping inner parentheses like "(India)" or "(P)" intact.
 */
function stripOuterQuotesAndPunctuation(raw: string): string {
  let current = raw.trim();
  let previous = '';
  while (current !== previous) {
    previous = current;
    current = current.replace(/^[\s"'“”‘’`]+|[\s"'“”‘’`]+$/g, '');
    current = current.replace(/[,.;:!?…]+$/g, '').trim();
  }
  return current;
}

/**
 * Ignore a leading business honorific ("M/s", "M/s.", or "Messrs").
 * Anchored at the start so words merely beginning with "Ms" (e.g. "Msme", "Ms")
 * are never stripped.
 */
function stripLeadingHonorific(raw: string): string {
  return raw.replace(
    /^(?:(?:m\s*\/\s*s|messrs)\.(?=\s|,|$|[a-z0-9])|(?:m\s*\/\s*s|messrs)(?=\s|,|$))[\s,]*/i,
    '',
  );
}

/**
 * Normalise company name or text query while retaining legal-form and "India"
 * qualifiers for ranking.
 *
 * Note: Initials ("A.B.C."), OPC/LLP, and Shri/Laxmi transliteration rules
 * were explicitly excluded for Phase 1 (documented under Future Work).
 */
export function normaliseText(raw: string): string {
  const unquoted = stripOuterQuotesAndPunctuation(raw);
  const withoutHonorific = stripOuterQuotesAndPunctuation(stripLeadingHonorific(unquoted));
  if (!withoutHonorific) {
    return '';
  }

  const expanded = withoutHonorific
    .toLowerCase()
    .replace(/\(\s*india\s*\)/g, ' india ')
    .replace(/\(\s*p\.?\s*\)\s*(?:ltd\.?|limited)(?=\s|$|[^a-z0-9])/g, ' private limited ')
    .replace(/(?:^|(?<=[\s,]))p(?:\.\s*|\s+)(?:ltd\.?|limited)(?=\s|$|[^a-z0-9])/g, ' private limited ')
    .replace(/(?:^|(?<=[\s,]))pvt\.?\s*ltd\.?(?=\s|$|[^a-z0-9])/g, ' private limited ');

  const spaced = expanded
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!spaced) {
    return '';
  }

  return spaced
    .split(' ')
    .filter((token) => token !== 'and')
    .map((token) => {
      if (token === 'pvt') return 'private';
      if (token === 'ltd') return 'limited';
      return token;
    })
    .join(' ');
}

export function parseNormalisedName(raw: string): NormalisedName {
  const normalised = normaliseText(raw);
  const tokens = normalised ? normalised.split(' ') : [];

  const hasPrivate = tokens.includes('private');
  const hasLimited = tokens.includes('limited');
  const legalForm: LegalFormIntent = hasPrivate
    ? 'private'
    : hasLimited
      ? 'public'
      : 'none';

  const hasIndia = tokens.includes('india');
  const coreWithoutLegalTokens = tokens.filter((t) => !LEGAL_SUFFIX_TOKENS.has(t));
  const coreTokens = coreWithoutLegalTokens.filter((t) => t !== 'india');

  return {
    raw,
    normalised,
    tokens,
    coreTokens,
    coreWithoutLegalTokens,
    coreCompact: coreTokens.join(''),
    hasIndia,
    legalForm,
  };
}

/**
 * Generate single adjacent-token merges on coreTokens so split brand queries
 * like "blue peak healthcare" also produce ["bluepeak", "healthcare"].
 */
export function generateAdjacentMerges(coreTokens: string[]): string[][] {
  if (coreTokens.length < 2) {
    return [];
  }

  const variants: string[][] = [];
  for (let i = 0; i < coreTokens.length - 1; i++) {
    const merged = [
      ...coreTokens.slice(0, i),
      coreTokens[i] + coreTokens[i + 1],
      ...coreTokens.slice(i + 2),
    ];
    variants.push(merged);
  }
  return variants;
}

/**
 * Detect whether a query is a CIN (full, close, or partial) vs. a company name.
 * Requires at least one digit so alphabetic brand names like "Bluepeak" (8 chars)
 * are never treated as partial CINs.
 */
export function analyseCinQuery(raw: string): {
  cinCandidate: string | null;
  cinTooShort: boolean;
} {
  const trimmed = stripOuterQuotesAndPunctuation(raw);
  if (!trimmed) {
    return { cinCandidate: null, cinTooShort: false };
  }

  // Only consider CIN mode if input has digits and only CIN-valid separators (spaces, hyphens)
  if (!/^[a-zA-Z0-9\s-]+$/.test(trimmed)) {
    return { cinCandidate: null, cinTooShort: false };
  }

  const compact = normaliseCin(trimmed);
  if (!compact || !/\d/.test(compact)) {
    return { cinCandidate: null, cinTooShort: false };
  }

  if (compact.length < MIN_PARTIAL_CIN_LENGTH) {
    return { cinCandidate: null, cinTooShort: true };
  }

  return { cinCandidate: compact, cinTooShort: false };
}

export function parseQuery(raw: string): ParsedQuery {
  const trimmed = raw.trim();
  const { cinCandidate, cinTooShort } = analyseCinQuery(trimmed);
  const nameNorm = parseNormalisedName(trimmed);
  const mergedCoreCandidates = generateAdjacentMerges(nameNorm.coreTokens);

  return {
    raw,
    trimmed,
    cinCandidate,
    cinTooShort,
    nameNorm,
    mergedCoreCandidates,
  };
}
