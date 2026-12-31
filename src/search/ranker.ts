import { computeCinHighlights, computeTextHighlights } from './highlights';
import { SECTOR_WORDS } from './normaliser';
import type {
  CompanyRecord,
  IndexedCompany,
  MatchTier,
  NormalisedName,
  ParsedQuery,
  SearchFilters,
  SearchResult,
} from './types';

export function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[la][lb];
}

export function maxTypoBudget(tokenLength: number): number {
  if (tokenLength <= 2) return 0;
  if (tokenLength <= 5) return 1;
  return 2;
}

export function compareCompanyTieBreak(a: CompanyRecord, b: CompanyRecord): number {
  const aActive = a.status === 'Active' ? 0 : 1;
  const bActive = b.status === 'Active' ? 0 : 1;
  if (aActive !== bActive) return aActive - bActive;

  if (a.incorporated !== b.incorporated) {
    return b.incorporated.localeCompare(a.incorporated);
  }
  return a.company_number.localeCompare(b.company_number);
}

function computeVariantScore(query: NormalisedName, cand: NormalisedName): number {
  const qForm = query.legalForm;
  const qIndia = query.hasIndia;
  let score = 0;

  if (qForm !== 'none') {
    score += cand.legalForm === qForm ? 2 : 0;
  }
  if (qIndia || qForm !== 'none') {
    score += cand.hasIndia === qIndia ? 1 : 0;
  }
  return score;
}

function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

function matchesPrefixTokens(queryTokens: string[], candTokens: string[]): boolean {
  if (queryTokens.length === 0 || candTokens.length < queryTokens.length) return false;
  for (let i = 0; i < queryTokens.length - 1; i++) {
    if (candTokens[i] !== queryTokens[i]) return false;
  }
  const lastIdx = queryTokens.length - 1;
  return candTokens[lastIdx].startsWith(queryTokens[lastIdx]);
}

function matchAllWordsAnyOrder(queryTokens: string[], candTokens: string[]): string[] | null {
  if (queryTokens.length === 0 || queryTokens.length > candTokens.length) return null;
  const used = new Array<boolean>(candTokens.length).fill(false);
  const matched: string[] = [];

  // Exact matches first so prefix matching doesn't steal an exact token
  const remainingQuery: string[] = [];
  for (const qt of queryTokens) {
    const idx = candTokens.findIndex((ct, i) => !used[i] && ct === qt);
    if (idx >= 0) {
      used[idx] = true;
      matched.push(candTokens[idx]);
    } else {
      remainingQuery.push(qt);
    }
  }

  for (const qt of remainingQuery) {
    if (qt.length < 2) return null;
    const idx = candTokens.findIndex((ct, i) => !used[i] && ct.startsWith(qt));
    if (idx < 0) return null;
    used[idx] = true;
    matched.push(candTokens[idx]);
  }

  return matched;
}

interface TypoMatchEval {
  totalEdits: number;
  matchedCandTokens: string[];
  brandMatched: boolean;
}

function evaluateTypoMatch(
  queryCoreTokens: string[],
  candCoreTokens: string[],
): TypoMatchEval | null {
  if (queryCoreTokens.length === 0 || queryCoreTokens.length > candCoreTokens.length) {
    return null;
  }

  const used = new Array<boolean>(candCoreTokens.length).fill(false);
  const matchedCandTokens: string[] = [];
  let totalEdits = 0;
  let hasNonSectorBrandMatch = false;
  const queryHasBrandToken = queryCoreTokens.some((t) => !SECTOR_WORDS.has(t));

  for (const qt of queryCoreTokens) {
    const budget = maxTypoBudget(qt.length);
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < candCoreTokens.length; i++) {
      if (used[i]) continue;
      const ct = candCoreTokens[i];
      if (Math.abs(ct.length - qt.length) > budget) continue;
      const d = damerauLevenshtein(qt, ct);
      if (d <= budget && d < bestDist) {
        bestDist = d;
        bestIdx = i;
        if (d === 0) break;
      }
    }

    if (bestIdx < 0) return null;
    used[bestIdx] = true;
    totalEdits += bestDist;
    const matchedToken = candCoreTokens[bestIdx];
    matchedCandTokens.push(matchedToken);

    if (!SECTOR_WORDS.has(qt) && !SECTOR_WORDS.has(matchedToken)) {
      hasNonSectorBrandMatch = true;
    }
  }

  if (totalEdits === 0) return null;
  if (queryHasBrandToken && !hasNonSectorBrandMatch) return null;
  if (totalEdits > 2 && queryCoreTokens.length <= 2) return null;

  return { totalEdits, matchedCandTokens, brandMatched: hasNonSectorBrandMatch };
}

