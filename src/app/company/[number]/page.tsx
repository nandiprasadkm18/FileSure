'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate, formatInr, formatInrCompact } from '@/lib/formatters';
import type { CompanyRecord } from '@/search/types';

interface CompanyDetailResponse {
  company: CompanyRecord;
  sameNameCompanies: CompanyRecord[];
}

function CompanyDetailContent() {
  const params = useParams<{ number: string }>();
  const searchParams = useSearchParams();
  const rawNumber = params?.number ?? '';
  const returnTo = searchParams.get('returnTo') || '/';
  const safeBackHref = returnTo.startsWith('/') ? returnTo : '/';

  const [detail, setDetail] = useState<CompanyDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchCompany = async (cin: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/company/${encodeURIComponent(cin)}`, {
        signal,
        cache: 'no-store',
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.error || 'Company not found.');
        setDetail(null);
        return;
      }
      setDetail(body as CompanyDetailResponse);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setError('Unable to load company record right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!rawNumber) return;
    const controller = new AbortController();
    void fetchCompany(rawNumber, controller.signal);
    return () => controller.abort();
  }, [rawNumber]);

  const handleCopyCin = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail.company.company_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6">
        <Link
          href={safeBackHref}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#dcdde5] bg-white px-4 py-2 text-[16px] font-medium text-[#181c26] hover:border-[#8f3ca8] hover:text-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
        >
          <span aria-hidden="true">←</span>
          <span>Back to search</span>
        </Link>
      </div>

      {loading && (
        <div
          aria-busy="true"
          className="h-[300px] animate-pulse rounded-xl border border-[#e2e4ec] bg-white p-6"
        >
          <div className="h-8 w-2/3 rounded bg-[#ecebf2]" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-14 rounded bg-[#f3f2f7]" />
            <div className="h-14 rounded bg-[#f3f2f7]" />
            <div className="h-14 rounded bg-[#f3f2f7]" />
            <div className="h-14 rounded bg-[#f3f2f7]" />
          </div>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-[#f4b6b6] bg-[#fdecec] p-6 text-[16px] text-[#7f1d1d]"
        >
          <h1 className="text-[30px] font-bold tracking-[-0.02em]">Company record unavailable</h1>
          <p className="mt-2">{error}</p>
          <button
            type="button"
            onClick={() => void fetchCompany(rawNumber)}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#7f1d1d] px-4 py-2 text-[16px] font-medium text-white"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && detail && (
        <main className="space-y-6">
          <section className="card-enter rounded-xl border border-[#e2e4ec] bg-white p-5 shadow-[0_1px_3px_rgba(24,28,38,0.04)] sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#762c8d]">
                  Registered Entity Profile
                </p>
                <h1 className="mt-1 break-words text-[30px] font-bold leading-snug tracking-[-0.02em] text-[#181c26]">
                  {detail.company.name}
                </h1>
                {detail.company.old_name && (
                  <p className="mt-1.5 break-words text-[16px] text-[#4b5563]">
                    Formerly:{' '}
                    <strong className="font-medium text-[#181c26]">
                      {detail.company.old_name}
                    </strong>
                  </p>
                )}
              </div>
              <div className="shrink-0 pt-1">
                <StatusBadge status={detail.company.status} />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2e4ec] bg-[#f8f6fa] p-4">
              <div className="min-w-0">
                <p className="text-[14px] uppercase tracking-wider text-[#555c6b]">
                  Corporate Identification Number (CIN)
                </p>
                <p className="tabular-lining break-all text-[20px] font-semibold text-[#181c26]">
                  {detail.company.company_number}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCin}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg bg-[#8f3ca8] px-4 py-2 text-[16px] font-medium text-white transition-colors hover:bg-[#762c8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#762c8d]"
              >
                {copied ? 'Copied CIN' : 'Copy company number'}
              </button>
            </div>

            <dl className="tabular-lining mt-6 grid grid-cols-1 gap-5 border-t border-[#eff0f5] pt-5 text-[16px] sm:grid-cols-2">
              <div>
                <dt className="text-[14px] uppercase tracking-wider text-[#555c6b]">
                  State of Registration
                </dt>
                <dd className="mt-0.5 font-medium text-[#181c26]">{detail.company.state}</dd>
              </div>
              <div>
                <dt className="text-[14px] uppercase tracking-wider text-[#555c6b]">
                  Company Category
                </dt>
                <dd className="mt-0.5 font-medium text-[#181c26]">
                  {detail.company.entity_form === 'Private Limited' ? 'Private' : 'Public'} (
                  {detail.company.entity_form})
                </dd>
              </div>
              <div>
                <dt className="text-[14px] uppercase tracking-wider text-[#555c6b]">
                  Date of Incorporation
                </dt>
                <dd className="mt-0.5 font-medium text-[#181c26]">
                  {formatDate(detail.company.incorporated)}{' '}
                  <span className="text-[14px] text-[#555c6b]">
                    ({detail.company.incorporated})
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[14px] uppercase tracking-wider text-[#555c6b]">
                  Paid-up Capital
                </dt>
                <dd className="mt-0.5 font-medium text-[#181c26]">
                  {formatInr(detail.company.paid_up_capital_inr)}{' '}
                  <span className="text-[14px] text-[#555c6b]">
                    ({formatInrCompact(detail.company.paid_up_capital_inr)})
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          {detail.sameNameCompanies.length > 0 && (
            <section className="rounded-xl border border-[#e2e4ec] bg-white p-5 text-[16px] shadow-[0_1px_3px_rgba(24,28,38,0.04)] sm:p-6">
              <h2 className="text-[20px] font-semibold text-[#181c26]">
                {detail.sameNameCompanies.length + 1} companies share this exact registered name
              </h2>
              <p className="mt-1 text-[#4b5563]">
                Compare CIN, state, status, incorporation date, and paid-up capital below to ensure
                you have the right entity.
              </p>

              <div className="mt-4 space-y-3">
                {detail.sameNameCompanies.map((sib) => (
                  <Link
                    key={sib.company_number}
                    href={`/company/${encodeURIComponent(sib.company_number)}?returnTo=${encodeURIComponent(safeBackHref)}`}
                    className="block min-h-[44px] rounded-lg border border-[#e2e4ec] bg-[#f8f6fa] p-4 transition-colors hover:border-[#8f3ca8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="tabular-lining font-semibold text-[#181c26]">
                        {sib.company_number}
                      </span>
                      <StatusBadge status={sib.status} />
                    </div>
                    <p className="tabular-lining mt-1.5 text-[14px] text-[#3a404c]">
                      {sib.state} · Incorporated {formatDate(sib.incorporated)} ·{' '}
                      {formatInr(sib.paid_up_capital_inr)}
                      {sib.old_name ? ` · Formerly: ${sib.old_name}` : ''}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  );
}

export default function CompanyDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="h-[300px] animate-pulse rounded-xl border border-[#e2e4ec] bg-white p-6" />
        </div>
      }
    >
      <CompanyDetailContent />
    </Suspense>
  );
}
