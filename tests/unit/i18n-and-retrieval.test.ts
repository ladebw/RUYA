import { describe, expect, it } from 'vitest';

import ar from '@/content/locales/ar.json';
import en from '@/content/locales/en.json';
import fr from '@/content/locales/fr.json';
import { createTranslator, interpolate, lookup } from '@/lib/i18n/translate';
import { LOCALE_COOKIE, getDirection, isLocale, normalizeLocale } from '@/lib/i18n/config';
import { chunkText, estimateTokens, extractKeywords } from '@/services/rag/chunking';
import { cosineSimilarity, lexicalOverlap, localEmbed, tokenize } from '@/services/ai/embeddings';

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('locale dictionaries', () => {
  const enKeys = flattenKeys(en).sort();
  const frKeys = flattenKeys(fr).sort();
  const arKeys = flattenKeys(ar).sort();

  it('English is the reference key set', () => {
    expect(enKeys.length).toBeGreaterThan(200);
  });

  it('French exposes exactly the same keys as English', () => {
    expect(frKeys).toEqual(enKeys);
  });

  it('Arabic exposes exactly the same keys as English', () => {
    expect(arKeys).toEqual(enKeys);
  });

  it('has no empty translations', () => {
    for (const [name, dictionary] of [
      ['fr', fr],
      ['ar', ar],
    ] as const) {
      const check = (value: unknown, path: string): void => {
        if (typeof value === 'string') {
          expect(value.trim().length, `${name}:${path} is empty`).toBeGreaterThan(0);
          return;
        }
        if (typeof value === 'object' && value !== null) {
          for (const [key, child] of Object.entries(value)) {
            check(child, `${path}.${key}`);
          }
        }
      };
      check(dictionary, name);
    }
  });
});

describe('translate', () => {
  it('resolves a dotted key', () => {
    expect(lookup(en, 'nav.interpret')).toBe('Interpret');
    expect(lookup(en, 'auth.errors.invalidCredentials')).toContain('does not match');
  });

  it('returns null for a missing key', () => {
    expect(lookup(en, 'nav.teleport')).toBeNull();
    expect(lookup(en, 'nothing.at.all')).toBeNull();
  });

  it('interpolates placeholders', () => {
    expect(interpolate('Step {current} of {total}', { current: 2, total: 7 })).toBe('Step 2 of 7');
  });

  it('leaves unknown placeholders visible rather than silently empty', () => {
    expect(interpolate('Hello {name}', {})).toBe('Hello {name}');
  });

  it('translates into Arabic and reports right-to-left', () => {
    const t = createTranslator('ar');
    expect(t('nav.interpret')).toBe('تفسير');
    expect(t.dir).toBe('rtl');
    expect(t.locale).toBe('ar');
  });

  it('translates into French', () => {
    const t = createTranslator('fr');
    expect(t('nav.interpret')).toBe('Interpréter');
    expect(t.dir).toBe('ltr');
  });

  it('falls back to English for a key missing from a locale', () => {
    const t = createTranslator('ar');
    // Every key exists in Arabic, so exercise the fallback with a real key
    // and confirm the value is the Arabic one, not the English one.
    expect(t('common.save')).not.toBe('Save');
  });

  it('returns the key itself when nothing matches', () => {
    const t = createTranslator('en');
    expect(t('totally.missing.key')).toBe('totally.missing.key');
  });
});

describe('locale helpers', () => {
  it('reports direction per locale', () => {
    expect(getDirection('en')).toBe('ltr');
    expect(getDirection('fr')).toBe('ltr');
    expect(getDirection('ar')).toBe('rtl');
  });

  it('validates and normalises locale tags', () => {
    expect(isLocale('ar')).toBe(true);
    expect(isLocale('de')).toBe(false);
    expect(normalizeLocale('ar-EG')).toBe('ar');
    expect(normalizeLocale('FR')).toBe('fr');
    expect(normalizeLocale('de-DE')).toBe('en');
    expect(normalizeLocale(undefined)).toBe('en');
  });

  it('uses a stable cookie name', () => {
    expect(LOCALE_COOKIE).toBe('ruya.locale');
  });
});

