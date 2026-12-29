'use client';

import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { MAX_QUERY_LENGTH, sanitizeRawQuery } from '@/lib/apiValidation';
import type { CompanyStatus, SearchResponse, SearchResult } from '@/search/types';
import { CompanyCard } from './CompanyCard';

interface SearchWorkspaceProps {
  states: string[];
  statuses: CompanyStatus[];
  examples: string[];
  totalCompanies: number;
  initialQuery: string;
  initialState: string;
  initialStatus: string;
  initialData: SearchResponse | null;
}

function buildSearchUrl(q: string, state: string, status: string): string {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (state) params.set('state', state);
  if (status) params.set('status', status);
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

export function SearchWorkspace({
  states,
  statuses,
  examples,
  totalCompanies,
  initialQuery,
  initialState,
  initialStatus,
  initialData,
}: SearchWorkspaceProps) {
  const router = useRouter();
  const inputId = useId();
  const stateSelectId = useId();
  const statusSelectId = useId();
  const helperId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const isFirstRenderRef = useRef(true);
  const lastDispatchedKeyRef = useRef<string | null>(
    initialQuery || initialState || initialStatus
      ? `${initialQuery}\0${initialState}\0${initialStatus}`
      : null,
  );

  const [rawInput, setRawInput] = useState(initialQuery);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(
    Boolean(initialState || initialStatus),
  );

  const [data, setData] = useState<SearchResponse | null>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const sanitizedInput = useMemo(() => sanitizeRawQuery(rawInput), [rawInput]);
  const isOverLimit = sanitizedInput.length > MAX_QUERY_LENGTH;
  const effectiveQuery = useMemo(
    () => (isOverLimit ? sanitizedInput.slice(0, MAX_QUERY_LENGTH).trim() : sanitizedInput),
    [isOverLimit, sanitizedInput],
  );
  const isOneChar = effectiveQuery.length === 1;

  const hasActiveFilters = Boolean(stateFilter || statusFilter);
  const activeFilterCount = (stateFilter ? 1 : 0) + (statusFilter ? 1 : 0);

  const currentReturnHref = useMemo(
    () => buildSearchUrl(effectiveQuery, stateFilter, statusFilter),
    [effectiveQuery, stateFilter, statusFilter],
  );

  const allNavigableResults = useMemo<SearchResult[]>(() => {
    if (!data) return [];
    return [...data.results, ...data.formerlyHighlights, ...data.weakResults];
  }, [data]);

  const executeSearch = useCallback(
    async (
      q: string,
      st: string,
      stat: string,
      pageNum: number,
      append: boolean,
    ) => {
      lastDispatchedKeyRef.current = `${q}\0${st}\0${stat}`;
      if (!q && !st && !stat) {
        abortRef.current?.abort();
        setIsLoading(false);
        setIsLoadingMore(false);
        setErrorMsg(null);
        setData(null);
        setSelectedIndex(-1);
        return;
      }

      if (q.length === 1 && !st && !stat) {
        abortRef.current?.abort();
        setIsLoading(false);
        setIsLoadingMore(false);
        setErrorMsg(null);
        setData(null);
        setSelectedIndex(-1);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg(null);

      try {
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        if (st) params.set('state', st);
        if (stat) params.set('status', stat);
        params.set('page', String(pageNum));

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });

        const payload = await res.json();
        if (reqId !== requestSeqRef.current) return;

        if (!res.ok) {
          setErrorMsg(payload?.error || 'Search failed. Please try again.');
          if (!append) setData(null);
          return;
        }

        const nextResp = payload as SearchResponse;
        if (append) {
          setData((prev) =>
            prev
              ? {
                  ...nextResp,
                  results: [...prev.results, ...nextResp.results],
                  weakResults: prev.weakResults,
                  formerlyHighlights: prev.formerlyHighlights,
                }
              : nextResp,
          );
        } else {
          setData(nextResp);
          setSelectedIndex(-1);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (reqId !== requestSeqRef.current) return;
        setErrorMsg('Unable to reach the search service. Please check your connection and retry.');
      } finally {
        if (reqId === requestSeqRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [],
  );

  // Sync URL and debounce search (200ms)
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      // On browser Back navigation, Next.js Router Cache may pass stale props even though
      // window.location.search already holds the updated query/filter params from replaceState.
      const sp = new URLSearchParams(window.location.search);
      const urlQ = sp.get('q') ?? '';
      const urlState = sp.get('state') ?? '';
      const urlStatus = sp.get('status') ?? '';
      if (urlQ !== initialQuery || urlState !== initialState || urlStatus !== initialStatus) {
        setRawInput(urlQ);
        setStateFilter(urlState);
        setStatusFilter(urlStatus);
        if (urlState || urlStatus) setFiltersOpenMobile(true);
        void executeSearch(urlQ, urlState, urlStatus, 1, false);
      }
      return;
    }

    const nextUrl = buildSearchUrl(effectiveQuery, stateFilter, statusFilter);
    window.history.replaceState(null, '', nextUrl);

    const key = `${effectiveQuery}\0${stateFilter}\0${statusFilter}`;
    if (lastDispatchedKeyRef.current === key) {
      return;
    }

    if (isOneChar && !hasActiveFilters) {
      abortRef.current?.abort();
      setIsLoading(false);
      setErrorMsg(null);
      setData(null);
      setSelectedIndex(-1);
      return;
    }

    const timer = window.setTimeout(() => {
      void executeSearch(effectiveQuery, stateFilter, statusFilter, 1, false);
    }, 200);

    return () => window.clearTimeout(timer);
  }, [
    effectiveQuery,
    stateFilter,
    statusFilter,
    isOneChar,
    hasActiveFilters,
    executeSearch,
    initialQuery,
    initialState,
    initialStatus,
  ]);

  // Support browser back/forward on searchParams if user navigated with pushState
  useEffect(() => {
    const onPopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('q') ?? '';
      const st = sp.get('state') ?? '';
      const stat = sp.get('status') ?? '';
      setRawInput(q);
      setStateFilter(st);
      setStatusFilter(stat);
      void executeSearch(q, st, stat, 1, false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [executeSearch]);

  // Global "/" shortcut to focus search
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          inputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const handleClearAll = useCallback(() => {
    lastDispatchedKeyRef.current = '\0\0';
    setRawInput('');
    setStateFilter('');
    setStatusFilter('');
    setErrorMsg(null);
    setData(null);
    setSelectedIndex(-1);
    window.history.replaceState(null, '', '/');
    inputRef.current?.focus();
  }, []);

  const handleClearFilters = useCallback(() => {
    setStateFilter('');
    setStatusFilter('');
    setSelectedIndex(-1);
  }, []);

  const handleExampleClick = useCallback(
    (example: string) => {
      setRawInput(example);
      setSelectedIndex(-1);
      const nextUrl = buildSearchUrl(example, stateFilter, statusFilter);
      window.history.pushState(null, '', nextUrl);
      void executeSearch(example, stateFilter, statusFilter, 1, false);
      inputRef.current?.focus();
    },
    [stateFilter, statusFilter, executeSearch],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setRawInput('');
      setErrorMsg(null);
      setData(null);
      setSelectedIndex(-1);
      inputRef.current?.focus();
      return;
    }

    if (e.key === 'ArrowDown' && allNavigableResults.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < allNavigableResults.length - 1 ? prev + 1 : 0,
      );
      return;
    }

    if (e.key === 'ArrowUp' && allNavigableResults.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : allNavigableResults.length - 1,
      );
      return;
    }

    if (e.key === 'Enter') {
      if (selectedIndex >= 0 && allNavigableResults[selectedIndex]) {
        e.preventDefault();
        const chosen = allNavigableResults[selectedIndex];
        router.push(
          `/company/${encodeURIComponent(chosen.company.company_number)}?returnTo=${encodeURIComponent(currentReturnHref)}`,
        );
      } else if (!isOneChar) {
        e.preventDefault();
        void executeSearch(effectiveQuery, stateFilter, statusFilter, 1, false);
      }
    }
  };

  const liveAnnouncement = useMemo(() => {
    if (isLoading) return 'Searching companies…';
    if (errorMsg) return errorMsg;
    if (isOneChar && !hasActiveFilters) {
      return 'Enter at least 2 characters to search by name, or 6 characters for a partial CIN.';
    }
    if (!data) return '';
    if (data.totalStrong === 0 && data.totalWeak === 0) {
      if (data.outsideFilterCount > 0) {
        return `No matches in current filters. ${data.outsideFilterCount} matches exist outside these filters.`;
      }
      return `No companies matched ${data.query}.`;
    }
    return `Showing ${data.results.length} of ${data.totalStrong} matching companies${
      data.totalWeak > 0 ? `, plus ${data.totalWeak} close suggestions` : ''
    }.`;
  }, [isLoading, errorMsg, isOneChar, hasActiveFilters, data]);

  const activeDescendantId =
    selectedIndex >= 0 && allNavigableResults[selectedIndex]
      ? `company-option-${allNavigableResults[selectedIndex].company.company_number}`
      : undefined;

  const isEmptyIdle = !effectiveQuery && !hasActiveFilters && !isLoading && !errorMsg;

  return (
    <div
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
      onKeyDown={handleKeyDown}
    >
      {/* Editorial masthead */}
      <header className="text-center">
        <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-[#17594a]">
          FileSure · Registry Lookup
        </p>
        <h1 className="mt-2 text-[34px] font-semibold leading-tight tracking-tight text-[#1a1d23] sm:text-[42px]">
          Company Search
        </h1>
        <p id={helperId} className="mx-auto mt-2 max-w-xl text-[18px] text-[#4a505c]">
          Search {totalCompanies} companies by current name, former name, or 21-character CIN.
        </p>
      </header>

      {/* Search box & examples */}
      <section aria-label="Company search controls" className="mt-7">
        <label htmlFor={inputId} className="sr-only">
          Search by company name, former name, or CIN
        </label>
        <div className="relative flex items-center rounded-xl border border-[#cfc8ba] bg-white shadow-xs focus-within:border-[#17594a] focus-within:ring-2 focus-within:ring-[#17594a]/20">
          <span aria-hidden="true" className="pl-4 text-[#5a606d]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={allNavigableResults.length > 0}
            aria-controls="company-search-results"
            aria-activedescendant={activeDescendantId}
            aria-describedby={helperId}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setSelectedIndex(-1);
            }}
            placeholder="Try “Manthan Logistics”, “Everline Foods Pvt Ltd”, or a CIN…"
            autoComplete="off"
            spellCheck={false}
            className="min-h-[52px] w-full min-w-0 bg-transparent px-3 py-3 text-[19px] text-[#1a1d23] placeholder:text-[#6f7684] focus:outline-none"
          />
          {rawInput && (
            <button
              type="button"
              onClick={handleClearAll}
              aria-label="Clear search query"
              className="mr-1.5 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg px-3 text-[15px] font-medium text-[#4a505c] hover:bg-[#f3efe7] hover:text-[#1a1d23] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
            >
              Clear
            </button>
          )}
          <span
            aria-hidden="true"
            className="mr-3 hidden rounded border border-[#ded8cc] bg-[#faf8f4] px-2 py-0.5 text-[13px] text-[#5a606d] sm:inline-block"
          >
            /
          </span>
        </div>

        {/* Over-200-char warning */}
        {isOverLimit && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-[#f0cf88] bg-[#fef7e4] px-3.5 py-2 text-[15px] text-[#6c3807]"
          >
            Search queries are capped at {MAX_QUERY_LENGTH} characters (received{' '}
            {sanitizedInput.length}). Searching the first {MAX_QUERY_LENGTH} characters only.
          </p>
        )}

        {/* 3 clickable examples */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[15px]">
          <span className="text-[#4a505c]">Examples:</span>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => handleExampleClick(ex)}
              className="tabular-lining min-h-[44px] rounded-full border border-[#dcd5c8] bg-white px-3.5 py-1.5 text-[15px] font-medium text-[#1a1d23] transition-colors hover:border-[#17594a] hover:bg-[#e9f3f0] hover:text-[#114237] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* State & Status filters */}
        <div className="mt-4">
          <div className="flex items-center justify-between sm:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpenMobile((o) => !o)}
              aria-expanded={filtersOpenMobile}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#d6cfc2] bg-white px-4 py-2 text-[16px] font-medium text-[#1a1d23] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
            >
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              <span aria-hidden="true">{filtersOpenMobile ? '▲' : '▼'}</span>
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="min-h-[44px] px-3 text-[15px] font-medium text-[#17594a] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
              >
                Clear filters
              </button>
            )}
          </div>

          <div
            className={`${
              filtersOpenMobile ? 'mt-3 grid' : 'hidden'
            } grid-cols-1 gap-3 sm:mt-0 sm:grid sm:grid-cols-[1fr_1fr_auto] sm:items-end`}
          >
            <div>
              <label
                htmlFor={stateSelectId}
                className="mb-1 block text-[14px] font-medium text-[#4a505c]"
              >
                State
              </label>
              <select
                id={stateSelectId}
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setSelectedIndex(-1);
                }}
                className="min-h-[44px] w-full rounded-lg border border-[#d6cfc2] bg-white px-3 py-2 text-[16px] text-[#1a1d23] focus:border-[#17594a] focus:outline-none focus:ring-2 focus:ring-[#17594a]/20"
              >
                <option value="">All states ({states.length})</option>
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={statusSelectId}
                className="mb-1 block text-[14px] font-medium text-[#4a505c]"
              >
                Status
              </label>
              <select
                id={statusSelectId}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setSelectedIndex(-1);
                }}
                className="min-h-[44px] w-full rounded-lg border border-[#d6cfc2] bg-white px-3 py-2 text-[16px] text-[#1a1d23] focus:border-[#17594a] focus:outline-none focus:ring-2 focus:ring-[#17594a]/20"
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden sm:block">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-[44px] rounded-lg border border-[#d6cfc2] bg-white px-4 py-2 text-[15px] font-medium text-[#17594a] hover:bg-[#e9f3f0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Screen-reader live region */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Main dynamic results / state region */}
      <main id="company-search-results" className="mt-7 space-y-5">
        {/* State 1: Empty */}
        {isEmptyIdle && (
          <div className="rounded-xl border border-[#e2ddd3] bg-white/90 p-5 text-[17px] text-[#3a404c]">
            <h2 className="text-[20px] font-semibold text-[#1a1d23]">
              How to verify a company quickly
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                Type a <strong>current or former company name</strong>—minor typos,{' '}
                <code>Pvt Ltd</code> vs <code>Private Limited</code>, and split brand words (like{' '}
                <em>blue peak</em>) are handled automatically.
              </li>
              <li>
                Paste a full <strong>21-character CIN</strong> or any <strong>6+ character fragment</strong>{' '}
                (such as <code>MH2014</code> or <code>100000</code>).
              </li>
              <li>
                Multiple entities often share the exact same registered name; compare{' '}
                <strong>CIN, state, status, incorporation date, and paid-up capital</strong> on each card.
              </li>
            </ul>
          </div>
        )}

        {/* State 2: One character */}
        {isOneChar && !hasActiveFilters && !isLoading && (
          <div className="rounded-xl border border-[#e2ddd3] bg-white p-5 text-[17px] text-[#3a404c]">
            <p className="font-medium text-[#1a1d23]">
              Please type a bit more to search.
            </p>
            <p className="mt-1 text-[16px] text-[#4a505c]">
              Enter at least <strong>2 characters</strong> for a company name, or{' '}
              <strong>6+ characters</strong> for a partial CIN.
            </p>
          </div>
        )}

        {/* State 3: Loading skeleton without layout jump */}
        {isLoading && (
          <div aria-busy="true" aria-label="Loading search results" className="space-y-3">
            {[0, 1, 2].map((k) => (
              <div
                key={k}
                className="h-[154px] animate-pulse rounded-xl border border-[#e2ddd3] bg-white p-5"
              >
                <div className="h-6 w-2/3 rounded bg-[#ece7dc]" />
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="h-8 rounded bg-[#f2eee6]" />
                  <div className="h-8 rounded bg-[#f2eee6]" />
                  <div className="h-8 rounded bg-[#f2eee6]" />
                  <div className="h-8 rounded bg-[#f2eee6]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* State 8: Server or network error */}
        {errorMsg && !isLoading && (
          <div
            role="alert"
            className="rounded-xl border border-[#f4b6b6] bg-[#fdecec] p-5 text-[#7f1d1d]"
          >
            <p className="font-semibold text-[18px]">Search temporarily unavailable</p>
            <p className="mt-1 text-[16px]">{errorMsg}</p>
            <button
              type="button"
              onClick={() => void executeSearch(effectiveQuery, stateFilter, statusFilter, 1, false)}
              className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#7f1d1d] px-4 py-2 text-[16px] font-medium text-white hover:bg-[#5f1414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7f1d1d]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Results loaded */}
        {!isLoading && !errorMsg && data && (
          <>
            {/* State 5: Filters hide all matches */}
            {data.totalStrong === 0 && data.totalWeak === 0 && data.outsideFilterCount > 0 && (
              <div className="rounded-xl border border-[#e2ddd3] bg-white p-5">
                <h2 className="text-[20px] font-semibold text-[#1a1d23]">
                  <span className="tabular-lining">{data.outsideFilterCount}</span>{' '}
                  {data.outsideFilterCount === 1 ? 'match' : 'matches'} outside these filters
                </h2>
                <p className="mt-1 text-[16px] text-[#4a505c]">
                  No companies matched{' '}
                  {data.query ? (
                    <>
                      “<span className="break-words font-medium text-[#1a1d23]">{data.query}</span>”
                    </>
                  ) : (
                    'your query'
                  )}{' '}
                  within the selected state/status filters.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#17594a] px-4 py-2 text-[16px] font-medium text-white hover:bg-[#114237] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* State 4 & 7: No matches at all */}
            {data.totalStrong === 0 && data.totalWeak === 0 && data.outsideFilterCount === 0 && (
              <div className="rounded-xl border border-[#e2ddd3] bg-white p-5">
                <h2 className="text-[21px] font-semibold text-[#1a1d23]">
                  No matches for “
                  <span className="break-words">{data.query || 'selected filters'}</span>”
                </h2>
                {data.cinTooShort ? (
                  <p className="mt-2 text-[16px] text-[#4a505c]">
                    Partial CIN searches require at least <strong>6 alphanumeric characters</strong>{' '}
                    (for example <code>U63241</code>, <code>MH2014</code>, or <code>100000</code>).
                  </p>
                ) : (
                  <p className="mt-2 text-[16px] text-[#4a505c]">
                    We searched current names, former names, and company numbers across all{' '}
                    {totalCompanies} records.
                  </p>
                )}
                <div className="mt-3 border-t border-[#efeae1] pt-3 text-[16px] text-[#3a404c]">
                  <p className="font-medium text-[#1a1d23]">Try next:</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    <li>Use fewer words—for example, just the primary brand name</li>
                    <li>Check spelling or search by a former company name</li>
                    <li>Enter a full 21-character CIN or a 6+ character fragment</li>
                    {hasActiveFilters && <li>Clear your state or status filter</li>}
                  </ul>
                </div>
              </div>
            )}

            {/* Strong results list */}
            {data.results.length > 0 && (
              <section aria-label="Matching companies">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-[16px] text-[#4a505c]">
                  <p className="tabular-lining">
                    Showing <strong className="text-[#1a1d23]">{data.results.length}</strong> of{' '}
                    <strong className="text-[#1a1d23]">{data.totalStrong}</strong>{' '}
                    {data.totalStrong === 1 ? 'company' : 'companies'}
                    {data.outsideFilterCount > 0 && (
                      <span> ({data.outsideFilterCount} more outside active filters)</span>
                    )}
                  </p>
                  {data.outsideFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="min-h-[44px] text-[15px] font-medium text-[#17594a] underline underline-offset-4"
                    >
                      Show all ({data.totalStrong + data.outsideFilterCount})
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {data.results.map((res, idx) => (
                    <CompanyCard
                      key={`${res.company.company_number}-${res.matchSource}`}
                      id={`company-option-${res.company.company_number}`}
                      result={res}
                      isSelected={selectedIndex === idx}
                      returnHref={currentReturnHref}
                    />
                  ))}
                </div>

                {/* Page 1 Formerly highlights when >20 current hits filled page 1 */}
                {data.formerlyHighlights.length > 0 && (
                  <div className="mt-6 rounded-xl border border-[#d6cfc2] bg-[#f7f4ec] p-4">
                    <h2 className="text-[18px] font-semibold text-[#1a1d23]">
                      Formerly matching ({data.formerlyHighlights.length} shown on page 1)
                    </h2>
                    <p className="mt-0.5 text-[15px] text-[#4a505c]">
                      These companies previously operated under a matching name before renaming.
                    </p>
                    <div className="mt-3 space-y-3">
                      {data.formerlyHighlights.map((res, fIdx) => {
                        const globalIdx = data.results.length + fIdx;
                        return (
                          <CompanyCard
                            key={`formerly-${res.company.company_number}`}
                            id={`company-option-${res.company.company_number}`}
                            result={res}
                            isSelected={selectedIndex === globalIdx}
                            returnHref={currentReturnHref}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* State 9: Too many results -> Load more */}
                {data.hasMore && (
                  <div className="mt-5 flex justify-center">
                    <button
                      type="button"
                      disabled={isLoadingMore}
                      onClick={() =>
                        void executeSearch(
                          effectiveQuery,
                          stateFilter,
                          statusFilter,
                          data.page + 1,
                          true,
                        )
                      }
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[#17594a] bg-white px-6 py-2.5 text-[16px] font-medium text-[#17594a] transition-colors hover:bg-[#e9f3f0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
                    >
                      {isLoadingMore
                        ? 'Loading more…'
                        : `Load more (${data.totalStrong - data.results.length} remaining)`}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Weak / Did you mean / Close number section (strictly separated from strong results) */}
            {data.weakResults.length > 0 && (
              <section
                aria-label="Suggested close matches"
                className="rounded-xl border border-[#ebd7ad] bg-[#fefaf0] p-4 sm:p-5"
              >
                <div className="mb-3">
                  <h2 className="text-[19px] font-semibold text-[#6c3807]">
                    {data.weakResults[0].tier === 'close_cin'
                      ? 'Close number (not an exact CIN match)'
                      : 'Did you mean'}
                  </h2>
                  <p className="text-[15px] text-[#7c4a15]">
                    {data.weakResults[0].tier === 'close_cin'
                      ? 'Found a company number differing by 1 character. Verify carefully before relying on it.'
                      : data.totalStrong === 0
                        ? `No exact matches for “${data.query}”. Showing closest spelling matches:`
                        : 'Weaker spelling suggestions (kept separate from strong matches above):'}
                  </p>
                </div>

                <div className="space-y-3">
                  {data.weakResults.map((res, wIdx) => {
                    const globalIdx =
                      data.results.length + data.formerlyHighlights.length + wIdx;
                    return (
                      <CompanyCard
                        key={`weak-${res.company.company_number}`}
                        id={`company-option-${res.company.company_number}`}
                        result={res}
                        isSelected={selectedIndex === globalIdx}
                        returnHref={currentReturnHref}
                      />
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
