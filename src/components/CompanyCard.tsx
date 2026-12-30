import Link from 'next/link';
import { formatDate, formatInrCompact } from '@/lib/formatters';
import type { SearchResult } from '@/search/types';
import { HighlightText } from './HighlightText';
import { StatusBadge } from './StatusBadge';

interface CompanyCardProps {
  result: SearchResult;
  isSelected: boolean;
  returnHref: string;
  id?: string;
}

export function CompanyCard({ result, isSelected, returnHref, id }: CompanyCardProps) {
  const {
    company,
    tier,
    matchSource,
    highlights,
    duplicateNameCount,
    formerlyLabel,
    matchReason,
    isWeak,
  } = result;
  const href = `/company/${encodeURIComponent(company.company_number)}?returnTo=${encodeURIComponent(returnHref)}`;

  const showMatchLabel =
    matchSource === 'old_name' ||
    matchSource === 'company_number' ||
    tier === 'typo' ||
    matchReason.includes('joined/split');

  return (
    <article
      id={id}
      className={`card-enter rounded-xl border transition-colors ${
        isSelected
          ? 'border-[#8f3ca8] bg-[#faf6fc] ring-2 ring-[#8f3ca8]/20'
          : 'border-[#e2e4ec] bg-white shadow-[0_1px_3px_rgba(24,28,38,0.03)] hover:border-[#c3b8d4]'
      }`}
    >
      <Link
        href={href}
        className="block min-h-[44px] rounded-xl p-3 sm:px-4 sm:py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f3ca8]"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-[18px] font-semibold leading-snug text-[#181c26]">
              <HighlightText text={company.name} spans={highlights.name} />
            </h3>

            {formerlyLabel ? (
              <p className="mt-0.5 break-words text-[16px] font-medium leading-snug text-[#762c8d]">
                <span>Formerly: </span>
                <HighlightText text={company.old_name} spans={highlights.old_name} />
              </p>
            ) : company.old_name ? (
              <p className="mt-0.5 break-words text-[16px] leading-snug text-[#4b5563]">
                Formerly: {company.old_name}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
            {duplicateNameCount > 1 && (
              <span className="inline-flex items-center rounded-md border border-[#dcdde5] bg-[#f8f6fa] px-2 py-0.5 text-[14px] text-[#374151]">
                {duplicateNameCount} share this name
              </span>
            )}
            <StatusBadge status={company.status} />
          </div>
        </div>

        <dl className="tabular-lining mt-2 grid grid-cols-1 gap-x-5 gap-y-1 border-t border-[#eff0f5] pt-2 text-[16px] sm:grid-cols-2 lg:grid-cols-[1.55fr_1.15fr_0.85fr_0.95fr]">
          <div className="flex min-w-0 items-baseline justify-between gap-2 sm:block">
            <dt className="shrink-0 text-[14px] uppercase tracking-wider text-[#555c6b]">CIN</dt>
            <dd className="break-all text-right font-medium tracking-tight text-[#181c26] sm:text-left sm:whitespace-nowrap">
              <HighlightText text={company.company_number} spans={highlights.company_number} />
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-2 sm:block">
            <dt className="shrink-0 text-[14px] uppercase tracking-wider text-[#555c6b]">
              State
            </dt>
            <dd className="text-right text-[#181c26] sm:text-left">
              {company.state} · {company.entity_form === 'Private Limited' ? 'Private' : 'Public'}
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-2 sm:block">
            <dt className="shrink-0 text-[14px] uppercase tracking-wider text-[#555c6b]">
              Incorporated
            </dt>
            <dd className="text-right text-[#181c26] sm:text-left">
              {formatDate(company.incorporated)}
            </dd>
          </div>
          <div className="flex min-w-0 items-baseline justify-between gap-2 sm:block">
            <dt className="shrink-0 text-[14px] uppercase tracking-wider text-[#555c6b]">
              Paid-up capital
            </dt>
            <dd className="text-right text-[#181c26] sm:text-left">
              {formatInrCompact(company.paid_up_capital_inr)}
            </dd>
          </div>
        </dl>

        {showMatchLabel && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px] text-[#4b5563]">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 ${
                isWeak
                  ? 'border border-[#e5c98a] bg-[#fef7e4] text-[#6c3807]'
                  : 'bg-[#f6eef9] text-[#5b1d70]'
              }`}
            >
              {matchReason}
            </span>
          </div>
        )}
      </Link>
    </article>
  );
}
