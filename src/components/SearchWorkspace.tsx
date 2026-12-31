'use client';

import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { MAX_QUERY_LENGTH, parseMultiParam, sanitizeRawQuery } from '@/lib/apiValidation';
import type { CompanyStatus, SearchResponse, SearchResult } from '@/search/types';
import { CompanyCard } from './CompanyCard';
import { MultiSelectFilter, type MultiSelectOption } from './MultiSelectFilter';

interface SearchWorkspaceProps {
  states: string[];
  statuses: CompanyStatus[];
  examples: string[];
  totalCompanies: number;
  initialQuery: string;
  initialStates: string[];
  initialStatuses: CompanyStatus[];
  initialData: SearchResponse | null;
}

const EXAMPLE_LABELS = ['Name', 'Former name', 'Number'] as const;
const MAX_ECHO_LENGTH = 60;

const STATUS_DOTS: Record<CompanyStatus, string> = {
  Active: 'bg-[#176938]',
  Amalgamated: 'bg-[#1d4ed8]',
  'Strike Off': 'bg-[#b91c1c]',
  'Under Liquidation': 'bg-[#b45309]',
};

function truncateEcho(text: string): string {
  if (text.length <= MAX_ECHO_LENGTH) return text;
  return `${text.slice(0, MAX_ECHO_LENGTH - 1)}…`;
}

