import { NextRequest, NextResponse } from 'next/server';
import { validateSearchParams } from '@/lib/apiValidation';
import { getSearchIndex } from '@/lib/searchService';

export async function GET(request: NextRequest) {
  try {
    const index = getSearchIndex();
    const validation = validateSearchParams(
      request.nextUrl.searchParams,
      index.getAllStates(),
      index.getAllStatuses(),
    );

    if (!validation.ok) {
      return NextResponse.json(
        {
          error: validation.error,
          code: validation.code,
          ...(validation.details ?? {}),
        },
        { status: validation.status },
      );
    }

    const { q, filters, page, pageSize } = validation.data;
    const t0 = performance.now();
    const response = index.search(q, filters, page, pageSize);
    const latencyMs = Number((performance.now() - t0).toFixed(3));

    return NextResponse.json(
      {
        ...response,
        meta: {
          totalCompanies: index.getTotalCount(),
          states: index.getAllStates(),
          statuses: index.getAllStatuses(),
          examples: index.getExampleQueries(),
          latencyMs,
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (err) {
    console.error('GET /api/search failed:', err);
    return NextResponse.json(
      {
        error: 'Unable to complete search right now. Please try again.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 },
    );
  }
}
