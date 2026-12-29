import { InMemorySearchIndex } from '@/search/index';
import { loadCompaniesFromCsv } from '@/search/loader';
import type { SearchIndex } from '@/search/types';

const globalForSearch = globalThis as typeof globalThis & {
  __filesureSearchIndex?: SearchIndex;
};

export function getSearchIndex(): SearchIndex {
  if (!globalForSearch.__filesureSearchIndex) {
    const records = loadCompaniesFromCsv();
    globalForSearch.__filesureSearchIndex = new InMemorySearchIndex(records);
  }
  return globalForSearch.__filesureSearchIndex;
}