function buildSearchUrl(q: string, states: string[], statuses: string[]): string {
  const params = new URLSearchParams();
  if (q && q.length <= MAX_QUERY_LENGTH) params.set('q', q);
  if (states.length > 0) params.set('state', states.join(','));
  if (statuses.length > 0) params.set('status', statuses.join(','));
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

function makeFilterKey(q: string, states: string[], statuses: string[]): string {
  return `${q}\0${states.join('|')}\0${statuses.join('|')}`;
}

export function SearchWorkspace({
  states,
  statuses,
  examples,
  totalCompanies,
  initialQuery,
  initialStates,
  initialStatuses,
  initialData,
}: SearchWorkspaceProps) {
  const router = useRouter();
  const inputId = useId();
  const helperId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const isFirstRenderRef = useRef(true);
  const lastDispatchedKeyRef = useRef<string | null>(
    initialData || initialQuery.length > MAX_QUERY_LENGTH
      ? makeFilterKey(initialQuery, initialStates, initialStatuses)
      : null,
  );

  const [rawInput, setRawInput] = useState(initialQuery);
  const [selectedStates, setSelectedStates] = useState<string[]>(initialStates);
  const [selectedStatuses, setSelectedStatuses] = useState<CompanyStatus[]>(initialStatuses);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);

  const [data, setData] = useState<SearchResponse | null>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isStickyPinned, setIsStickyPinned] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const sanitizedInput = useMemo(() => sanitizeRawQuery(rawInput), [rawInput]);
  const isOverLimit = sanitizedInput.length > MAX_QUERY_LENGTH;
  const effectiveQuery = isOverLimit ? '' : sanitizedInput;
  const isOneChar = !isOverLimit && effectiveQuery.length === 1;

  const activeFilterCount = selectedStates.length + selectedStatuses.length;
  const hasActiveFilters = activeFilterCount > 0;
  const hasActiveSession = Boolean(sanitizedInput.length > 0 || hasActiveFilters);
  const selectedStatesLabel = selectedStates.join(', ');
  const selectedStatusesLabel = selectedStatuses.join(', ');

  const currentReturnHref = useMemo(
    () => buildSearchUrl(effectiveQuery, selectedStates, selectedStatuses),
    [effectiveQuery, selectedStates, selectedStatuses],
  );

  const stateOptions = useMemo<MultiSelectOption[]>(
    () => states.map((value) => ({ value })),
    [states],
  );

  const statusOptions = useMemo<MultiSelectOption[]>(
    () =>
      statuses.map((value) => ({
        value,
        dotClass: STATUS_DOTS[value],
      })),
    [statuses],
  );

  const allNavigableResults = useMemo<SearchResult[]>(() => {
    if (!data) return [];
    return [
      ...data.results,
      ...data.formerlyHighlights,
      ...data.weakResults,
      ...data.brandFallbackResults,
    ];
  }, [data]);

  const executeSearch = useCallback(
    async (
      q: string,
      st: string[],
      stat: CompanyStatus[],
      pageNum: number,
      append: boolean,
    ) => {
      lastDispatchedKeyRef.current = makeFilterKey(q, st, stat);
      if (q.length > MAX_QUERY_LENGTH) {
        abortRef.current?.abort();
        setIsLoading(false);
        setIsLoadingMore(false);
        setErrorMsg(null);
        setData(null);
        setSelectedIndex(-1);
        return;
      }

      if (!q && st.length === 0 && stat.length === 0) {
        abortRef.current?.abort();
        setIsLoading(false);
        setIsLoadingMore(false);
        setErrorMsg(null);
        setData(null);
        setSelectedIndex(-1);
        return;
      }

      if (q.length === 1 && st.length === 0 && stat.length === 0) {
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
        if (st.length > 0) params.set('state', st.join(','));
        if (stat.length > 0) params.set('status', stat.join(','));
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
                brandFallbackName: prev.brandFallbackName,
                brandFallbackResults: prev.brandFallbackResults,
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
      const sp = new URLSearchParams(window.location.search);
      const urlQ = sp.get('q') ?? '';
      const urlStates = parseMultiParam(sp, 'state').filter((s) => states.includes(s));
      const urlStatuses = parseMultiParam(sp, 'status').filter((s): s is CompanyStatus =>
        statuses.includes(s as CompanyStatus),
      );
      if (
        makeFilterKey(urlQ, urlStates, urlStatuses) !==
        makeFilterKey(initialQuery, initialStates, initialStatuses)
      ) {
        setRawInput(urlQ);
        setSelectedStates(urlStates);
        setSelectedStatuses(urlStatuses);
        void executeSearch(urlQ, urlStates, urlStatuses, 1, false);
      }
      return;
    }

    if (isOverLimit) {
      abortRef.current?.abort();
      setIsLoading(false);
      setIsLoadingMore(false);
      setErrorMsg(null);
      setData(null);
      setSelectedIndex(-1);
      lastDispatchedKeyRef.current = makeFilterKey(
        sanitizedInput,
        selectedStates,
        selectedStatuses,
      );
      window.history.replaceState(null, '', buildSearchUrl('', selectedStates, selectedStatuses));
      return;
    }

    const nextUrl = buildSearchUrl(effectiveQuery, selectedStates, selectedStatuses);
    window.history.replaceState(null, '', nextUrl);

    const key = makeFilterKey(effectiveQuery, selectedStates, selectedStatuses);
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
      void executeSearch(effectiveQuery, selectedStates, selectedStatuses, 1, false);
    }, 200);

    return () => window.clearTimeout(timer);
  }, [
    isOverLimit,
    sanitizedInput,
    effectiveQuery,
    selectedStates,
    selectedStatuses,
    isOneChar,
    hasActiveFilters,
    executeSearch,
    initialQuery,
    initialStates,
    initialStatuses,
    states,
    statuses,
  ]);

  // Support browser back/forward on searchParams
  useEffect(() => {
    const onPopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('q') ?? '';
      const st = parseMultiParam(sp, 'state').filter((s) => states.includes(s));
      const stat = parseMultiParam(sp, 'status').filter((s): s is CompanyStatus =>
        statuses.includes(s as CompanyStatus),
      );
      setRawInput(q);
      setSelectedStates(st);
      setSelectedStatuses(stat);
      void executeSearch(q, st, stat, 1, false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [executeSearch, states, statuses]);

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

  // Track scroll position so sticky bar elevates and Back-to-top appears once scrolled down
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsStickyPinned(y > 48);
      setShowBackToTop(y > 160);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleBackToStart = useCallback(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    if (!window.matchMedia('(pointer: coarse)').matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const handleClearAll = useCallback(() => {
    lastDispatchedKeyRef.current = makeFilterKey('', [], []);
    setRawInput('');
    setSelectedStates([]);
    setSelectedStatuses([]);
    setFiltersOpenMobile(false);
    setErrorMsg(null);
    setData(null);
    setSelectedIndex(-1);
    window.history.replaceState(null, '', '/');
    inputRef.current?.focus();
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedStates([]);
    setSelectedStatuses([]);
    setSelectedIndex(-1);
  }, []);

  const handleExampleClick = useCallback(
    (example: string) => {
      setRawInput(example);
      setFiltersOpenMobile(false);
      setSelectedIndex(-1);
      const nextUrl = buildSearchUrl(example, selectedStates, selectedStatuses);
      window.history.pushState(null, '', nextUrl);
      void executeSearch(example, selectedStates, selectedStatuses, 1, false);
      inputRef.current?.focus();
    },
    [selectedStates, selectedStatuses, executeSearch],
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
      } else if (!isOverLimit && !isOneChar) {
        e.preventDefault();
        void executeSearch(effectiveQuery, selectedStates, selectedStatuses, 1, false);
      }
    }
  };

  const liveAnnouncement = useMemo(() => {
    if (isOverLimit) {
      return `Search is ${sanitizedInput.length} characters. Please shorten it to ${MAX_QUERY_LENGTH} characters or fewer.`;
    }
    if (isLoading) return 'Searching companies…';
    if (errorMsg) return errorMsg;
    if (isOneChar && !hasActiveFilters) {
      return 'Enter at least 2 characters to search by name, or 6 characters for a partial CIN.';
    }
    if (!data) return '';
    if (data.totalStrong === 0 && data.totalWeak === 0) {
      if (data.outsideFilterCount > 0) {
        if (selectedStatesLabel) {
          return `No company found under ${selectedStatesLabel}. ${data.outsideFilterCount} matches exist outside these filters.`;
        }
        return `No matches in current filters. ${data.outsideFilterCount} matches exist outside these filters.`;
      }
      if (data.brandFallbackResults.length > 0 && data.brandFallbackName) {
        return `No exact match for ${truncateEcho(data.query)}. Showing ${data.brandFallbackResults.length} other ${data.brandFallbackName} companies.`;
      }
      if (selectedStatesLabel) {
        return `No company found under ${selectedStatesLabel}.`;
      }
      return `No companies matched ${truncateEcho(data.query)}.`;
    }
    if (data.results.length === data.totalStrong) {
      if (data.totalStrong === 0 && data.correctedQuery && data.weakResults.length > 0) {
        return `Showing ${data.weakResults.length} results for ${data.correctedQuery}.`;
      }
      return `${data.totalStrong} ${data.totalStrong === 1 ? 'company' : 'companies'} found${
        data.totalWeak > 0 ? `, plus ${data.totalWeak} close suggestions` : ''
      }.`;
    }
    return `Showing ${data.results.length} of ${data.totalStrong} matching companies${data.totalWeak > 0 ? `, plus ${data.totalWeak} close suggestions` : ''
      }.`;
  }, [
    isOverLimit,
    sanitizedInput.length,
    isLoading,
    errorMsg,
    isOneChar,
    hasActiveFilters,
    selectedStatesLabel,
    data,
  ]);

  const activeDescendantId =
    selectedIndex >= 0 && allNavigableResults[selectedIndex]
      ? `company-option-${allNavigableResults[selectedIndex].company.company_number}`
      : undefined;

  return (
    <div
      className={`mx-auto w-full max-w-3xl px-4 sm:px-6 ${hasActiveSession ? 'py-2.5 sm:py-5' : 'py-8 sm:py-12'
        }`}
      onKeyDown={handleKeyDown}
    >
      {/* Editorial masthead (compacts on all screen sizes once a query or filter exists) */}
      <header className="text-center">
        {!hasActiveSession && (
          <p className="inline-flex items-center justify-center gap-2 text-[14px] font-semibold uppercase tracking-[0.18em] text-[#762c8d]">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="6" height="6" rx="1.2" fill="#8f3ca8" />
              <rect x="9" y="1" width="6" height="3" rx="1" fill="#b468cc" />
              <rect x="9" y="6" width="6" height="9" rx="1.2" fill="#8f3ca8" />
              <rect x="1" y="9" width="6" height="6" rx="1.2" fill="#b468cc" />
            </svg>
            <span>FileSure</span>
          </p>
        )}
        <h1
          className={
            hasActiveSession
              ? 'mt-0 text-[24px] font-bold leading-tight tracking-[-0.02em] text-[#181c26] sm:text-[26px]'
              : 'mt-2.5 text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#181c26] sm:text-[46px]'
          }
        >
          Company <span className="text-[#8f3ca8]">Search</span>
        </h1>
        {!hasActiveSession && (
          <div id={helperId} className="mx-auto mt-2.5 max-w-xl">
            <p className="text-[16px] leading-[1.6] text-[#4b5563] sm:text-[18px]">
              Search by current name, former name, or company number (CIN).
            </p>
            <p className="mt-1 text-[14px] text-[#555c6b]">
              For a company number, enter at least 6 characters.
            </p>
          </div>
        )}
      </header>

      {/* Sticky search bar: keeps query visible & editable across long result lists */}
      <div
        className={
          hasActiveSession
            ? `sticky top-0 z-30 -mx-4 mt-1.5 px-4 py-1 transition-shadow sm:-mx-6 sm:mt-2 sm:px-6 ${isStickyPinned
              ? 'border-b border-[#e2e4ec] bg-white/95 shadow-[0_6px_20px_-10px_rgba(24,28,38,0.14)] backdrop-blur-sm'
              : 'bg-transparent'
            }`
            : 'mt-7'
        }
      >
        <label htmlFor={inputId} className="sr-only">
          Search by company name, former name, or company number (CIN)
        </label>
        <div className="relative flex w-full items-center rounded-xl border border-[#dcdde5] bg-white shadow-[0_8px_28px_-10px_rgba(24,28,38,0.12)] focus-within:border-[#8f3ca8] focus-within:ring-2 focus-within:ring-[#8f3ca8]/20">
          <span aria-hidden="true" className="pl-2.5 text-[#646b77] sm:pl-4">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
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
            placeholder="Company name, former name or number"
            autoComplete="off"
            spellCheck={false}
            className="min-h-[48px] w-full min-w-0 bg-transparent px-2 py-2.5 text-[16px] text-[#181c26] placeholder:text-[14px] placeholder:text-[#646b77] focus:outline-none sm:min-h-[52px] sm:px-3 sm:py-3 sm:placeholder:text-[16px]"
          />
          {rawInput && (
            <button
              type="button"
              onClick={handleClearAll}
              aria-label="Clear search query"
              className="mr-0.5 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg px-2 text-[14px] font-medium text-[#4b5563] hover:bg-[#f6eef9] hover:text-[#181c26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8] sm:mr-1 sm:px-2.5"
            >
              Clear
            </button>
          )}
          <span
            aria-hidden="true"
            className="kbd-hint mr-2 rounded border border-[#e2e4ec] bg-[#f8f6fa] px-2 py-0.5 text-[14px] text-[#555c6b]"
          >
            /
          </span>
          <button
            type="button"
            onClick={() => {
              if (isOverLimit || (isOneChar && !hasActiveFilters)) {
                inputRef.current?.focus();
                return;
              }
              if (!effectiveQuery && !hasActiveFilters) {
                inputRef.current?.focus();
                return;
              }
              if (window.scrollY > 120) {
                const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
              }
              void executeSearch(effectiveQuery, selectedStates, selectedStatuses, 1, false);
            }}
            className="m-1.5 inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#8f3ca8] px-3.5 text-[16px] font-medium text-white transition-colors hover:bg-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#762c8d] sm:px-5"
          >
            Search
          </button>
        </div>

        {/* Applied filter chips live inside the sticky header so active filters stay visible on scroll */}
        {hasActiveFilters && (
          <div
            aria-label="Applied filters"
            className="mt-2 flex flex-wrap items-center gap-1.5 pb-1"
          >
            {selectedStates.map((st) => (
              <button
                key={`chip-state-${st}`}
                type="button"
                onClick={() =>
                  setSelectedStates((prev) => prev.filter((item) => item !== st))
                }
                aria-label={`Remove state filter ${st}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9bbe5] bg-[#f6eef9] px-3 py-1 text-[14px] font-medium text-[#622178] hover:bg-[#eddaf5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
              >
                <span>State: {st}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
            {selectedStatuses.map((s) => (
              <button
                key={`chip-status-${s}`}
                type="button"
                onClick={() =>
                  setSelectedStatuses((prev) => prev.filter((item) => item !== s))
                }
                aria-label={`Remove status filter ${s}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d9bbe5] bg-[#f6eef9] px-3 py-1 text-[14px] font-medium text-[#622178] hover:bg-[#eddaf5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
              >
                <span>Status: {s}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex min-h-[44px] items-center px-2 text-[14px] font-medium text-[#762c8d] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Examples & Multi-select filters */}
      <section aria-label="Company search controls">

        {/* Over-200-char guidance (never searches truncated text) */}
        {isOverLimit && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#f0cf88] bg-[#fef7e4] p-4 text-[16px] text-[#6c3807]"
          >
            <p className="font-semibold">
              Your search is {sanitizedInput.length} characters long.
            </p>
            <p className="mt-1">
              Please shorten it to {MAX_QUERY_LENGTH} characters or fewer to search.
            </p>
          </div>
        )}

        {/* 3 clickable examples (hidden on all screen sizes once a query or filter exists) */}
        {!hasActiveSession && (
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-[14px]">
            <span className="text-[#646b77]">Try</span>
            {examples.map((ex, idx) => (
              <button
                key={ex}
                type="button"
                onClick={() => handleExampleClick(ex)}
                className="tabular-lining min-h-[44px] cursor-pointer rounded-full border border-[#dfe1e8] bg-white px-3.5 py-1.5 text-[14px] text-[#4b5563] shadow-[0_1px_2px_rgba(24,28,38,0.04)] transition-colors hover:border-[#8f3ca8] hover:bg-[#f6eef9] hover:text-[#622178] focus-visible:border-[#8f3ca8] focus-visible:bg-[#f6eef9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
              >
                <span className="text-[#555c6b]">{EXAMPLE_LABELS[idx] ?? 'Example'}:</span>{' '}
                <span className="text-[#181c26]">{ex}</span>
              </button>
            ))}
          </div>
        )}

        {/* Multi-select State & Status filters */}
        <div className={hasActiveSession ? 'mt-2 sm:mt-2.5' : 'mt-5'}>
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpenMobile((o) => !o)}
              aria-expanded={filtersOpenMobile}
              className="inline-flex min-h-[44px] flex-1 items-center justify-between rounded-lg border border-[#dcdde5] bg-white px-4 py-2 text-[16px] font-medium text-[#181c26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
            >
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              <span aria-hidden="true">{filtersOpenMobile ? '▲' : '▼'}</span>
            </button>
          </div>

          <div
            className={`${filtersOpenMobile ? 'mt-2.5 grid' : 'hidden'
              } grid-cols-1 gap-3 sm:mt-0 sm:grid sm:grid-cols-2 sm:items-end`}
          >
            <MultiSelectFilter
              label="State"
              allLabel="All States"
              options={stateOptions}
              selected={selectedStates}
              searchable
              searchPlaceholder="Search state or union territory"
              onChange={(next) => {
                setSelectedStates(next);
                setSelectedIndex(-1);
              }}
            />

            <MultiSelectFilter
              label="Status"
              allLabel="All Status"
              options={statusOptions}
              selected={selectedStatuses}
              onChange={(next) => {
                setSelectedStatuses(next as CompanyStatus[]);
                setSelectedIndex(-1);
              }}
            />
          </div>
        </div>
      </section>

      {/* Screen-reader live region */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Main dynamic results / state region */}
      <main
        id="company-search-results"
        className={hasActiveSession ? 'mt-2 space-y-2.5 sm:mt-3.5 sm:space-y-3' : 'mt-7 space-y-5'}
      >
        {/* State 2: One character */}
        {isOneChar && !hasActiveFilters && !isLoading && (
          <div className="rounded-xl border border-[#e2e4ec] bg-white p-5 text-[16px] text-[#3a404c]">
            <p className="font-medium text-[#181c26]">Please type a bit more to search.</p>
            <p className="mt-1 text-[#4b5563]">
              Enter at least 2 characters for a company name, or 6+ characters for a partial CIN.
            </p>
          </div>
        )}

        {/* State 3: Loading skeleton without layout jump */}
        {isLoading && (
          <div aria-busy="true" aria-label="Loading search results" className="space-y-3">
            {[0, 1, 2].map((k) => (
              <div
                key={k}
                className="h-[154px] animate-pulse rounded-xl border border-[#e2e4ec] bg-white p-5"
              >
                <div className="h-6 w-2/3 rounded bg-[#ecebf2]" />
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="h-8 rounded bg-[#f3f2f7]" />
                  <div className="h-8 rounded bg-[#f3f2f7]" />
                  <div className="h-8 rounded bg-[#f3f2f7]" />
                  <div className="h-8 rounded bg-[#f3f2f7]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* State 8: Server or network error */}
        {errorMsg && !isLoading && !isOverLimit && (
          <div
            role="alert"
            className="rounded-xl border border-[#f4b6b6] bg-[#fdecec] p-5 text-[16px] text-[#7f1d1d]"
          >
            <p className="text-[18px] font-semibold">Search temporarily unavailable</p>
            <p className="mt-1">{errorMsg}</p>
            <button
              type="button"
              onClick={() =>
                void executeSearch(effectiveQuery, selectedStates, selectedStatuses, 1, false)
              }
              className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#7f1d1d] px-4 py-2 text-[16px] font-medium text-white hover:bg-[#5f1414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7f1d1d]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Results loaded */}
        {!isLoading && !errorMsg && !isOverLimit && data && (
          <>
            {/* State 5: Filters hide all matches */}
            {data.totalStrong === 0 &&
              data.totalWeak === 0 &&
              data.brandFallbackResults.length === 0 &&
              data.outsideFilterCount > 0 && (
                <div className="rounded-xl border border-[#e2e4ec] bg-white p-5 text-[16px]">
                  <h2 className="text-[18px] font-semibold text-[#181c26]">
                    <span className="tabular-lining">{data.outsideFilterCount}</span>{' '}
                    {data.outsideFilterCount === 1 ? 'match' : 'matches'} outside these filters
                  </h2>
                  <p className="mt-1 text-[#4b5563]">
                    {selectedStatesLabel ? (
                      <>
                        No company found under{' '}
                        <span className="font-medium text-[#181c26]">{selectedStatesLabel}</span>
                        {data.query ? (
                          <>
                            {' '}
                            for “
                            <span className="break-words font-medium text-[#181c26]">
                              {truncateEcho(data.query)}
                            </span>
                            ”
                          </>
                        ) : null}
                        {selectedStatusesLabel ? ` (${selectedStatusesLabel})` : ''}.
                      </>
                    ) : (
                      <>
                        No companies matched{' '}
                        {data.query ? (
                          <>
                            “
                            <span className="break-words font-medium text-[#181c26]">
                              {truncateEcho(data.query)}
                            </span>
                            ”
                          </>
                        ) : (
                          'your query'
                        )}{' '}
                        within the selected status filters.
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#8f3ca8] px-4 py-2 text-[16px] font-medium text-white hover:bg-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#762c8d]"
                  >
                    Clear filters
                  </button>
                </div>
              )}

            {/* State 4 & 7: No matches at all (including brand + sector mismatch) */}
            {data.totalStrong === 0 &&
              data.totalWeak === 0 &&
              data.outsideFilterCount === 0 && (
                <div className="rounded-xl border border-[#e2e4ec] bg-white p-5 text-[16px]">
                  <h2 className="text-[18px] font-semibold text-[#181c26]">
                    {selectedStatesLabel && data.brandFallbackResults.length === 0 ? (
                      <>No company found under {selectedStatesLabel}</>
                    ) : (
                      <>
                        No matches for “
                        <span className="break-words">
                          {truncateEcho(data.query || 'selected filters')}
                        </span>
                        ”
                      </>
                    )}
                  </h2>
                  {data.brandFallbackResults.length > 0 && data.brandFallbackName ? (
                    <p className="mt-2 text-[#4b5563]">
                      No {data.brandFallbackName} company matched that full name or sector across
                      all {totalCompanies} records.
                    </p>
                  ) : data.cinTooShort ? (
                    <p className="mt-2 text-[#4b5563]">
                      Partial company number (CIN) searches require at least 6 alphanumeric
                      characters (such as U63241, MH2014, or 100000).
                    </p>
                  ) : selectedStatesLabel ? (
                    <p className="mt-2 text-[#4b5563]">
                      {data.query ? (
                        <>
                          No company matching “
                          <span className="break-words font-medium text-[#181c26]">
                            {truncateEcho(data.query)}
                          </span>
                          ” was found under{' '}
                          <span className="font-medium text-[#181c26]">{selectedStatesLabel}</span>
                          {selectedStatusesLabel ? ` with status ${selectedStatusesLabel}` : ''}.
                        </>
                      ) : (
                        <>
                          No registered companies are recorded under{' '}
                          <span className="font-medium text-[#181c26]">{selectedStatesLabel}</span>
                          {selectedStatusesLabel ? ` with status ${selectedStatusesLabel}` : ''}{' '}
                          across all {totalCompanies} records.
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="mt-2 text-[#4b5563]">
                      We searched current names, former names, and company numbers across all{' '}
                      {totalCompanies} records.
                    </p>
                  )}
                  {hasActiveFilters && data.brandFallbackResults.length === 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#8f3ca8] px-4 py-2 text-[16px] font-medium text-white hover:bg-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#762c8d]"
                    >
                      Clear filters
                    </button>
                  )}
                  {data.brandFallbackResults.length === 0 && (
                    <div className="mt-3 border-t border-[#eff0f5] pt-3 text-[#3a404c]">
                      <p className="font-medium text-[#181c26]">Try next:</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5">
                        {selectedStatesLabel && (
                          <li>Select a different state or union territory, or clear filters</li>
                        )}
                        <li>Use fewer words—for example, just the primary brand name</li>
                        <li>Check spelling or search by a former company name</li>
                        <li>Enter a full company number (CIN) or a 6+ character fragment</li>
                      </ul>
                    </div>
                  )}
                </div>
              )}

            {/* Brand-only fallback (explicitly named by brand, separate from "Did you mean") */}
            {data.brandFallbackResults.length > 0 && data.brandFallbackName && (
              <section
                aria-label={`Other ${data.brandFallbackName} companies`}
                className="space-y-3"
              >
                <h2 className="text-[18px] font-semibold text-[#181c26]">
                  Other {data.brandFallbackName} companies
                </h2>
                <div className="space-y-3">
                  {data.brandFallbackResults.map((res, bIdx) => {
                    const globalIdx =
                      data.results.length +
                      data.formerlyHighlights.length +
                      data.weakResults.length +
                      bIdx;
                    return (
                      <CompanyCard
                        key={`brand-${res.company.company_number}`}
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

            {/* Strong results list */}
            {data.results.length > 0 && (
              <section aria-label="Matching companies">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-[14px] text-[#4b5563]">
                  <p className="tabular-lining">
                    {data.results.length === data.totalStrong ? (
                      <>
                        <strong className="text-[#181c26]">{data.totalStrong}</strong>{' '}
                        {data.totalStrong === 1 ? 'company' : 'companies'}
                      </>
                    ) : (
                      <>
                        Showing <strong className="text-[#181c26]">{data.results.length}</strong> of{' '}
                        <strong className="text-[#181c26]">{data.totalStrong}</strong>{' '}
                        {data.totalStrong === 1 ? 'company' : 'companies'}
                      </>
                    )}
                    {data.outsideFilterCount > 0 && (
                      <span> ({data.outsideFilterCount} more outside active filters)</span>
                    )}
                  </p>
                  {data.outsideFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="min-h-[44px] text-[14px] font-medium text-[#762c8d] underline underline-offset-4"
                    >
                      Show all ({data.totalStrong + data.outsideFilterCount})
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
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
                  <div className="mt-6 rounded-xl border border-[#d9bbe5] bg-[#faf6fc] p-4">
                    <h2 className="text-[18px] font-semibold text-[#181c26]">
                      Formerly matching ({data.formerlyHighlights.length} shown on page 1)
                    </h2>
                    <p className="mt-0.5 text-[16px] text-[#4b5563]">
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
                          selectedStates,
                          selectedStatuses,
                          data.page + 1,
                          true,
                        )
                      }
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[#8f3ca8] bg-white px-6 py-2.5 text-[16px] font-medium text-[#762c8d] transition-colors hover:bg-[#f6eef9] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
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
                  <h2 className="text-[18px] font-semibold text-[#6c3807]">
                    {data.weakResults[0].tier === 'close_cin'
                      ? 'Close number (not an exact CIN match)'
                      : data.totalStrong === 0 && data.correctedQuery
                        ? `Showing results for ${data.correctedQuery}`
                        : 'Did you mean'}
                  </h2>
                  <p className="text-[16px] text-[#7c4a15]">
                    {data.weakResults[0].tier === 'close_cin'
                      ? 'Found a company number differing by 1 character. Verify carefully before relying on it.'
                      : data.totalStrong === 0
                        ? `No exact matches for “${truncateEcho(data.query)}”. Showing closest spelling matches:`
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

      {hasActiveSession && showBackToTop && (
        <button
          type="button"
          onClick={handleBackToStart}
          aria-label="Back to top"
          className="fixed bottom-5 right-4 z-30 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d4d6e0] bg-white/95 px-4 py-2 text-[14px] font-medium text-[#181c26] shadow-[0_6px_20px_-6px_rgba(24,28,38,0.2)] backdrop-blur-sm transition-colors hover:border-[#8f3ca8] hover:bg-[#f6eef9] hover:text-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8] sm:right-6"
        >
          <span aria-hidden="true">↑</span>
          <span>Back to top</span>
        </button>
      )}
    </div>
  );
}
