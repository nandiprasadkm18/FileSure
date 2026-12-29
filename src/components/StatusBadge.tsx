import type { CompanyStatus } from '@/search/types';

const STATUS_STYLES: Record<
  CompanyStatus,
  { bg: string; text: string; border: string; dot: string }
> = {
  Active: {
    bg: 'bg-[#e6f4ea]',
    text: 'text-[#134e2a]',
    border: 'border-[#9ad3ae]',
    dot: 'bg-[#176938]',
  },
  Amalgamated: {
    bg: 'bg-[#e8f0fe]',
    text: 'text-[#1a3a7a]',
    border: 'border-[#adc5f7]',
    dot: 'bg-[#1d4ed8]',
  },
  'Strike Off': {
    bg: 'bg-[#fdecec]',
    text: 'text-[#7f1d1d]',
    border: 'border-[#f4b6b6]',
    dot: 'bg-[#b91c1c]',
  },
  'Under Liquidation': {
    bg: 'bg-[#fef3db]',
    text: 'text-[#6c3807]',
    border: 'border-[#f0cf88]',
    dot: 'bg-[#b45309]',
  },
};

export function StatusBadge({ status }: { status: CompanyStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[14px] font-medium leading-tight ${s.bg} ${s.text} ${s.border}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${s.dot}`} />
      <span>{status}</span>
    </span>
  );
}