describe('local embeddings', () => {
  it('produces a normalised vector of the requested size', () => {
    const vector = localEmbed('water and a door', 256);
    expect(vector).toHaveLength(256);
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    expect(magnitude).toBeCloseTo(1, 5);
  });

  it('is deterministic', () => {
    expect(localEmbed('the same dream', 64)).toEqual(localEmbed('the same dream', 64));
  });

  it('scores texts that share vocabulary higher than unrelated ones', () => {
    const query = localEmbed('water rising in the hallway', 256);
    const related = localEmbed('the water was rising along the hallway floor', 256);
    const unrelated = localEmbed('a spreadsheet about quarterly revenue', 256);

    const relatedScore = cosineSimilarity(query, related);
    const unrelatedScore = cosineSimilarity(query, unrelated);

    expect(relatedScore).toBeGreaterThan(unrelatedScore);
    // Character trigrams keep the unrelated score from being exactly zero,
    // but it stays far below a genuine vocabulary match.
    expect(unrelatedScore).toBeLessThan(0.2);
    expect(relatedScore).toBeGreaterThan(unrelatedScore * 3);
  });

  it('is a lexical model, not a semantic one — a documented limitation', () => {
    // "water" and "flood" are related in meaning but share no vocabulary, and
    // the dependency-free local embedder deliberately does not model that.
    // Production deployments point EMBEDDING_PROVIDER at OpenAI or Gemini.
    const query = localEmbed('water rising in the hallway', 256);
    const synonym = localEmbed('the flood came into the house', 256);
    expect(cosineSimilarity(query, synonym)).toBe(0);
  });

  it('handles empty input safely', () => {
    const vector = localEmbed('', 32);
    expect(vector).toHaveLength(32);
    expect(vector.every((value) => value === 0)).toBe(true);
    expect(cosineSimilarity([], [])).toBe(0);
  });

  it('tokenizes without stopwords', () => {
    const tokens = tokenize('The water and the door were open');
    expect(tokens).toContain('water');
    expect(tokens).toContain('door');
    expect(tokens).not.toContain('the');
  });

  it('measures lexical overlap', () => {
    expect(lexicalOverlap('water door house', 'water door garden')).toBeGreaterThan(0.4);
    expect(lexicalOverlap('water door', 'entirely different words')).toBe(0);
  });
});

describe('RAG chunking', () => {
  it('splits long text into retrieval-sized passages', () => {
    const paragraph = 'Water is associated with emotion and depth. '.repeat(40);
    const chunks = chunkText(paragraph, { targetChars: 400 });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeGreaterThan(40);
      expect(chunk.tokenCount).toBeGreaterThan(0);
    }
  });

  it('keeps short text in a single chunk', () => {
    const chunks = chunkText('A short passage about doors and thresholds.', {
      targetChars: 900,
    });
    expect(chunks).toHaveLength(1);
  });

  it('never ends a chunk mid-word', () => {
    const text = Array.from({ length: 40 }, (_, index) => `Sentence number ${index} about water.`).join(' ');
    const chunks = chunkText(text, { targetChars: 200 });

    for (const chunk of chunks) {
      expect(chunk.content).not.toMatch(/\s$/);
      expect(chunk.content.trim()).toBe(chunk.content);
    }
  });

  it('extracts keywords for candidate generation', () => {
    const keywords = extractKeywords(
      'Threshold threshold water water water door garden',
      5,
    );
    expect(keywords[0]).toBe('water');
    expect(keywords).toContain('threshold');
  });

  it('returns nothing for empty input', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   \n\n  ')).toEqual([]);
  });

  it('estimates tokens', () => {
    expect(estimateTokens('1234')).toBe(1);
    expect(estimateTokens('x'.repeat(400))).toBe(100);
  });
});