interface CandidateEval {
  indexed: IndexedCompany;
  tier: MatchTier;
  matchSource: 'company_number' | 'name' | 'old_name';
  isWeak: boolean;
  matchReason: string;
  variantScore: number;
  subScore: number;
  totalEdits: number;
  matchedTokens: string[];
  highlightMode: 'exact' | 'prefix' | 'tokens' | 'typo' | 'compact';
  prefixQuery?: string;
}

function evaluateField(
  indexed: IndexedCompany,
  cand: NormalisedName,
  source: 'name' | 'old_name',
  parsed: ParsedQuery,
): CandidateEval | null {
  const qNorm = parsed.nameNorm;
  const qCore = qNorm.coreTokens;
  const variantScore = computeVariantScore(qNorm, cand);
  const queryCoreVariants = [qCore, ...parsed.mergedCoreCandidates].filter((v) => v.length > 0);

  // Special case: query only contained "India" or legal words (e.g. "India", "Limited")
  if (qCore.length === 0) {
    if (qNorm.tokens.length === 0) return null;
    const matched = matchAllWordsAnyOrder(qNorm.tokens, cand.tokens);
    if (!matched) return null;
    return {
      indexed,
      tier: 'all_words',
      matchSource: source,
      isWeak: false,
      matchReason:
        source === 'name'
          ? 'Matched words in current name'
          : `Matched words in former name (${indexed.record.old_name})`,
      variantScore,
      subScore: 0,
      totalEdits: 0,
      matchedTokens: matched,
      highlightMode: 'tokens',
    };
  }

  // 1. Exact core name match (current or old, including joined/split forms)
  const exactCompact =
    qNorm.coreCompact.length > 0 && qNorm.coreCompact === cand.coreCompact;
  const exactCore =
    exactCompact || queryCoreVariants.some((variant) => arraysEqual(variant, cand.coreTokens));

  if (exactCore) {
    const tier: MatchTier = source === 'name' ? 'exact_current_name' : 'exact_old_name';
    const highlightTokens = exactCompact
      ? cand.coreTokens
      : [...cand.coreTokens, ...(qNorm.hasIndia && cand.hasIndia ? ['india'] : [])];
    return {
      indexed,
      tier,
      matchSource: source,
      isWeak: false,
      matchReason:
        source === 'name'
          ? exactCompact && !arraysEqual(qCore, cand.coreTokens)
            ? 'Matched current name (joined/split spacing)'
            : 'Matched current name'
          : `Matched former name (${indexed.record.old_name})`,
      variantScore,
      subScore: 0,
      totalEdits: 0,
      matchedTokens: highlightTokens,
      highlightMode: exactCompact && !arraysEqual(qCore, cand.coreTokens) ? 'compact' : 'exact',
    };
  }

  // 2. Prefix match (supports core tokens OR core+India tokens like "everline i")
  const prefixStrings = [
    qCore.join(' '),
    ...parsed.mergedCoreCandidates.map((v) => v.join(' ')),
  ].filter(Boolean);
  if (qNorm.hasIndia) {
    prefixStrings.push(qNorm.coreWithoutLegalTokens.join(' '));
  }

  for (const pStr of prefixStrings) {
    const pTokens = pStr.split(' ');
    const matchedCorePrefix = matchesPrefixTokens(pTokens, cand.coreTokens);
    const matchedWithIndiaPrefix =
      !matchedCorePrefix && matchesPrefixTokens(pTokens, cand.coreWithoutLegalTokens);

    if (matchedCorePrefix || matchedWithIndiaPrefix) {
      return {
        indexed,
        tier: 'prefix',
        matchSource: source,
        isWeak: false,
        matchReason:
          source === 'name'
            ? 'Name starts with query'
            : `Former name starts with query (${indexed.record.old_name})`,
        variantScore,
        subScore: matchedCorePrefix ? 1 : 0,
        totalEdits: 0,
        matchedTokens: pTokens,
        highlightMode: 'prefix',
        prefixQuery: pStr,
      };
    }
  }

  // 3. All words, any order (supports India token when typed, e.g. "Infra India Aarohan")
  const allWordCandidates = qNorm.hasIndia
    ? [qNorm.coreWithoutLegalTokens]
    : queryCoreVariants;

  for (const variant of allWordCandidates) {
    const matched = matchAllWordsAnyOrder(variant, cand.coreWithoutLegalTokens);
    if (matched) {
      return {
        indexed,
        tier: 'all_words',
        matchSource: source,
        isWeak: false,
        matchReason:
          source === 'name'
            ? 'All words matched in current name'
            : `All words matched in former name (${indexed.record.old_name})`,
        variantScore,
        subScore: 0,
        totalEdits: 0,
        matchedTokens: matched,
        highlightMode: 'tokens',
      };
    }
  }

  // 4. Typo match (Damerau-Levenshtein, stricter on short words, sector-alone guard)
  for (const variant of queryCoreVariants) {
    const typoEval = evaluateTypoMatch(variant, cand.coreTokens);
    if (typoEval) {
      return {
        indexed,
        tier: 'typo',
        matchSource: source,
        isWeak: true,
        matchReason:
          source === 'name'
            ? 'Did you mean (close spelling)'
            : `Did you mean former name (${indexed.record.old_name})`,
        variantScore,
        subScore: 0,
        totalEdits: typoEval.totalEdits,
        matchedTokens: typoEval.matchedCandTokens,
        highlightMode: 'typo',
      };
    }
  }

  return null;
}

