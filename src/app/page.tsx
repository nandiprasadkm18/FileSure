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

function appendAll(params: URLSearchParams, key: string, val: string | string[] | undefined) {
  if (!val) return;
  if (Array.isArray(val)) {
    for (const item of val) {
      if (item) params.append(key, item);
    }
  } else {
    params.append(key, val);
  }
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const sp = await searchParams;
  const rawQ = pickFirst(sp.q);

  const index = getSearchIndex();
  const states = index.getAllStates();
  const statuses = index.getAllStatuses();

  const urlParams = new URLSearchParams();
  if (rawQ) urlParams.set('q', rawQ.slice(0, 200));
  appendAll(urlParams, 'state', sp.state);
  appendAll(urlParams, 'status', sp.status);

  const validated = validateSearchParams(urlParams, states, statuses);
  let initialData = null;
  if (
    validated.ok &&
    (validated.data.q.length >= 2 ||
      (validated.data.filters.states?.length ?? 0) > 0 ||
      (validated.data.filters.statuses?.length ?? 0) > 0)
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
      initialStates={validated.ok ? (validated.data.filters.states ?? []) : []}
      initialStatuses={validated.ok ? (validated.data.filters.statuses ?? []) : []}
      initialData={initialData}
    />
  );
}
