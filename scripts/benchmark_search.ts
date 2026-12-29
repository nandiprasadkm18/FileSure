import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { InMemorySearchIndex } from '../src/search/index';
import { loadCompaniesFromCsv } from '../src/search/loader';

const records = loadCompaniesFromCsv();
const index = new InMemorySearchIndex(records);
const golden = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'data', 'golden-set.json'), 'utf-8'),
) as Array<{ query: string }>;

// Warm up JIT
for (const tc of golden) {
  index.search(tc.query);
}

const timings: number[] = [];
for (let round = 0; round < 5; round++) {
  for (const tc of golden) {
    const t0 = performance.now();
    index.search(tc.query);
    timings.push(performance.now() - t0);
  }
}

timings.sort((a, b) => a - b);
const p50 = timings[Math.floor(timings.length * 0.5)];
const p95 = timings[Math.floor(timings.length * 0.95)];
const max = timings[timings.length - 1];
const avg = timings.reduce((s, x) => s + x, 0) / timings.length;

console.log(
  JSON.stringify(
    {
      runs: timings.length,
      avgMs: Number(avg.toFixed(3)),
      p50Ms: Number(p50.toFixed(3)),
      p95Ms: Number(p95.toFixed(3)),
      maxMs: Number(max.toFixed(3)),
    },
    null,
    2,
  ),
);
