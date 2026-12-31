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
    expect(normaliseText('Alpha & Beta')).toBe('alpha beta');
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

  it('ignores leading M/s, M/s., and Messrs while keeping words that merely start with Ms', () => {
    expect(normaliseText('M/s Everline Foods Pvt Ltd')).toBe('everline foods private limited');
    expect(normaliseText('M/s. Everline Foods Pvt. Ltd.')).toBe('everline foods private limited');
    expect(normaliseText('Messrs Everline Foods Pvt Ltd')).toBe('everline foods private limited');
    expect(normaliseText('Messrs. Parvatiya Trading Private Limited')).toBe(
      'parvatiya trading private limited',
    );

    // Words merely starting with "Ms" must never be stripped
    expect(normaliseText('Msme Foods Pvt Ltd')).toBe('msme foods private limited');
    expect(normaliseText('Msquare Chemicals Private Limited')).toBe(
      'msquare chemicals private limited',
    );
    expect(normaliseText('Ms Trading Limited')).toBe('ms trading limited');
  });

  it('normalises Pvt. Ltd., Pvt.Ltd, (P) Ltd, and P. Ltd. to Private Limited', () => {
    const forms = [
      'Everline Foods Pvt. Ltd.',
      'Everline Foods Pvt.Ltd',
      'Everline Foods (P) Ltd',
      'Everline Foods P. Ltd.',
    ];
    for (const form of forms) {
      const parsed = parseNormalisedName(form);
      expect(parsed.normalised).toBe('everline foods private limited');
      expect(parsed.legalForm).toBe('private');
      expect(parsed.coreTokens).toEqual(['everline', 'foods']);
    }
  });

  it('ignores trailing punctuation, surrounding quotes, and extra spaces', () => {
    expect(normaliseText('  "M/s.   Everline   Foods   Pvt. Ltd.,"  ')).toBe(
      'everline foods private limited',
    );
    expect(normaliseText("  'Parvatiya Trading (P) Ltd.';  ")).toBe(
      'parvatiya trading private limited',
    );
    expect(normaliseText('“Messrs   Everline   Foods   P. Ltd.”...')).toBe(
      'everline foods private limited',
    );
  });

  it('ignores connectors & + and , . - / _ between words while keeping "and" inside words', () => {
    expect(normaliseText('Manthan & Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan + Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan and Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan-Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan, Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan.Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan / Logistics')).toBe('manthan logistics');
    expect(normaliseText('Manthan_Logistics')).toBe('manthan logistics');

    // "and" inside words must remain intact
    expect(normaliseText('Chandika & Foods')).toBe('chandika foods');
    expect(normaliseText('Sandhya + Land and Trading')).toBe('sandhya land trading');
    expect(normaliseText('Bandhan-Logistics')).toBe('bandhan logistics');
  });
});
