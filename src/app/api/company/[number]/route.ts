import { NextRequest, NextResponse } from 'next/server';
import { validateCompanyNumberParam } from '@/lib/apiValidation';
import { getSearchIndex } from '@/lib/searchService';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ number: string }> },
) {
  try {
    const { number } = await context.params;
    const validation = validateCompanyNumberParam(number);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error, code: validation.code },
        { status: validation.status },
      );
    }

    const index = getSearchIndex();
    const company = index.getByCompanyNumber(validation.data);
    if (!company) {
      return NextResponse.json(
        {
          error: `No company found with number "${validation.data}".`,
          code: 'NOT_FOUND',
        },
        { status: 404 },
      );
    }

    // Find all companies sharing the exact same registered name so users can compare duplicates
    const sameNameSearch = index.search(company.name, undefined, 1, 50);
    const sameNameCompanies = sameNameSearch.results
      .map((r) => r.company)
      .filter(
        (c) =>
          c.name === company.name && c.company_number !== company.company_number,
      );

    return NextResponse.json(
      {
        company,
        sameNameCompanies,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (err) {
    console.error('GET /api/company/[number] failed:', err);
    return NextResponse.json(
      {
        error: 'Unable to load company details right now.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 },
    );
  }
}
