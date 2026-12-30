import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getCompany } from '@/app/api/company/[number]/route';
import { GET as getSearch } from '@/app/api/search/route';
import { MAX_QUERY_LENGTH, validateSearchParams } from '@/lib/apiValidation';
import { getSearchIndex } from '@/lib/searchService';

describe('API validation and route handlers', () => {
  it('enforces 200-character query limit and valid state/status/page parameters', () => {
    const index = getSearchIndex();
    const longQuery = 'a'.repeat(MAX_QUERY_LENGTH + 1);
    const resTooLong = validateSearchParams(
      new URLSearchParams({ q: longQuery }),
      index.getAllStates(),
      index.getAllStatuses(),
    );
    expect(resTooLong.ok).toBe(false);
    if (!resTooLong.ok) {
      expect(resTooLong.status).toBe(400);
      expect(resTooLong.code).toBe('QUERY_TOO_LONG');
    }

    const resBadState = validateSearchParams(
      new URLSearchParams({ q: 'Manthan', state: 'Atlantis' }),
      index.getAllStates(),
      index.getAllStatuses(),
    );
    expect(resBadState.ok).toBe(false);
    if (!resBadState.ok) {
      expect(resBadState.status).toBe(400);
      expect(resBadState.code).toBe('INVALID_STATE');
    }

    const resBadStatus = validateSearchParams(
      new URLSearchParams({ q: 'Manthan', status: 'Dissolved' }),
      index.getAllStates(),
      index.getAllStatuses(),
    );
    expect(resBadStatus.ok).toBe(false);
    if (!resBadStatus.ok) {
      expect(resBadStatus.status).toBe(400);
      expect(resBadStatus.code).toBe('INVALID_STATUS');
    }

    const resBadPage = validateSearchParams(
      new URLSearchParams({ q: 'Manthan', page: '0' }),
      index.getAllStates(),
      index.getAllStatuses(),
    );
    expect(resBadPage.ok).toBe(false);

    const resMulti = validateSearchParams(
      new URLSearchParams({
        q: 'Manthan',
        state: 'Telangana,Maharashtra',
        status: 'Active,Amalgamated',
      }),
      index.getAllStates(),
      index.getAllStatuses(),
    );
    expect(resMulti.ok).toBe(true);
    if (resMulti.ok) {
      expect(resMulti.data.filters.states).toEqual(['Telangana', 'Maharashtra']);
      expect(resMulti.data.filters.statuses).toEqual(['Active', 'Amalgamated']);
    }
  });

  it('GET /api/search returns paginated results, metadata, and 400 on invalid inputs', async () => {
    const req = new NextRequest('http://localhost:3000/api/search?q=Manthan+Logistics&page=1');
    const res = await getSearch(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalStrong).toBeGreaterThanOrEqual(5);
    expect(body.meta.totalCompanies).toBe(600);
    expect(body.meta.states).toHaveLength(36);
    expect(body.meta.examples).toHaveLength(3);

    const emptyStateReq = new NextRequest(
      'http://localhost:3000/api/search?q=Manthan&state=Goa&page=1',
    );
    const emptyStateRes = await getSearch(emptyStateReq);
    expect(emptyStateRes.status).toBe(200);
    const emptyStateBody = await emptyStateRes.json();
    expect(emptyStateBody.totalStrong).toBe(0);
    expect(emptyStateBody.outsideFilterCount).toBeGreaterThan(0);

    const badReq = new NextRequest(
      `http://localhost:3000/api/search?q=${'x'.repeat(201)}`,
    );
    const badRes = await getSearch(badReq);
    expect(badRes.status).toBe(400);
    const badBody = await badRes.json();
    expect(badBody.code).toBe('QUERY_TOO_LONG');
  });

  it('GET /api/search handles pasted newlines, HTML tags, and non-Latin scripts safely', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/search?q=' +
        encodeURIComponent('<script>alert(1)</script>\n\tcompany'),
    );
    const res = await getSearch(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toEqual([]);

    const hindiReq = new NextRequest(
      'http://localhost:3000/api/search?q=' + encodeURIComponent('कंपनी सर्च'),
    );
    const hindiRes = await getSearch(hindiReq);
    expect(hindiRes.status).toBe(200);
    const hindiBody = await hindiRes.json();
    expect(hindiBody.results).toEqual([]);
  });

  it('GET /api/company/[number] returns record + duplicate siblings or 404/400', async () => {
    const req = new NextRequest('http://localhost:3000/api/company/U16488TG1997PTC100685');
    const res = await getCompany(req, {
      params: Promise.resolve({ number: 'U16488TG1997PTC100685' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.company.name).toBe('Manthan Logistics Private Limited');
    expect(body.sameNameCompanies).toHaveLength(4);

    const missingRes = await getCompany(
      new NextRequest('http://localhost:3000/api/company/U99999MH2099PTC999999'),
      { params: Promise.resolve({ number: 'U99999MH2099PTC999999' }) },
    );
    expect(missingRes.status).toBe(404);

    const invalidRes = await getCompany(
      new NextRequest('http://localhost:3000/api/company/bad!cin'),
      { params: Promise.resolve({ number: 'bad!cin' }) },
    );
    expect(invalidRes.status).toBe(400);
  });
});
