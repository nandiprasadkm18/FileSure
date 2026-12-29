import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { InMemorySearchIndex } from '@/search/index';
import { loadCompaniesFromCsv } from '@/search/loader';

interface GoldenCase {
  id: string;
  category: string;
  evaluation_type: 'single' | 'multi_ordered' | 'close_cin' | 'no_match';
  query: string;
  expected_cins: string[];
  notes: string;
}

describe('Golden Set Evaluation (62 queries)', () => {
  let index: InMemorySearchIndex;
  let goldenCases: GoldenCase[];

  beforeAll(() => {
    const records = loadCompaniesFromCsv();
    expect(records).toHaveLength(600);
    index = new InMemorySearchIndex(records);

    const rawGolden = fs.readFileSync(
      path.join(process.cwd(), 'data', 'golden-set.json'),
      'utf-8',
    );
    goldenCases = JSON.parse(rawGolden) as GoldenCase[];
    expect(goldenCases.length).toBeGreaterThanOrEqual(50);
  });

  it('reports single-answer Top-1/Top-3, multi-ordered, close-CIN, and no-match accuracy', () => {
    const singleCases = goldenCases.filter((c) => c.evaluation_type === 'single');
    const multiCases = goldenCases.filter((c) => c.evaluation_type === 'multi_ordered');
    const closeCinCases = goldenCases.filter((c) => c.evaluation_type === 'close_cin');
    const noMatchCases = goldenCases.filter((c) => c.evaluation_type === 'no_match');

    let singleTop1 = 0;
    let singleTop3 = 0;
    let multiExactOrderPass = 0;
    let closeCinPass = 0;
    let noMatchPass = 0;
    const failures: string[] = [];

    for (const tc of singleCases) {
      const resp = index.search(tc.query, undefined, 1, 50);
      // Typo single cases (G-49..G-53) appear in weakResults when strong results are empty
      const combined = [...resp.results, ...resp.weakResults].map(
        (r) => r.company.company_number,
      );
      const expected = tc.expected_cins[0];
      if (combined[0] === expected) singleTop1++;
      if (combined.slice(0, 3).includes(expected)) {
        singleTop3++;
      } else {
        failures.push(`${tc.id} (${tc.query}): expected ${expected}, got [${combined.slice(0, 5).join(', ')}]`);
      }
      if (combined[0] !== expected && combined.slice(0, 3).includes(expected)) {
        failures.push(`${tc.id} (${tc.query}): expected #1 ${expected}, got #1 ${combined[0]}`);
      }
    }

    for (const tc of multiCases) {
      const resp = index.search(tc.query, undefined, 1, 50);
      const combined = [...resp.results, ...resp.weakResults].map(
        (r) => r.company.company_number,
      );
      const prefixSlice = combined.slice(0, tc.expected_cins.length);
      const exactMatch =
        prefixSlice.length === tc.expected_cins.length &&
        tc.expected_cins.every((cin, idx) => prefixSlice[idx] === cin);

      if (exactMatch) {
        multiExactOrderPass++;
      } else {
        failures.push(
          `${tc.id} (${tc.query}): expected ordered [${tc.expected_cins.join(', ')}], got [${combined.join(', ')}]`,
        );
      }
    }

    for (const tc of closeCinCases) {
      const resp = index.search(tc.query, undefined, 1, 20);
      const ok =
        resp.results.length === 0 &&
        resp.weakResults.length >= 1 &&
        resp.weakResults[0].tier === 'close_cin' &&
        resp.weakResults[0].company.company_number === tc.expected_cins[0];
      if (ok) {
        closeCinPass++;
      } else {
        failures.push(
          `${tc.id} (${tc.query}): expected close_cin ${tc.expected_cins[0]}, got strong=${resp.results.length}, weak=${resp.weakResults.map((w) => `${w.tier}:${w.company.company_number}`).join(',')}`,
        );
      }
    }

    for (const tc of noMatchCases) {
      const resp = index.search(tc.query, undefined, 1, 20);
      // Must return zero strong matches
      const ok = resp.results.length === 0;
      if (ok) {
        noMatchPass++;
      } else {
        failures.push(
          `${tc.id} (${tc.query}): expected 0 strong matches, got ${resp.results.length} [${resp.results.map((r) => r.company.company_number).join(', ')}]`,
        );
      }
    }

    const summary = {
      singleCount: singleCases.length,
      singleTop1,
      singleTop1Pct: ((singleTop1 / singleCases.length) * 100).toFixed(1),
      singleTop3,
      singleTop3Pct: ((singleTop3 / singleCases.length) * 100).toFixed(1),
      multiCount: multiCases.length,
      multiExactOrderPass,
      multiExactOrderPct: ((multiExactOrderPass / multiCases.length) * 100).toFixed(1),
      closeCinPass,
      closeCinCount: closeCinCases.length,
      noMatchPass,
      noMatchCount: noMatchCases.length,
      failures,
    };

    console.info('GOLDEN_SET_METRICS:', JSON.stringify(summary, null, 2));

    expect(failures).toEqual([]);
    expect(singleTop1).toBe(singleCases.length);
    expect(singleTop3).toBe(singleCases.length);
    expect(multiExactOrderPass).toBe(multiCases.length);
    expect(closeCinPass).toBe(closeCinCases.length);
    expect(noMatchPass).toBe(noMatchCases.length);
  });
});
