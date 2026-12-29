import { SearchWorkspace } from '@/components/SearchWorkspace';
import { validateSearchParams } from '@/lib/apiValidation';
import { getSearchIndex } from '@/lib/searchService';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pickFirst(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const sp = await searchParams;
  const rawQ = pickFirst(sp.q);
  const rawState = pickFirst(sp.state);
  const rawStatus = pickFirst(sp.status);

  const index = getSearchIndex();
  const states = index.getAllStates();
  const statuses = index.getAllStatuses();

  const urlParams = new URLSearchParams();
  if (rawQ) urlParams.set('q', rawQ.slice(0, 200));
  if (rawState) urlParams.set('state', rawState);
  if (rawStatus) urlParams.set('status', rawStatus);

  const validated = validateSearchParams(urlParams, states, statuses);
  let initialData = null;
  if (
    validated.ok &&
    (validated.data.q.length >= 2 ||
      validated.data.filters.state ||
      validated.data.filters.status)
  ) {
    initialData = index.search(
      validated.data.q,
      validated.data.filters,
      1,
      validated.data.pageSize,
    );
  }

  return (
    <SearchWorkspace
      states={states}
      statuses={statuses}
      examples={index.getExampleQueries()}
      totalCompanies={index.getTotalCount()}
      initialQuery={rawQ}
      initialState={validated.ok ? (validated.data.filters.state ?? '') : ''}
      initialStatus={validated.ok ? (validated.data.filters.status ?? '') : ''}
      initialData={initialData}
    />
  );
}
