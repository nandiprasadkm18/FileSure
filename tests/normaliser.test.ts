import { describe, expect, it } from 'vitest';
import {
  analyseCinQuery,
  MIN_PARTIAL_CIN_LENGTH,
  normaliseCin,
  normaliseText,
  parseNormalisedName,
  parseQuery,
} from '@/search/normaliser';

describe('normaliser', () => {
  it('normalises case, punctuation, whitespace, &/and, and (India)', () => {
    expect(normaliseText('  Orchidale  Electricals, (India) Pvt. Ltd.  ')).toBe(
      'orchidale electricals india private limited',
    );
    expect(normaliseText('Alpha & Beta')).toBe('alpha and beta');
  });

  it('treats Pvt Ltd as Private Limited while distinguishing Limited vs Private Limited', () => {
    const pvt = parseNormalisedName('Tarangini Chemicals Pvt Ltd');
    const priv = parseNormalisedName('Tarangini Chemicals Private Limited');
    const pub = parseNormalisedName('Tarangini Chemicals Limited');

    expect(pvt.normalised).toBe(priv.normalised);
    expect(pvt.legalForm).toBe('private');
    expect(priv.legalForm).toBe('private');
    expect(pub.legalForm).toBe('public');
  });

  it('tracks India intent separately from core tokens', () => {
    const withIndia = parseNormalisedName('Tarangini Chemicals (India) Private Limited');
    const plain = parseNormalisedName('Tarangini Chemicals Private Limited');

    expect(withIndia.hasIndia).toBe(true);
    expect(plain.hasIndia).toBe(false);
    expect(withIndia.coreTokens).toEqual(['tarangini', 'chemicals']);
    expect(plain.coreTokens).toEqual(['tarangini', 'chemicals']);
  });

  it('generates adjacent-token merges for split brand words', () => {
    const parsed = parseQuery('blue peak healthcare');
    expect(parsed.mergedCoreCandidates).toContainEqual(['bluepeak', 'healthcare']);
  });

  it('enforces minimum partial CIN length of 6 and ignores pure alphabetic brand names', () => {
    expect(MIN_PARTIAL_CIN_LENGTH).toBe(6);
    expect(normaliseCin('u63241-up 2023 ptc 100000')).toBe('U63241UP2023PTC100000');

    expect(analyseCinQuery('U6324')).toEqual({ cinCandidate: null, cinTooShort: true });
    expect(analyseCinQuery('U63241')).toEqual({ cinCandidate: 'U63241', cinTooShort: false });
    // 8-letter brand word has no digits, so must not be treated as CIN
    expect(analyseCinQuery('Bluepeak')).toEqual({ cinCandidate: null, cinTooShort: false });
  });
});
