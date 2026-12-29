import type { CompanyStatus, SearchFilters } from '@/search/types';

export const MAX_QUERY_LENGTH = 200;
export const MAX_PAGE = 1000;
export const MAX_PAGE_SIZE = 50;

export interface ValidatedSearchParams {
  q: string;
  filters: SearchFilters;
  page: number;
  pageSize: number;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; error: string; details?: Record<string, unknown> };

export function sanitizeRawQuery(raw: string): string {
  // Collapse pasted line breaks/tabs into single spaces while preserving inner text
  return raw.replace(/[\r\n\t]+/g, ' ').trim();
}

export function parseMultiParam(params: URLSearchParams, key: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of params.getAll(key)) {
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

export function validateSearchParams(
  params: URLSearchParams,
  validStates: string[],
  validStatuses: CompanyStatus[],
): ValidationResult<ValidatedSearchParams> {
  const rawQ = params.get('q') ?? '';
  const q = sanitizeRawQuery(rawQ);

  if (q.length > MAX_QUERY_LENGTH) {
    return {
      ok: false,
      status: 400,
      code: 'QUERY_TOO_LONG',
      error: `Search query must be ${MAX_QUERY_LENGTH} characters or fewer (received ${q.length}).`,
      details: { maxLength: MAX_QUERY_LENGTH, receivedLength: q.length },
    };
  }

  const parsedStates = parseMultiParam(params, 'state');
  for (const st of parsedStates) {
    if (!validStates.includes(st)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_STATE',
        error: `Unknown state filter "${st}".`,
        details: { validStates },
      };
    }
  }

  const parsedStatuses = parseMultiParam(params, 'status');
  for (const s of parsedStatuses) {
    if (!validStatuses.includes(s as CompanyStatus)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_STATUS',
        error: `Unknown status filter "${s}".`,
        details: { validStatuses },
      };
    }
  }

  const rawPage = (params.get('page') ?? '').trim();
  let page = 1;
  if (rawPage) {
    if (!/^\d+$/.test(rawPage)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PAGE',
        error: 'Page must be a positive integer.',
      };
    }
    page = Number(rawPage);
    if (page < 1 || page > MAX_PAGE) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PAGE',
        error: `Page must be between 1 and ${MAX_PAGE}.`,
      };
    }
  }

  const rawPageSize = (params.get('pageSize') ?? '').trim();
  let pageSize = 20;
  if (rawPageSize) {
    if (!/^\d+$/.test(rawPageSize)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PAGE_SIZE',
        error: 'pageSize must be a positive integer.',
      };
    }
    pageSize = Number(rawPageSize);
    if (pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PAGE_SIZE',
        error: `pageSize must be between 1 and ${MAX_PAGE_SIZE}.`,
      };
    }
  }

  return {
    ok: true,
    data: {
      q,
      filters: {
        states: parsedStates.length > 0 ? parsedStates : undefined,
        statuses:
          parsedStatuses.length > 0 ? (parsedStatuses as CompanyStatus[]) : undefined,
      },
      page,
      pageSize,
    },
  };
}

export function validateCompanyNumberParam(rawNumber: string): ValidationResult<string> {
  const trimmed = decodeURIComponent(rawNumber).trim();
  if (!trimmed || trimmed.length > 40 || !/^[a-zA-Z0-9\s-]+$/.test(trimmed)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_COMPANY_NUMBER',
      error: 'Company number must contain 1 to 40 alphanumeric characters.',
    };
  }
  const clean = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_COMPANY_NUMBER',
      error: 'Company number cannot be empty.',
    };
  }
  return { ok: true, data: clean };
}
