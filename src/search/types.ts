export type CompanyStatus =
  | 'Active'
  | 'Amalgamated'
  | 'Strike Off'
  | 'Under Liquidation';

export type EntityForm = 'Private Limited' | 'Limited';

export type LegalFormIntent = 'private' | 'public' | 'none';

export interface CompanyRecord {
  company_number: string;
  name: string;
  old_name: string;
  state: string;
  incorporated: string; // YYYY-MM-DD
  status: CompanyStatus;
  paid_up_capital_inr: number;
  entity_form: EntityForm;
}

export interface NormalisedName {
  raw: string;
  normalised: string;
  tokens: string[];
  coreTokens: string[];
  coreWithoutLegalTokens: string[];
  coreCompact: string;
  hasIndia: boolean;
  legalForm: LegalFormIntent;
}

export interface IndexedCompany {
  record: CompanyRecord;
  cinNorm: string;
  nameNorm: NormalisedName;
  oldNameNorm: NormalisedName | null;
}

export interface ParsedQuery {
  raw: string;
  trimmed: string;
  cinCandidate: string | null;
  cinTooShort: boolean;
  nameNorm: NormalisedName;
  mergedCoreCandidates: string[][];
}

export type MatchTier =
  | 'exact_cin'
  | 'partial_cin'
  | 'close_cin'
  | 'exact_current_name'
  | 'exact_old_name'
  | 'prefix'
  | 'all_words'
  | 'typo';

export type MatchSource = 'company_number' | 'name' | 'old_name';

export interface HighlightSpan {
  start: number;
  end: number;
}

export interface SearchResult {
  company: CompanyRecord;
  tier: MatchTier;
  matchSource: MatchSource;
  isWeak: boolean;
  matchReason: string;
  formerlyLabel: string | null;
  duplicateNameCount: number;
  highlights: {
    company_number: HighlightSpan[];
    name: HighlightSpan[];
    old_name: HighlightSpan[];
  };
  score: number;
}

export interface SearchFilters {
  states?: string[];
  statuses?: CompanyStatus[];
}

export interface SearchResponse {
  query: string;
  correctedQuery: string | null;
  results: SearchResult[];
  weakResults: SearchResult[];
  formerlyHighlights: SearchResult[];
  brandFallbackName: string | null;
  brandFallbackResults: SearchResult[];
  totalStrong: number;
  totalWeak: number;
  outsideFilterCount: number;
  cinTooShort: boolean;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface SearchIndex {
  search(query: string, filters?: SearchFilters, page?: number, pageSize?: number): SearchResponse;
  getByCompanyNumber(companyNumber: string): CompanyRecord | null;
  getAllStates(): string[];
  getAllStatuses(): CompanyStatus[];
  getExampleQueries(): string[];
  getTotalCount(): number;
}
