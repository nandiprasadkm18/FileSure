import { beforeAll, describe, expect, it } from 'vitest';
import { InMemorySearchIndex } from '@/search/index';
import { loadCompaniesFromCsv } from '@/search/loader';

describe('ranker & index unit tests', () => {
  let index: InMemorySearchIndex;

  beforeAll(() => {
    index = new InMemorySearchIndex(loadCompaniesFromCsv());
  });

  it('loads all 600 companies without modification and exposes all 36 Indian states and union territories', () => {
    expect(index.getTotalCount()).toBe(600);
    const states = index.getAllStates();
    expect(states).toHaveLength(36);
    expect(states).toEqual(
      expect.arrayContaining([
        'Andaman and Nicobar Islands',
        'Bihar',
        'Chandigarh',
        'Dadra and Nagar Haveli and Daman and Diu',
        'Delhi',
        'Goa',
        'Ladakh',
        'Lakshadweep',
        'Maharashtra',
        'Puducherry',
        'West Bengal',
      ]),
    );
    expect(index.getAllStatuses()).toEqual([
      'Active',
      'Amalgamated',
      'Strike Off',
      'Under Liquidation',
    ]);

    const c = index.getByCompanyNumber('u26441 rj 1988 plc 100137');
    expect(c?.company_number).toBe('U26441RJ1988PLC100137');
    expect(c?.entity_form).toBe('Limited');
  });

  it('returns duplicateNameCount and deterministic Active -> newest -> CIN tie-breaking', () => {
    const resp = index.search('Manthan Logistics Private Limited');
    const exactFive = resp.results.slice(0, 5);
    expect(exactFive.every((r) => r.company.name === 'Manthan Logistics Private Limited')).toBe(true);
    expect(exactFive.every((r) => r.duplicateNameCount === 5)).toBe(true);
    // First 4 are Active ordered newest -> oldest, 5th is Amalgamated
    expect(exactFive.map((r) => r.company.status)).toEqual([
      'Active',
      'Active',
      'Active',
      'Active',
      'Amalgamated',
    ]);
    expect(exactFive.slice(0, 4).map((r) => r.company.incorporated)).toEqual([
      '2006-11-19',
      '2000-12-05',
      '1997-10-23',
      '1994-04-25',
    ]);
  });

  it('keeps old_name matches visible on page 1 even for broad 1-word queries', () => {
    const resp = index.search('Manthan', undefined, 1, 20);
    expect(resp.totalStrong).toBe(33);
    expect(resp.results).toHaveLength(20);
    // Since all 20 top results are current-name matches, formerlyHighlights surfaces old_name matches on page 1
    expect(resp.formerlyHighlights.length).toBeGreaterThan(0);
    expect(resp.formerlyHighlights.every((r) => r.formerlyLabel?.startsWith('Formerly: '))).toBe(
      true,
    );
  });

  it('computes accurate highlight spans for name, old_name, and CIN', () => {
    const byName = index.search('Falconry Chemicals');
    const top = byName.results[0];
    expect(top.highlights.name.length).toBeGreaterThan(0);
    const highlightedText = top.highlights.name
      .map((s) => top.company.name.slice(s.start, s.end))
      .join(' ');
    expect(highlightedText.toLowerCase()).toContain('falconry');
    expect(highlightedText.toLowerCase()).toContain('chemicals');

    const byOld = index.search('Everline Foods Pvt Ltd');
    expect(byOld.results[0].formerlyLabel).toBe('Formerly: Everline Foods Pvt Ltd');
    expect(byOld.results[0].highlights.old_name.length).toBeGreaterThan(0);

    const byCin = index.search('MH2014');
    const cinMatch = byCin.results[0];
    expect(
      cinMatch.highlights.company_number.map((s) =>
        cinMatch.company.company_number.slice(s.start, s.end),
      ),
    ).toEqual(['MH2014']);
  });

  it('filters by multiple states and statuses and reports outsideFilterCount accurately', () => {
    const unfiltered = index.search('Manthan Logistics Private Limited');
    const filtered = index.search('Manthan Logistics Private Limited', {
      states: ['Telangana'],
      statuses: ['Active'],
    });
    expect(filtered.results.map((r) => r.company.company_number)).toEqual([
      'U98736TG2000PTC157129',
      'U16488TG1997PTC100685',
    ]);
    expect(filtered.outsideFilterCount).toBe(unfiltered.totalStrong - 2);

    const multi = index.search('Manthan Logistics Private Limited', {
      states: ['Telangana', 'Maharashtra'],
      statuses: ['Active', 'Amalgamated'],
    });
    expect(multi.results.map((r) => r.company.company_number)).toEqual([
      'U98736TG2000PTC157129',
      'U16488TG1997PTC100685',
      'U36240MH2012PTC125756',
    ]);
  });

  it('keeps brand-only fallback separate from weakResults for unmatched brand + sector queries', () => {
    const resp = index.search('Aarohan Healthcare');
    expect(resp.results).toEqual([]);
    expect(resp.weakResults).toEqual([]);
    expect(resp.brandFallbackName).toBe('Aarohan');
    expect(resp.brandFallbackResults.length).toBeGreaterThan(0);
    expect(resp.brandFallbackResults.every((r) => r.company.name.startsWith('Aarohan'))).toBe(true);
    expect(resp.brandFallbackResults.every((r) => r.matchReason === 'Other Aarohan company')).toBe(
      true,
    );

    const resp2 = index.search('Zephyrus Agro');
    expect(resp2.results).toEqual([]);
    expect(resp2.weakResults).toEqual([]);
    expect(resp2.brandFallbackName).toBe('Zephyrus');
    expect(resp2.brandFallbackResults.length).toBeGreaterThan(0);
  });

  it('matches "M/s. Everline Foods Pvt. Ltd." to the company formerly named Everline Foods Pvt Ltd', () => {
    const resp = index.search('M/s. Everline Foods Pvt. Ltd.');
    expect(resp.results.length).toBeGreaterThan(0);
    expect(resp.results[0].company.company_number).toBe('U91543WB1991PTC100411');
    expect(resp.results[0].tier).toBe('exact_old_name');
    expect(resp.results[0].formerlyLabel).toBe('Formerly: Everline Foods Pvt Ltd');
  });

  it('handles leading honorifics, private-limited abbreviations, quotes, and trailing punctuation on both current and former names', () => {
    const currentVariants = [
      'M/s Parvatiya Trading Private Limited',
      'M/s. Parvatiya Trading Private Limited',
      'Messrs Parvatiya Trading Private Limited',
      'Parvatiya Trading Pvt. Ltd.',
      'Parvatiya Trading Pvt.Ltd',
      'Parvatiya Trading (P) Ltd',
      'Parvatiya Trading P. Ltd.',
      '  "M/s.  Parvatiya   Trading   (P) Ltd.,"  ',
    ];
    for (const q of currentVariants) {
      const resp = index.search(q);
      expect(resp.results[0]?.company.company_number, `query: ${q}`).toBe('U77625KA1992PTC100548');
      expect(resp.results[0]?.tier, `query: ${q}`).toBe('exact_current_name');
    }

    const formerVariants = [
      'M/s Everline Foods Pvt Ltd',
      'M/s. Everline Foods Pvt Ltd',
      'Messrs Everline Foods Pvt Ltd',
      'Everline Foods Pvt. Ltd.',
      'Everline Foods Pvt.Ltd',
      'Everline Foods (P) Ltd',
      'Everline Foods P. Ltd.',
      '  "M/s.   Everline   Foods   P. Ltd.";  ',
    ];
    for (const q of formerVariants) {
      const resp = index.search(q);
      expect(resp.results[0]?.company.company_number, `query: ${q}`).toBe('U91543WB1991PTC100411');
      expect(resp.results[0]?.tier, `query: ${q}`).toBe('exact_old_name');
      expect(resp.results[0]?.formerlyLabel, `query: ${q}`).toBe('Formerly: Everline Foods Pvt Ltd');
    }
  });

  it('does not strip words merely starting with "Ms"', () => {
    const resp = index.search('Msme Foods Pvt Ltd');
    expect(resp.results).toEqual([]);
    expect(resp.weakResults).toEqual([]);

    const respPlain = index.search('Ms Everline Foods');
    expect(respPlain.results).toEqual([]);
  });
});
