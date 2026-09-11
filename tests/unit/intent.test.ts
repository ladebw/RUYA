import { describe, expect, it } from 'vitest';

import {
  READING_TOPICS,
  TOPIC_DEFINITIONS,
  TOPIC_LABELS,
  describeTopic,
  detectIntent,
  isSpeculativeTopic,
} from '@/services/reading/intent';

/**
 * Intent detection is what makes "no modes" possible: the reader never picks a
 * category, so the classifier has to hold up across the topics RUYA claims to
 * read, in every supported language.
 */
describe('detectIntent — English', () => {
  it('reads a plain narrative as a dream, without the word "dream"', () => {
    const intent = detectIntent(
      'I was standing in a house that was not mine. There was water on the floor and a door at the end.',
    );
    expect(intent.topic).toBe('dream');
  });

  it('reads an explicit dream report as a dream', () => {
    expect(detectIntent('I had a strange dream last night about a snake.').topic).toBe('dream');
  });

  it('reads a nightmare as a dream', () => {
    expect(detectIntent('I keep having the same nightmare about falling.').topic).toBe('dream');
  });

  it('detects astrology', () => {
    expect(detectIntent('What does my birth chart say about this?').topic).toBe('astrology');
    expect(detectIntent('I am a Leo, does my zodiac sign matter here?').topic).toBe('astrology');
    expect(detectIntent('Mercury retrograde started yesterday.').topic).toBe('astrology');
  });

  it('detects numerology', () => {
    expect(detectIntent('I keep seeing the number 7 everywhere.').topic).toBe('numerology');
    expect(detectIntent('What is my life path number?').topic).toBe('numerology');
  });

  it('detects tarot', () => {
    expect(detectIntent('I pulled the Tower in my tarot spread.').topic).toBe('tarot');
    expect(detectIntent('What does the major arcana say?').topic).toBe('tarot');
  });

  it('detects omens and signs', () => {
    expect(detectIntent('Is this a bad omen?').topic).toBe('omens');
    expect(detectIntent('I saw an owl at noon, is this a sign?').topic).toBe('omens');
  });

  it('detects synchronicity', () => {
    expect(detectIntent('I keep seeing the same word over and over, is that synchronicity?').topic).toBe(
      'synchronicity',
    );
    expect(detectIntent('That coincidence was too strange.').topic).toBe('synchronicity');
  });

  it('detects fortune-telling framing', () => {
    expect(detectIntent('Can you tell my fortune?').topic).toBe('fortune');
  });

  it('detects a spiritual question', () => {
    expect(detectIntent('I have been praying and I feel far from my soul.').topic).toBe('spiritual');
  });

  it('detects symbolism questions', () => {
    expect(detectIntent('What is the symbolism of a locked door?').topic).toBe('symbolism');
  });

  it('falls back to a dream reading for empty input rather than failing', () => {
    for (const input of ['', '   ', '\n']) {
      const intent = detectIntent(input);
      expect(READING_TOPICS).toContain(intent.topic);
      expect(intent.confidence).toBeGreaterThan(0);
      expect(intent.traditions.length).toBeGreaterThan(0);
      expect(intent.style).toBeTruthy();
    }
  });
});

describe('detectIntent — other languages', () => {
  it('detects a dream written in French', () => {
    expect(detectIntent("J'ai rêvé que je marchais dans une maison vide.").topic).toBe('dream');
  });

  it('detects astrology written in French', () => {
    expect(detectIntent('Que dit mon thème astral ?').topic).toBe('astrology');
  });

  it('detects a dream written in Arabic', () => {
    expect(detectIntent('رأيت في المنام أنني أمشي في بيت فارغ.').topic).toBe('dream');
  });

  it('detects astrology written in Arabic', () => {
    expect(detectIntent('ما معنى برجي الطالع؟').topic).toBe('astrology');
  });

  it('detects numerology written in Arabic', () => {
    expect(detectIntent('أرى الرقم سبعة في كل مكان.').topic).toBe('numerology');
  });
});

describe('detectIntent — shape and routing', () => {
  it('reports a bounded confidence', () => {
    for (const input of [
      'I dreamed of water',
      'a',
      'my horoscope said something odd about saturn',
      'What does the number 3 mean?',
    ]) {
      const { confidence } = detectIntent(input);
      expect(confidence).toBeGreaterThan(0);
      expect(confidence).toBeLessThanOrEqual(1);
    }
  });

  it('is more confident when one topic clearly dominates', () => {
    const decisive = detectIntent('I pulled the Tower card in my tarot spread during a tarot reading');
    const mixed = detectIntent('I dreamed about my horoscope and a tarot card and the number 7');
    expect(decisive.confidence).toBeGreaterThanOrEqual(mixed.confidence);
  });

  it('records secondary topics when a text straddles several', () => {
    const intent = detectIntent('I dreamed about a tarot card and my horoscope and the number 7');
    expect(intent.secondary.length).toBeGreaterThan(0);
    expect(intent.secondary).not.toContain(intent.topic);
  });

  it('always routes to at least one tradition and one style', () => {
    for (const definition of TOPIC_DEFINITIONS) {
      expect(definition.traditions.length).toBeGreaterThan(0);
      expect(definition.style).toBeTruthy();
    }
  });

  it('covers every declared topic exactly once', () => {
    const covered = TOPIC_DEFINITIONS.map((entry) => entry.topic);
    expect(new Set(covered).size).toBe(covered.length);

    // 'general' is the internal fallback, not a classifier target.
    const classifiable = READING_TOPICS.filter((topic) => topic !== 'general');
    for (const topic of classifiable) {
      expect(covered).toContain(topic);
    }
  });

  it('is deterministic', () => {
    const text = 'I dreamed of a locked door and my horoscope mentioned Saturn.';
    expect(JSON.stringify(detectIntent(text))).toBe(JSON.stringify(detectIntent(text)));
  });

  it('labels every topic', () => {
    for (const topic of READING_TOPICS) {
      expect(TOPIC_LABELS[topic]).toBeTruthy();
      expect(describeTopic(topic)).toBeTruthy();
    }
  });

  it('marks only the genuinely speculative topics as speculative', () => {
    expect(isSpeculativeTopic('astrology')).toBe(true);
    expect(isSpeculativeTopic('fortune')).toBe(true);
    expect(isSpeculativeTopic('omens')).toBe(true);
    expect(isSpeculativeTopic('dream')).toBe(false);
    expect(isSpeculativeTopic('symbolism')).toBe(false);
  });
});