function tierRank(tier: MatchTier): number {
  switch (tier) {
    case 'exact_cin':
      return 1;
    case 'partial_cin':
      return 2;
    case 'close_cin':
      return 7;
    case 'exact_current_name':
      return 3;
    case 'exact_old_name':
      return 4;
    case 'prefix':
      return 5;
    case 'all_words':
      return 6;
    case 'typo':
      return 8;
  }
}

function compareEvals(a: CandidateEval, b: CandidateEval): number {
  const ta = tierRank(a.tier);
  const tb = tierRank(b.tier);
  if (ta !== tb) return ta - tb;

  // For typo matches, lowest edit distance always wins first
  if (a.tier === 'typo' && a.totalEdits !== b.totalEdits) {
    return a.totalEdits - b.totalEdits;
  }

  // Within prefix / all_words / typo, current name ranks above old_name
  const sa = a.matchSource === 'old_name' ? 0 : 1;
  const sb = b.matchSource === 'old_name' ? 0 : 1;
  if (sa !== sb) return sb - sa;

  if (a.variantScore !== b.variantScore) {
    return b.variantScore - a.variantScore;
  }

  if (a.subScore !== b.subScore) {
    return b.subScore - a.subScore;
  }

  return compareCompanyTieBreak(a.indexed.record, b.indexed.record);
}

function toSearchResult(
  ev: CandidateEval,
  duplicateCountMap: Map<string, number>,
  cinQuery?: string,
): SearchResult {
  const rec = ev.indexed.record;
  const duplicateNameCount = duplicateCountMap.get(rec.name) ?? 1;
  const formerlyLabel =
    ev.matchSource === 'old_name' && rec.old_name ? `Formerly: ${rec.old_name}` : null;

  let companyNumberHighlights = [] as SearchResult['highlights']['company_number'];
  let nameHighlights = [] as SearchResult['highlights']['name'];
  let oldNameHighlights = [] as SearchResult['highlights']['old_name'];

  if (ev.matchSource === 'company_number' && cinQuery) {
    const mode =
      ev.tier === 'exact_cin' ? 'exact' : ev.tier === 'partial_cin' ? 'partial' : 'close';
    companyNumberHighlights = computeCinHighlights(rec.company_number, cinQuery, mode);
  } else if (ev.matchSource === 'name') {
    nameHighlights = computeTextHighlights(
      rec.name,
      ev.matchedTokens,
      ev.highlightMode,
      ev.prefixQuery,
    );
  } else if (ev.matchSource === 'old_name' && rec.old_name) {
    oldNameHighlights = computeTextHighlights(
      rec.old_name,
      ev.matchedTokens,
      ev.highlightMode,
      ev.prefixQuery,
    );
  }

  return {
    company: rec,
    tier: ev.tier,
    matchSource: ev.matchSource,
    isWeak: ev.isWeak,
    matchReason: ev.matchReason,
    formerlyLabel,
    duplicateNameCount,
    highlights: {
      company_number: companyNumberHighlights,
      name: nameHighlights,
      old_name: oldNameHighlights,
    },
    score: (10 - tierRank(ev.tier)) * 1000 + ev.variantScore * 10 - ev.totalEdits,
  };
}

