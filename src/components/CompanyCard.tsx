import Link from 'next/link';
import { formatDate, formatInr, formatInrCompact } from '@/lib/formatters';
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
  const { company, highlights, duplicateNameCount, formerlyLabel, matchReason, isWeak } = result;
  const href = `/company/${encodeURIComponent(company.company_number)}?returnTo=${encodeURIComponent(returnHref)}`;

  return (
    <article
      id={id}
      className={`card-enter rounded-xl border transition-colors ${
        isSelected
          ? 'border-[#17594a] bg-[#f4faf8] ring-2 ring-[#17594a]/25'
          : 'border-[#e2ddd3] bg-white hover:border-[#b9b2a4]'
      }`}
    >
      <Link
        href={href}
        className="block min-h-[44px] rounded-xl p-4 sm:p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17594a]"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-[21px] font-semibold leading-snug text-[#1a1d23]">
              <HighlightText text={company.name} spans={highlights.name} />
            </h3>

            {formerlyLabel ? (
              <p className="mt-1 break-words text-[16px] font-medium text-[#17594a]">
                <span>Formerly: </span>
                <HighlightText text={company.old_name} spans={highlights.old_name} />
              </p>
            ) : company.old_name ? (
              <p className="mt-1 break-words text-[15px] text-[#4a505c]">
                Formerly: {company.old_name}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
            <StatusBadge status={company.status} />
          </div>
        </div>

        <dl className="tabular-lining mt-3 grid grid-cols-1 gap-x-5 gap-y-2.5 border-t border-[#efeae1] pt-3 text-[16px] sm:grid-cols-2 lg:grid-cols-[1.45fr_1.15fr_0.85fr_1.15fr]">
          <div className="min-w-0">
            <dt className="text-[13px] uppercase tracking-wider text-[#5a606d]">CIN</dt>
            <dd className="break-all text-[15px] font-medium tracking-tight text-[#1a1d23] sm:whitespace-nowrap">
              <HighlightText text={company.company_number} spans={highlights.company_number} />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] uppercase tracking-wider text-[#5a606d]">State &amp; Form</dt>
            <dd className="text-[#1a1d23]">
              {company.state} · {company.entity_form === 'Private Limited' ? 'Private (PTC)' : 'Public (PLC)'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] uppercase tracking-wider text-[#5a606d]">Incorporated</dt>
            <dd className="text-[#1a1d23]">{formatDate(company.incorporated)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] uppercase tracking-wider text-[#5a606d]">Paid-up Capital</dt>
            <dd className="text-[#1a1d23]">
              {formatInr(company.paid_up_capital_inr)}{' '}
              <span className="text-[14px] text-[#4a505c]">
                ({formatInrCompact(company.paid_up_capital_inr)})
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-[#4a505c]">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 ${
              isWeak
                ? 'border border-[#e5c98a] bg-[#fef7e4] text-[#6c3807]'
                : 'bg-[#f3efe7] text-[#3a404c]'
            }`}
          >
            {matchReason}
          </span>
          {duplicateNameCount > 1 && (
            <span className="inline-flex items-center rounded-md border border-[#d6cfc2] bg-[#faf8f4] px-2 py-0.5 text-[#374151]">
              {duplicateNameCount} companies share this name — compare CIN, state &amp; date
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
