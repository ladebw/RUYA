import { describe, expect, it } from 'vitest';

import {
  extractDreamEntities,
  suggestDreamTitle,
} from '@/services/symbols/extractor';
import { buildTaxonomyIndex } from '@/services/symbols/taxonomy';
import { SEED_SYMBOLS } from '@/content/symbols';
import { assessDreamSafety } from '@/services/safety/detection';

const index = buildTaxonomyIndex();

describe('extractDreamEntities', () => {
  it('finds symbols by canonical name', () => {
    const result = extractDreamEntities(
      'I was swimming in the ocean and the water was calm.',
      { index },
    );

    const slugs = result.symbols.map((symbol) => symbol.slug);
    expect(slugs).toContain('ocean');
    expect(slugs).toContain('swimming');
  });

  it('finds symbols through aliases', () => {
    const result = extractDreamEntities('A serpent coiled beside the door.', { index });
    const slugs = result.symbols.map((symbol) => symbol.slug);
    expect(slugs).toContain('snake');
    expect(slugs).toContain('door');
  });

  it('orders symbols by salience and counts occurrences', () => {
    const result = extractDreamEntities(
      'Water everywhere. Water in the hall, water on the stairs, and then a single bird.',
      { index },
    );

    expect(result.symbols[0]?.slug).toBe('water');
    expect(result.symbols[0]?.occurrences).toBeGreaterThanOrEqual(3);
    expect(result.symbols[0]?.salience).toBeGreaterThan(
      result.symbols[result.symbols.length - 1]?.salience ?? 0,
    );
  });

  it('captures the sentence a symbol appeared in', () => {
    const result = extractDreamEntities(
      'The room was quiet. A snake lay coiled beside the window. I left quickly.',
      { index },
    );

    const snake = result.symbols.find((symbol) => symbol.slug === 'snake');
    expect(snake?.context).toContain('coiled beside the window');
  });

  it('detects emotions with intensity and valence', () => {
    const result = extractDreamEntities(
      'I was terrified and anxious, then suddenly relieved and calm.',
      { index },
    );

    const labels = result.emotions.map((emotion) => emotion.label);
    expect(labels).toContain('fear');
    expect(labels).toContain('relief');

    const fear = result.emotions.find((emotion) => emotion.label === 'fear');
    expect(fear?.valence).toBeLessThan(0);
  });

  it('detects people and places', () => {
    const result = extractDreamEntities(
      'My mother was in the kitchen of the old house, and a stranger stood in the garden.',
      { index },
    );

    expect(result.people).toContain('mother');
    expect(result.places.length).toBeGreaterThan(0);
  });

  it('infers themes from the text', () => {
    const result = extractDreamEntities(
      'I was lost and running, searching for a way out of the maze.',
      { index },
    );

    expect(result.themes.length).toBeGreaterThan(0);
  });

  it('promotes a category theme when several symbols share it', () => {
    const result = extractDreamEntities(
      'The ocean met the river under a sky of rain and the water kept rising.',
      { index },
    );

    expect(result.themes).toContain('emotional life');
  });

  it('handles empty and whitespace-only input', () => {
    for (const input of ['', '   ', '\n\n']) {
      const result = extractDreamEntities(input, { index });
      expect(result.symbols).toEqual([]);
      expect(result.emotions).toEqual([]);
      expect(result.wordCount).toBe(0);
    }
  });

  it('respects the maxSymbols cap', () => {
    const text = SEED_SYMBOLS.slice(0, 30)
      .map((symbol) => symbol.canonicalName)
      .join(' and ');
    const result = extractDreamEntities(text, { index, maxSymbols: 5 });
    expect(result.symbols.length).toBeLessThanOrEqual(5);
  });

  it('matches symbols inside an Arabic-language dream', () => {
    const result = extractDreamEntities('رأيت ماءً في البيت وبابًا مفتوحًا.', { index });
    const slugs = result.symbols.map((symbol) => symbol.slug);
    expect(slugs).toContain('water');
    expect(slugs).toContain('door');
  });

  it('matches symbols inside a French-language dream', () => {
    const result = extractDreamEntities("J'ai vu de l'eau et un serpent dans la maison.", {
      index,
    });
    const slugs = result.symbols.map((symbol) => symbol.slug);
    expect(slugs).toContain('water');
    expect(slugs).toContain('snake');
  });

  it('is deterministic', () => {
    const text = 'The storm broke over the house while the river rose.';
    const first = extractDreamEntities(text, { index });
    const second = extractDreamEntities(text, { index });
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});

describe('buildTaxonomyIndex', () => {
  it('contains every curated symbol once', () => {
    expect(index.entries).toHaveLength(SEED_SYMBOLS.length);
    expect(index.bySlug.size).toBe(SEED_SYMBOLS.length);
  });

  it('maps aliases to their symbol slug', () => {
    expect(index.termToSlug.get('serpent')).toBe('snake');
    expect(index.termToSlug.get('ماء')).toBe('water');
  });
});

describe('suggestDreamTitle', () => {
  it('builds a title from the top symbols', () => {
    const result = extractDreamEntities('The water rose and the door was locked.', { index });
    expect(suggestDreamTitle(result)).toMatch(/water|door/i);
  });

  it('falls back when nothing was detected', () => {
    const result = extractDreamEntities('Hmm.', { index });
    expect(suggestDreamTitle(result, 'Untitled dream')).toBe('Untitled dream');
  });
});

describe('assessDreamSafety', () => {
  it('does not flag ordinary dream content', () => {
    expect(assessDreamSafety('I dreamed of drowning in the sea.').level).toBe('none');
    expect(assessDreamSafety('Someone died in my dream.').level).toBe('none');
  });

  it('flags explicit self-harm language at the highest level', () => {
    const assessment = assessDreamSafety('I kept thinking about killing myself.');
    expect(assessment.level).toBe('high');
    expect(assessment.shouldSurfaceSupport).toBe(true);
    expect(assessment.message).toBeTruthy();
  });

  it('flags a sense of real danger as elevated', () => {
    expect(assessDreamSafety('He is going to kill me.').level).toBe('elevated');
  });

  it('recognises Arabic self-harm language', () => {
    expect(assessDreamSafety('كنت أفكر في الانتحار').level).toBe('high');
  });

  it('never presents itself as a clinical assessment', () => {
    const message = assessDreamSafety('I want to die.').message ?? '';
    expect(message).toMatch(/talk to someone|reach out|crisis/i);
    expect(message).not.toMatch(/diagnos/i);
  });
});