export function matchesFilters(record: CompanyRecord, filters?: SearchFilters): boolean {
  if (!filters) return true;
  if (filters.states && filters.states.length > 0 && !filters.states.includes(record.state)) {
    return false;
  }
  if (
    filters.statuses &&
    filters.statuses.length > 0 &&
    !filters.statuses.includes(record.status)
  ) {
    return false;
  }
  return true;
}

export interface RankOutput {
  strong: SearchResult[];
  weak: SearchResult[];
  correctedQuery: string | null;
  brandFallbackName: string | null;
  brandFallback: SearchResult[];
}

function buildCorrectedQuery(ev: CandidateEval): string {
  const sourceText =
    ev.matchSource === 'old_name' && ev.indexed.record.old_name
      ? ev.indexed.record.old_name
      : ev.indexed.record.name;
  const sourceWords = sourceText.split(/\s+/).filter(Boolean);
  const used = new Set<number>();
  const displayWords: string[] = [];

  for (const token of ev.matchedTokens) {
    const idx = sourceWords.findIndex((w, i) => {
      if (used.has(i)) return false;
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      return clean === token;
    });
    if (idx >= 0) {
      used.add(idx);
      displayWords.push(sourceWords[idx].replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ''));
    } else {
      displayWords.push(token.charAt(0).toUpperCase() + token.slice(1));
    }
  }
  return displayWords.join(' ');
}

