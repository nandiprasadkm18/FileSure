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

  it('matches Manthan Logistics connectors, joined/reordered strong forms, typos with corrected label, and zzqxv empty', () => {
    const baseline = index.search('Manthan Logistics', undefined, 1, 50);
    const expectedCins = new Set(baseline.results.map((r) => r.company.company_number));
    expect(expectedCins.size).toBe(7);

    const strongQueries = [
      'Manthan & Logistics',
      'Manthan + Logistics',
      'Manthan and Logistics',
      'Manthan-Logistics',
      'Manthan, Logistics',
      'Manthan/Logistics',
      'Manthan_Logistics',
      'ManthanLogistics',
      'Logistics Manthan',
    ];
    for (const q of strongQueries) {
      const resp = index.search(q, undefined, 1, 50);
      expect(resp.weakResults, `expected no weak results for strong query "${q}"`).toEqual([]);
      expect(new Set(resp.results.map((r) => r.company.company_number)), `strong "${q}"`).toEqual(
        expectedCins,
      );
    }

    const typoQueries = [
      'Mantan Logistics',
      'Manthan Logistcs',
      'Mnathan Logisitcs',
      'Manthen Logistic',
    ];
    for (const q of typoQueries) {
      const resp = index.search(q, undefined, 1, 50);
      expect(resp.results, `expected weak-only results for typo query "${q}"`).toEqual([]);
      expect(resp.correctedQuery, `correctedQuery for "${q}"`).toBe('Manthan Logistics');
      expect(
        new Set(resp.weakResults.map((r) => r.company.company_number)),
        `typo "${q}"`,
      ).toEqual(expectedCins);
    }

    const nonsense = index.search('zzqxv');
    expect(nonsense.results).toEqual([]);
    expect(nonsense.weakResults).toEqual([]);
    expect(nonsense.brandFallbackResults).toEqual([]);

    // Former name variations work identically to "Everline Foods"
    const everlineBase = new Set(
      index.search('Everline Foods', undefined, 1, 50).results.map((r) => r.company.company_number),
    );
    expect(everlineBase.has('U91543WB1991PTC100411')).toBe(true);
    for (const q of ['Everline & Foods', 'Everline-Foods', 'EverlineFoods', 'Foods Everline']) {
      const r = index.search(q, undefined, 1, 50);
      expect(new Set(r.results.map((x) => x.company.company_number)), `former "${q}"`).toEqual(
        everlineBase,
      );
    }
    for (const q of ['Evrline Foods', 'Everline Fods']) {
      const r = index.search(q, undefined, 1, 50);
      expect(r.correctedQuery).toBe('Everline Foods');
      expect(new Set(r.weakResults.map((x) => x.company.company_number)), `former typo "${q}"`).toEqual(
        everlineBase,
      );
    }
  });

  it('handles connector, joined/reordered, and typo variations across 25 distinct dataset company names', () => {
    // Pick 25 unique (brand, sector) pairs from the real dataset (one per distinct brand)
    const records = loadCompaniesFromCsv();
    const seenBrands = new Set<string>();
    const pairs: Array<{ brand: string; sector: string }> = [];

    for (const rec of records) {
      const words = rec.name.split(/\s+/);
      const brand = words[0];
      const sector = words[1];
      if (!brand || !sector || seenBrands.has(brand)) continue;
      if (brand === 'Manthan' && sector === 'Logistics') continue;
      seenBrands.add(brand);
      pairs.push({ brand, sector });
      if (pairs.length >= 25) break;
    }
    expect(pairs.length).toBeGreaterThanOrEqual(20);

    const dropChar = (w: string, idx: number) => w.slice(0, idx) + w.slice(idx + 1);
    const swapMid = (w: string) => {
      const i = Math.min(1, w.length - 2);
      return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
    };
    const swapVowel = (w: string) => {
      const repl: Record<string, string> = { a: 'e', e: 'a', i: 'e', o: 'u', u: 'o' };
      for (let i = 1; i < w.length - 1; i++) {
        const ch = w[i].toLowerCase();
        if (repl[ch]) return w.slice(0, i) + repl[ch] + w.slice(i + 1);
      }
      return w;
    };

    const failures: string[] = [];
    for (const { brand, sector } of pairs) {
      const baseQuery = `${brand} ${sector}`;
      const baseResp = index.search(baseQuery, undefined, 1, 50);
      const baseCins = new Set(baseResp.results.map((r) => r.company.company_number));
      if (baseCins.size === 0) {
        failures.push(`${baseQuery}: baseline had 0 results`);
        continue;
      }

      const strongVars = [
        `${brand} & ${sector}`,
        `${brand} + ${sector}`,
        `${brand} and ${sector}`,
        `${brand}-${sector}`,
        `${brand}, ${sector}`,
        `${brand}/${sector}`,
        `${brand}_${sector}`,
        `${brand}${sector}`,
        `${sector} ${brand}`,
      ];
      for (const v of strongVars) {
        const r = index.search(v, undefined, 1, 50);
        const got = new Set(r.results.map((x) => x.company.company_number));
        if (got.size !== baseCins.size || ![...baseCins].every((c) => got.has(c))) {
          failures.push(`strong "${v}" -> got ${got.size}, expected ${baseCins.size}`);
        }
      }

      const typoVars = [
        `${dropChar(brand, 2)} ${sector}`,
        `${brand} ${dropChar(sector, Math.max(2, sector.length - 2))}`,
        `${swapMid(brand)} ${swapMid(sector)}`,
        `${swapVowel(brand)} ${sector.endsWith('s') ? sector.slice(0, -1) : swapMid(sector)}`,
      ];
      for (const v of typoVars) {
        const r = index.search(v, undefined, 1, 50);
        const got = new Set(r.weakResults.map((x) => x.company.company_number));
        if (got.size !== baseCins.size || ![...baseCins].every((c) => got.has(c))) {
          failures.push(
            `typo "${v}" (base ${baseQuery}) -> got ${got.size} [${[...got].slice(0, 3)}], expected ${baseCins.size}, correctedQuery=${r.correctedQuery}`,
          );
        }
      }
    }

    expect(failures).toEqual([]);
  });
});
