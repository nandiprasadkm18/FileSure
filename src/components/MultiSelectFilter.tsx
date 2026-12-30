'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface MultiSelectOption {
  value: string;
  dotClass?: string;
}

interface MultiSelectFilterProps {
  label: string;
  allLabel: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
}

export function MultiSelectFilter({
  label,
  allLabel,
  options,
  selected,
  onChange,
  searchable = false,
  searchPlaceholder = 'Search…',
}: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const listboxId = useId();

  useEffect(() => {
    if (!open) {
      setFilterQuery('');
      return;
    }

    if (searchable && typeof window !== 'undefined' && !window.matchMedia('(pointer: coarse)').matches) {
      searchInputRef.current?.focus();
    }

    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, searchable]);

  const trimmedQuery = filterQuery.trim().toLowerCase();
  const filteredOptions = useMemo(() => {
    if (!searchable || !trimmedQuery) return options;
    return options.filter((opt) => opt.value.toLowerCase().includes(trimmedQuery));
  }, [options, searchable, trimmedQuery]);

  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const summaryText =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? selected[0]
        : selected.join(', ');

  return (
    <div ref={containerRef} className="relative min-w-0" onKeyDown={handleContainerKeyDown}>
      <span id={labelId} className="mb-1 block text-[14px] font-medium text-[#4b5563]">
        {label}
      </span>

      <button
        ref={triggerRef}
        type="button"
        aria-label={`${label}: ${summaryText}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8] ${
          open || selected.length > 0
            ? 'border-[#8f3ca8] text-[#181c26]'
            : 'border-[#dcdde5] text-[#181c26] hover:border-[#b9bcc8]'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{summaryText}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selected.length > 0 && (
            <span className="tabular-lining inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#8f3ca8] px-1.5 text-[14px] font-semibold text-white">
              {selected.length}
            </span>
          )}
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className={`text-[#555c6b] transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-[#d4d6e0] bg-white shadow-lg">
          {searchable && (
            <div className="border-b border-[#eff0f5] bg-white p-1.5">
              <div className="flex items-center rounded-lg border border-[#dcdde5] bg-[#f8f6fa] px-2.5 focus-within:border-[#8f3ca8] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8f3ca8]/20">
                <svg
                  aria-hidden="true"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="shrink-0 text-[#646b77]"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={`Search ${label.toLowerCase()}`}
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-[44px] w-full min-w-0 bg-transparent px-2 py-1 text-[16px] text-[#181c26] placeholder:text-[14px] placeholder:text-[#646b77] focus:outline-none"
                />
                {filterQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label={`Clear ${label.toLowerCase()} search`}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md px-2 text-[14px] font-medium text-[#4b5563] hover:text-[#181c26] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8f3ca8]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}

          <div
            id={listboxId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
            className="max-h-64 overflow-y-auto p-1.5"
          >
            {!trimmedQuery && (
              <>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected.length === 0}
                  onClick={() => onChange([])}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[16px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8f3ca8] ${
                    selected.length === 0
                      ? 'bg-[#f6eef9] text-[#622178]'
                      : 'text-[#3a404c] hover:bg-[#f8f6fa]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      selected.length === 0
                        ? 'border-[#8f3ca8] bg-[#8f3ca8] text-white'
                        : 'border-[#9aa0ac] bg-white'
                    }`}
                  >
                    {selected.length === 0 && (
                      <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M2.5 6.2L5 8.7L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  <span className="flex-1">{allLabel}</span>
                </button>

                <div className="my-1 border-t border-[#eff0f5]" />
              </>
            )}

            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-3 text-[14px] text-[#4b5563]">
                No matching {label.toLowerCase()} found.
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggleValue(opt.value)}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8f3ca8] ${
                      checked
                        ? 'bg-[#faf6fc] font-medium text-[#622178]'
                        : 'text-[#181c26] hover:bg-[#f8f6fa]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-[#8f3ca8] bg-[#8f3ca8] text-white'
                          : 'border-[#9aa0ac] bg-white'
                      }`}
                    >
                      {checked && (
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M2.5 6.2L5 8.7L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    {opt.dotClass && (
                      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${opt.dotClass}`} />
                    )}
                    <span className="min-w-0 flex-1 truncate">{opt.value}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