export function rankCompanies(
  parsed: ParsedQuery,
  indexedCompanies: IndexedCompany[],
  duplicateCountMap: Map<string, number>,
): RankOutput {
  if (!parsed.trimmed) {
    return { strong: [], weak: [], correctedQuery: null, brandFallbackName: null, brandFallback: [] };
  }

  // CIN mode
  if (parsed.cinTooShort) {
    return { strong: [], weak: [], correctedQuery: null, brandFallbackName: null, brandFallback: [] };
  }

  if (parsed.cinCandidate) {
    const qCin = parsed.cinCandidate;
    const exact: CandidateEval[] = [];
    const partial: CandidateEval[] = [];

    for (const item of indexedCompanies) {
      if (item.cinNorm === qCin) {
        exact.push({
          indexed: item,
          tier: 'exact_cin',
          matchSource: 'company_number',
          isWeak: false,
          matchReason: 'Exact company number match',
          variantScore: 0,
          subScore: 0,
          totalEdits: 0,
          matchedTokens: [],
          highlightMode: 'exact',
        });
      } else if (item.cinNorm.includes(qCin)) {
        const starts = item.cinNorm.startsWith(qCin) ? 1 : 0;
        partial.push({
          indexed: item,
          tier: 'partial_cin',
          matchSource: 'company_number',
          isWeak: false,
          matchReason: starts ? 'Company number starts with query' : 'Partial company number match',
          variantScore: 0,
          subScore: starts,
          totalEdits: 0,
          matchedTokens: [],
          highlightMode: 'exact',
        });
      }
    }

    if (exact.length > 0 || partial.length > 0) {
      const strongEvals = [...exact, ...partial].sort(compareEvals);
      return {
        strong: strongEvals.map((ev) => toSearchResult(ev, duplicateCountMap, qCin)),
        weak: [],
        correctedQuery: null,
        brandFallbackName: null,
        brandFallback: [],
      };
    }

    // 1-character error "Close number" only on full/near-full CINs (20-22 chars)
    if (qCin.length >= 20 && qCin.length <= 22) {
      const close: CandidateEval[] = [];
      for (const item of indexedCompanies) {
        if (damerauLevenshtein(qCin, item.cinNorm) === 1) {
          close.push({
            indexed: item,
            tier: 'close_cin',
            matchSource: 'company_number',
            isWeak: true,
            matchReason: 'Close number (1-character difference)',
            variantScore: 0,
            subScore: 0,
            totalEdits: 1,
            matchedTokens: [],
            highlightMode: 'exact',
          });
        }
      }
      close.sort(compareEvals);
      return {
        strong: [],
        weak: close.map((ev) => toSearchResult(ev, duplicateCountMap, qCin)),
        correctedQuery: null,
        brandFallbackName: null,
        brandFallback: [],
      };
    }

    return { strong: [], weak: [], correctedQuery: null, brandFallbackName: null, brandFallback: [] };
  }

  // Name / Old-Name mode
  const strongEvals: CandidateEval[] = [];
  const typoEvals: CandidateEval[] = [];

  for (const item of indexedCompanies) {
    const nameEval = evaluateField(item, item.nameNorm, 'name', parsed);
    const oldEval = item.oldNameNorm
      ? evaluateField(item, item.oldNameNorm, 'old_name', parsed)
      : null;

    let best: CandidateEval | null = null;
    if (nameEval && oldEval) {
      best = compareEvals(nameEval, oldEval) <= 0 ? nameEval : oldEval;
    } else {
      best = nameEval ?? oldEval;
    }

    if (!best) continue;
    if (best.isWeak) {
      typoEvals.push(best);
    } else {
      strongEvals.push(best);
    }
  }

  strongEvals.sort(compareEvals);
  typoEvals.sort(compareEvals);

  // If best typo match is 1 edit away, keep 1-edit candidates at the top and drop noisier 2-edit brands
  let filteredTypos = typoEvals;
  if (typoEvals.length > 0) {
    const minEdits = typoEvals[0].totalEdits;
    if (minEdits === 1) {
      filteredTypos = typoEvals.filter((ev) => ev.totalEdits === 1);
    }
  }

  // Brand-only fallback when brand + sector (2+ words) had no full match:
  // kept separate from "Did you mean" and explicitly labelled with the brand name.
  let brandFallbackName: string | null = null;
  let brandFallbackEvals: CandidateEval[] = [];
  if (
    strongEvals.length === 0 &&
    filteredTypos.length === 0 &&
    parsed.nameNorm.coreTokens.length >= 2
  ) {
    const brandTokens = Array.from(
      new Set(parsed.nameNorm.coreTokens.filter((t) => !SECTOR_WORDS.has(t))),
    );
    if (brandTokens.length === 1) {
      const bt = brandTokens[0];
      const matches: Array<{ ev: CandidateEval; dist: number; displayBrand: string }> = [];
      for (const item of indexedCompanies) {
        let bestBrandToken: string | null = null;
        let bestDist = Infinity;
        for (const ct of item.nameNorm.coreTokens) {
          if (SECTOR_WORDS.has(ct)) continue;
          if (ct === bt) {
            bestBrandToken = ct;
            bestDist = 0;
            break;
          }
          if (bt.length >= 4 && Math.abs(ct.length - bt.length) <= 1) {
            const d = damerauLevenshtein(bt, ct);
            if (d === 1 && d < bestDist) {
              bestDist = 1;
              bestBrandToken = ct;
            }
          }
        }
        if (bestBrandToken) {
          const displayWord =
            item.record.name.split(/\s+/).find((w) => w.toLowerCase() === bestBrandToken) ??
            bestBrandToken;
          matches.push({
            dist: bestDist,
            displayBrand: displayWord,
            ev: {
              indexed: item,
              tier: 'typo',
              matchSource: 'name',
              isWeak: true,
              matchReason: `Other ${displayWord} company`,
              variantScore: 0,
              subScore: 0,
              totalEdits: bestDist,
              matchedTokens: [bestBrandToken],
              highlightMode: 'tokens',
            },
          });
        }
      }
      if (matches.length > 0) {
        matches.sort((a, b) => a.dist - b.dist || compareEvals(a.ev, b.ev));
        const minDist = matches[0].dist;
        const bestMatches = matches.filter((m) => m.dist === minDist);
        brandFallbackName = bestMatches[0].displayBrand;
        brandFallbackEvals = bestMatches.map((m) => m.ev).slice(0, 5);
      }
    }
  }

  const correctedQuery =
    strongEvals.length === 0 && filteredTypos.length > 0
      ? buildCorrectedQuery(filteredTypos[0])
      : null;

  return {
    strong: strongEvals.map((ev) => toSearchResult(ev, duplicateCountMap)),
    weak: filteredTypos.map((ev) => toSearchResult(ev, duplicateCountMap)),
    correctedQuery,
    brandFallbackName,
    brandFallback: brandFallbackEvals.map((ev) => toSearchResult(ev, duplicateCountMap)),
  };
}
