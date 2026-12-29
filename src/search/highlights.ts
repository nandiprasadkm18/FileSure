import type { HighlightSpan } from './types';

interface WordSpan {
  start: number;
  end: number;
  norm: string;
}

function extractWordSpans(raw: string): WordSpan[] {
  const spans: WordSpan[] = [];
  const regex = /[a-zA-Z0-9]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    let norm = match[0].toLowerCase();
    if (norm === 'pvt') norm = 'private';
    if (norm === 'ltd') norm = 'limited';
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      norm,
    });
  }
  return spans;
}

export function mergeSpans(spans: HighlightSpan[]): HighlightSpan[] {
  if (spans.length <= 1) return spans;
  const sorted = [...spans].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: HighlightSpan[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function computeCinHighlights(
  rawCin: string,
  cinQuery: string,
  mode: 'exact' | 'partial' | 'close',
): HighlightSpan[] {
  if (!rawCin || !cinQuery) return [];
  if (mode === 'exact') {
    return [{ start: 0, end: rawCin.length }];
  }
  if (mode === 'partial') {
    const idx = rawCin.toUpperCase().indexOf(cinQuery.toUpperCase());
    if (idx >= 0) {
      return [{ start: idx, end: idx + cinQuery.length }];
    }
    return [];
  }
  // Close CIN: highlight matching prefix/suffix spans so any 1-char mismatch stands out
  const upperCin = rawCin.toUpperCase();
  const upperQ = cinQuery.toUpperCase();
  const spans: HighlightSpan[] = [];
  const minLen = Math.min(upperCin.length, upperQ.length);
  let runStart: number | null = null;
  for (let i = 0; i < minLen; i++) {
    if (upperCin[i] === upperQ[i]) {
      if (runStart === null) runStart = i;
    } else if (runStart !== null) {
      spans.push({ start: runStart, end: i });
      runStart = null;
    }
  }
  if (runStart !== null) {
    spans.push({ start: runStart, end: minLen });
  }
  return spans;
}

export function computeTextHighlights(
  rawText: string,
  matchedQueryTokens: string[],
  mode: 'exact' | 'prefix' | 'tokens' | 'typo' | 'compact',
  prefixQuery?: string,
): HighlightSpan[] {
  if (!rawText) return [];

  if (mode === 'compact') {
    // Highlight all non-legal core words when joined query matched compacted core
    const words = extractWordSpans(rawText).filter(
      (w) => w.norm !== 'private' && w.norm !== 'limited' && w.norm !== 'india',
    );
    return mergeSpans(words.map((w) => ({ start: w.start, end: w.end })));
  }

  const words = extractWordSpans(rawText);
  if (words.length === 0) return [];

  if (mode === 'prefix' && prefixQuery) {
    const qTokens = prefixQuery.split(' ').filter(Boolean);
    const spans: HighlightSpan[] = [];
    for (let i = 0; i < qTokens.length && i < words.length; i++) {
      const qt = qTokens[i];
      const w = words[i];
      if (i < qTokens.length - 1 && w.norm === qt) {
        spans.push({ start: w.start, end: w.end });
      } else if (w.norm.startsWith(qt)) {
        const len = Math.min(qt.length, w.end - w.start);
        spans.push({ start: w.start, end: w.start + len });
      }
    }
    if (spans.length > 0) return mergeSpans(spans);
  }

  const spans: HighlightSpan[] = [];
  const usedWordIndices = new Set<number>();

  for (const qt of matchedQueryTokens) {
    if (!qt) continue;
    // Exact or merged adjacent words match
    let found = false;
    for (let i = 0; i < words.length; i++) {
      if (usedWordIndices.has(i)) continue;
      if (words[i].norm === qt) {
        spans.push({ start: words[i].start, end: words[i].end });
        usedWordIndices.add(i);
        found = true;
        break;
      }
    }
    if (found) continue;

    // Check prefix or split-word match against individual word
    for (let i = 0; i < words.length; i++) {
      if (usedWordIndices.has(i)) continue;
      if (words[i].norm.startsWith(qt) || qt.startsWith(words[i].norm)) {
        const len = Math.min(qt.length, words[i].end - words[i].start);
        spans.push({
          start: words[i].start,
          end: words[i].norm.startsWith(qt) ? words[i].start + len : words[i].end,
        });
        usedWordIndices.add(i);
        found = true;
        break;
      }
    }
    if (found) continue;

    // Fallback for typo-matched word: match closest unused word by shared characters
    if (mode === 'typo') {
      for (let i = 0; i < words.length; i++) {
        if (usedWordIndices.has(i)) continue;
        if (words[i].norm !== 'private' && words[i].norm !== 'limited') {
          spans.push({ start: words[i].start, end: words[i].end });
          usedWordIndices.add(i);
          break;
        }
      }
    }
  }

  return mergeSpans(spans);
}
