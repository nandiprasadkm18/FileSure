import { parseNormalisedName, parseQuery } from './normaliser';
import { compareCompanyTieBreak, matchesFilters, rankCompanies } from './ranker';
import type {
  CompanyRecord,
  CompanyStatus,
  IndexedCompany,
  SearchFilters,
  SearchIndex,
  SearchResponse,
  SearchResult,
} from './types';

export const DEFAULT_PAGE_SIZE = 20;

/**
 * All 28 States and 8 Union Territories of India (36 total).
 * Uses "Delhi" to match the spelling recorded in data/companies.csv.
 */
export const INDIAN_STATES_AND_UTS: readonly string[] = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export class InMemorySearchIndex implements SearchIndex {
  private readonly records: CompanyRecord[];
  private readonly indexed: IndexedCompany[];
  private readonly byCin: Map<string, CompanyRecord>;
  private readonly duplicateCountMap: Map<string, number>;
  private readonly allStates: string[];
  private readonly allStatuses: CompanyStatus[];

  constructor(records: CompanyRecord[]) {
    this.records = [...records];
    this.byCin = new Map();
    this.duplicateCountMap = new Map();
    const stateSet = new Set<string>(INDIAN_STATES_AND_UTS);
    const statusSet = new Set<CompanyStatus>();

    for (const r of this.records) {
      this.byCin.set(r.company_number.toUpperCase(), r);
      this.duplicateCountMap.set(r.name, (this.duplicateCountMap.get(r.name) ?? 0) + 1);
      stateSet.add(r.state);
      statusSet.add(r.status);
    }

    this.allStates = [...stateSet].sort((a, b) => a.localeCompare(b));
    this.allStatuses = (['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'] as CompanyStatus[]).filter(
      (s) => statusSet.has(s),
    );

    this.indexed = this.records.map((record) => ({
      record,
      cinNorm: record.company_number.toUpperCase(),
      nameNorm: parseNormalisedName(record.name),
      oldNameNorm: record.old_name ? parseNormalisedName(record.old_name) : null,
    }));
  }

  public search(
    query: string,
    filters?: SearchFilters,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  ): SearchResponse {
    const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
    const safePageSize = Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : DEFAULT_PAGE_SIZE;
    const parsed = parseQuery(query);

    if (!parsed.trimmed) {
      // Browse mode when filters are applied without text query
      if ((filters?.states?.length ?? 0) > 0 || (filters?.statuses?.length ?? 0) > 0) {
        const filtered = this.records
          .filter((r) => matchesFilters(r, filters))
          .sort(compareCompanyTieBreak)
          .map(
            (r): SearchResult => ({
              company: r,
              tier: 'all_words',
              matchSource: 'name',
              isWeak: false,
              matchReason: 'Matched active filters',
              formerlyLabel: null,
              duplicateNameCount: this.duplicateCountMap.get(r.name) ?? 1,
              highlights: { company_number: [], name: [], old_name: [] },
              score: 100,
            }),
          );
        const start = (safePage - 1) * safePageSize;
        const paged = filtered.slice(start, start + safePageSize);
        return {
          query: parsed.trimmed,
          correctedQuery: null,
          results: paged,
          weakResults: [],
          formerlyHighlights: [],
          brandFallbackName: null,
          brandFallbackResults: [],
          totalStrong: filtered.length,
          totalWeak: 0,
          outsideFilterCount: 0,
          cinTooShort: false,
          page: safePage,
          pageSize: safePageSize,
          hasMore: start + paged.length < filtered.length,
        };
      }

      return {
        query: parsed.trimmed,
        correctedQuery: null,
        results: [],
        weakResults: [],
        formerlyHighlights: [],
        brandFallbackName: null,
        brandFallbackResults: [],
        totalStrong: 0,
        totalWeak: 0,
        outsideFilterCount: 0,
        cinTooShort: false,
        page: safePage,
        pageSize: safePageSize,
        hasMore: false,
      };
    }

    const { strong, weak, correctedQuery, brandFallbackName, brandFallback } = rankCompanies(
      parsed,
      this.indexed,
      this.duplicateCountMap,
    );

    const hasActiveFilter = Boolean(
      (filters?.states?.length ?? 0) > 0 || (filters?.statuses?.length ?? 0) > 0,
    );
    const filteredStrong = hasActiveFilter
      ? strong.filter((r) => matchesFilters(r.company, filters))
      : strong;
    const filteredWeak = hasActiveFilter
      ? weak.filter((r) => matchesFilters(r.company, filters))
      : weak;
    const filteredBrandFallback = hasActiveFilter
      ? brandFallback.filter((r) => matchesFilters(r.company, filters))
      : brandFallback;

    const outsideFilterCount = hasActiveFilter
      ? strong.length +
        weak.length +
        brandFallback.length -
        (filteredStrong.length + filteredWeak.length + filteredBrandFallback.length)
      : 0;

    const start = (safePage - 1) * safePageSize;
    const pagedResults = filteredStrong.slice(start, start + safePageSize);

    // Ensure old_name matches remain visible on page 1 even on broad 1-word queries
    let formerlyHighlights: SearchResult[] = [];
    if (safePage === 1) {
      const shownCins = new Set(pagedResults.map((r) => r.company.company_number));
      const hiddenOldMatches = filteredStrong.filter(
        (r) => r.matchSource === 'old_name' && !shownCins.has(r.company.company_number),
      );
      formerlyHighlights = hiddenOldMatches.slice(0, 5);
    }

    return {
      query: parsed.trimmed,
      correctedQuery:
        safePage === 1 && filteredStrong.length === 0 && filteredWeak.length > 0
          ? correctedQuery
          : null,
      results: pagedResults,
      weakResults: safePage === 1 ? filteredWeak : [],
      formerlyHighlights,
      brandFallbackName:
        safePage === 1 && filteredBrandFallback.length > 0 ? brandFallbackName : null,
      brandFallbackResults: safePage === 1 ? filteredBrandFallback : [],
      totalStrong: filteredStrong.length,
      totalWeak: filteredWeak.length,
      outsideFilterCount,
      cinTooShort: parsed.cinTooShort,
      page: safePage,
      pageSize: safePageSize,
      hasMore: start + pagedResults.length < filteredStrong.length,
    };
  }

  public getByCompanyNumber(companyNumber: string): CompanyRecord | null {
    const clean = companyNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return this.byCin.get(clean) ?? null;
  }

  public getAllStates(): string[] {
    return [...this.allStates];
  }

  public getAllStatuses(): CompanyStatus[] {
    return [...this.allStatuses];
  }

  public getExampleQueries(): string[] {
    // 3 real examples showcasing duplicate disambiguation, old_name lookup, and CIN lookup
    return [
      'Manthan Logistics Private Limited',
      'Everline Foods Pvt Ltd',
      'U63241UP2023PTC100000',
    ];
  }

  public getTotalCount(): number {
    return this.records.length;
  }
}
