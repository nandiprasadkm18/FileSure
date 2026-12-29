'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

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
}

export function MultiSelectFilter({
  label,
  allLabel,
  options,
  selected,
  onChange,
}: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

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
      <span id={labelId} className="mb-1 block text-[14px] font-medium text-[#4a505c]">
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
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a] ${
          open || selected.length > 0
            ? 'border-[#17594a] text-[#1a1d23]'
            : 'border-[#d6cfc2] text-[#1a1d23] hover:border-[#b9b2a4]'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{summaryText}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selected.length > 0 && (
            <span className="tabular-lining inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#17594a] px-1.5 text-[12px] font-semibold text-white">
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
            className={`text-[#5a606d] transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-multiselectable="true"
          aria-label={label}
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#cfc8ba] bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="option"
            aria-selected={selected.length === 0}
            onClick={() => onChange([])}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#17594a] ${
              selected.length === 0
                ? 'bg-[#e9f3f0] text-[#114237]'
                : 'text-[#3a404c] hover:bg-[#f3efe7]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                selected.length === 0
                  ? 'border-[#17594a] bg-[#17594a] text-white'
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

          <div className="my-1 border-t border-[#efeae1]" />

          {options.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => toggleValue(opt.value)}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#17594a] ${
                  checked
                    ? 'bg-[#f4faf8] font-medium text-[#114237]'
                    : 'text-[#1a1d23] hover:bg-[#f3efe7]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    checked
                      ? 'border-[#17594a] bg-[#17594a] text-white'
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
          })}
        </div>
      )}
    </div>
  );
}
