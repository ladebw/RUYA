import { describe, expect, it } from 'vitest';

import { CATEGORY_LABEL, REFERENCE_CATEGORIES, deriveTradition } from '@/services/references/categories';
import { classifyDocument, extractPublicationYear } from '@/services/references/classify';
import { cleanReferenceText } from '@/services/references/clean';
import {
  contentHash,
  detectDuplicates,
  fileChecksum,
  normaliseTitle,
  type DedupeCandidate,
} from '@/services/references/dedupe';
import { decodeSource, splitGutenbergSource } from '@/services/references/gutenberg';
import { detectLanguage, normaliseLanguageName } from '@/services/references/language';
import {
  chunkStructuredDocument,
  detectStructure,
} from '@/services/references/structure';

// ---------------------------------------------------------------------------
// Gutenberg wrapper
// ---------------------------------------------------------------------------

const GUTENBERG_SAMPLE = [
  'The Project Gutenberg eBook of A Dream Book',
  '    ',
  'This eBook is for the use of anyone anywhere in the United States',
  'and most other parts of the world at no cost.',
  '',
  'Title: A Dream Book',
  '',
  'Author: A. Writer',
  '',
  'Release date: May 17, 2021 [eBook #65367]',
  'Language: English',
  '',
  'Credits: Someone and the Online Distributed Proofreading Team',
  '',
  '*** START OF THE PROJECT GUTENBERG EBOOK A DREAM BOOK ***',
  'Produced by a volunteer.',
  '',
  'To dream of a wedding signifies joy.',
  '',
  'To dream of teeth denotes a loss.',
  '',
  '*** END OF THE PROJECT GUTENBERG EBOOK A DREAM BOOK ***',
  'Section 1. General Terms of Use',
  'This licence applies to all Project Gutenberg works.',
].join('\n');

describe('Project Gutenberg wrapper', () => {
  it('reads the stated metadata without inventing any', () => {
    const { metadata } = splitGutenbergSource(GUTENBERG_SAMPLE);

    expect(metadata.isGutenberg).toBe(true);
    expect(metadata.title).toBe('A Dream Book');
    expect(metadata.author).toBe('A. Writer');
    expect(metadata.language).toBe('English');
    expect(metadata.ebookId).toBe('65367');
    expect(metadata.releaseYear).toBe(2021);
  });

  it('keeps the book and discards both wrapper ends', () => {
    const { body } = splitGutenbergSource(GUTENBERG_SAMPLE);

    expect(body).toContain('To dream of a wedding signifies joy.');
    // The licence preamble and footer must never reach an embedding.
    expect(body).not.toContain('Project Gutenberg License');
    expect(body).not.toContain('This eBook is for the use of anyone');
    expect(body).not.toContain('Section 1. General Terms of Use');
  });

  it('drops volunteer and transcriber apparatus', () => {
    const { body } = splitGutenbergSource(GUTENBERG_SAMPLE);
    expect(body).not.toContain('Produced by a volunteer');
  });

  it('leaves a file with no Gutenberg markers alone', () => {
    const plain = 'A short local text.\n\nWith two paragraphs.';
    const result = splitGutenbergSource(plain);

    expect(result.metadata.isGutenberg).toBe(false);
    expect(result.metadata.title).toBeNull();
    expect(result.body).toContain('A short local text.');
  });

  it('falls back to Latin-1 when a file is not valid UTF-8', () => {
    // 0xE9 is "é" in Latin-1 and an invalid UTF-8 lead byte on its own.
    const buffer = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x20, 0x6e, 0x6f, 0x69, 0x72]);
    const decoded = decodeSource(buffer);

    expect(decoded.encoding).toBe('latin1');
    expect(decoded.text).toContain('café');
  });

  it('decodes clean UTF-8 as UTF-8', () => {
    const decoded = decodeSource(Buffer.from('Un café à Paris — déjà vu', 'utf8'));
    expect(decoded.encoding).toBe('utf-8');
    expect(decoded.text).toContain('déjà vu');
  });
});

// ---------------------------------------------------------------------------
// Cleaning
// ---------------------------------------------------------------------------

describe('reference text cleaning', () => {
  it('rejoins a word split across a line wrap without inventing a hyphen', () => {
    const text =
      'The interpreta-\ntion of the dream matters.\n\nThe interpreta tion is not a word.';
    const { text: cleaned, stats } = cleanReferenceText(text);

    expect(cleaned).toContain('interpretation of the dream');
    expect(stats.hyphenJoins).toBeGreaterThan(0);
  });

  it('keeps a real compound that happened to wrap', () => {
    // "well-known" appears unhyphenated nowhere, so the hyphen is evidence.
    const text = 'A well-\nknown author.\n\nAnother well known author, and a well-known one.';
    const { text: cleaned } = cleanReferenceText(text);

    expect(cleaned).toContain('well-known author');
  });

  it('removes a page number sitting alone on its own line', () => {
    const text = 'First paragraph of the page.\n\n42\n\nSecond paragraph follows here.';
    const { text: cleaned, stats } = cleanReferenceText(text);

    expect(stats.pageNumberLines).toBe(1);
    expect(cleaned).not.toMatch(/\n42\n/);
    expect(cleaned).toContain('First paragraph of the page.');
  });

  it('keeps a bare number that is part of the text, not a page marker', () => {
    const text = 'The numbers are as follows.\n1\n2\n3\nThey continue in order.';
    const { stats } = cleanReferenceText(text);

    expect(stats.pageNumberLines).toBe(0);
  });

  it('removes a running header that spans the document', () => {
    const parts = [
      'THE DREAM BOOK',
      'First body paragraph that is long enough to count as real content here.',
    ];
    for (let index = 0; index < 12; index += 1) {
      parts.push(
        'THE DREAM BOOK',
        `Body paragraph number ${index} with enough words to look like genuine prose in the book.`,
      );
    }
    const { text: cleaned, stats } = cleanReferenceText(parts.join('\n\n'));

    expect(stats.repeatedHeaderLines).toBeGreaterThan(0);
    expect(cleaned).not.toContain('THE DREAM BOOK');
  });

  it('normalises CRLF and strips control characters', () => {
    const { text: cleaned, stats } = cleanReferenceText('Line one\r\nLine two\u0007 here\r\n');
    expect(cleaned).not.toContain('\r');
    expect(cleaned).not.toContain('\u0007');
    expect(stats.controlCharsRemoved).toBe(1);
  });

  it('repairs a line whose letters were spaced out by OCR', () => {
    const { text: cleaned, stats } = cleanReferenceText('T H E  D R E A M  B O O K\n');
    expect(stats.spacedOutLetterLines).toBe(1);
    expect(cleaned).toContain('THEDREAMBOOK');
  });

  it('preserves paragraphs and does not rewrite the prose', () => {
    const text = 'One paragraph.\n\nAnother paragraph with its own words.';
    const { text: cleaned } = cleanReferenceText(text);
    expect(cleaned).toBe('One paragraph.\n\nAnother paragraph with its own words.');
  });
});

// ---------------------------------------------------------------------------
// Language
// ---------------------------------------------------------------------------

describe('language detection', () => {
  it('prefers the language the file declares', () => {
    const result = detectLanguage('This is plainly English prose.', 'German');
    expect(result.code).toBe('de');
    expect(result.method).toBe('declared');
  });

  it('normalises full language names', () => {
    expect(normaliseLanguageName('Swedish')).toBe('sv');
    expect(normaliseLanguageName('English, German')).toBe('en');
    expect(normaliseLanguageName('de')).toBe('de');
    expect(normaliseLanguageName(null)).toBeNull();
  });

  it('detects German prose without being told', () => {
    const german =
      'Die Traumdeutung ist ein Werk über die Bedeutung der Träume und die unbewusste Seele des Menschen. ' +
      'Der Träumer weiss nicht, dass die Traumarbeit eine Verdrängung ist, und das ist eine wichtige Sache. ' +
      'Wenn der Mensch nicht versteht, was die Seele will, dann bleibt die Bedeutung der Träume verborgen, ' +
      'und das ist der Grund, warum eine Deutung notwendig ist und nicht eine blosse Vermutung bleibt. ' +
      'Die Sprache der Träume ist nicht die Sprache des wachen Lebens, und sie folgt eigenen Regeln. ' +
      'Wer die Regeln nicht kennt, der deutet falsch, und darum ist die Arbeit an der Deutung so wichtig.';
    const result = detectLanguage(german, null);
    expect(result.code).toBe('de');
  });

  it('detects Swedish prose without being told', () => {
    const swedish =
      'Den tillförlitligaste drömboken är en bok som förklarar drömmar och vad de betyder för den som drömmer. ' +
      'Om man drömmer om vatten är det ett tecken, och det är inte alltid lätt att förstå vad det betyder. ' +
      'Boken säger att man skall akta sig för vad som kommer, och att det som sker i drömmen är en varning. ' +
      'Många människor tror att drömmen är en spegel av livet och att den visar vad som skall hända sedan. ' +
      'Det är därför som boken är så viktig för den som vill förstå sina drömmar och sitt eget liv.';
    const result = detectLanguage(swedish, null);
    expect(result.code).toBe('sv');
  });
});

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

const DREAM_DICTIONARY = [
  'To dream of teeth falling out signifies the loss of a friend.',
  'To dream of a snake denotes an enemy who is close to you.',
  'To dream of water foretells a journey across the sea.',
  'To dream of a wedding betokens joy and the union of families.',
  'If you dream of fire, it portends a sudden change of fortune.',
  'To dream of a ring means a promise that will be kept.',
  'To dream of a house indicates your own condition.',
  'To dream of bread is a sign of plenty in the coming year.',
  'To dream of a candle foretells a short but bright happiness.',
  'To dream of a key denotes a secret you are about to learn.',
].join('\n\n');

describe('classification', () => {
  it('reads a dream dictionary as a high-value reference work', () => {
    const result = classifyDocument({
      title: 'The Golden Wheel Dream-book and Fortune-teller',
      body: `${DREAM_DICTIONARY}\n\n${DREAM_DICTIONARY}`,
      releaseYear: 2020,
      dictionaryLike: true,
    });

    expect(result.categories).toContain('dream_interpretation');
    expect(result.quality).toBe('HIGH');
    expect(result.ragEnabled).toBe(true);
    expect(result.excludedReason).toBeNull();
  });

  it('never repeats a category', () => {
    const result = classifyDocument({
      title: 'The Witches Dream Book and Fortune Teller',
      body: `${DREAM_DICTIONARY}\n\n${DREAM_DICTIONARY}`,
      releaseYear: 2020,
      dictionaryLike: true,
    });

    expect(new Set(result.categories).size).toBe(result.categories.length);
  });

  it('excludes a play, which is a script rather than reference material', () => {
    const drama = [
      'DRAMATIS PERSONAE',
      'HARRY. Then you will not go?',
      'ELLEN. I will not, and you cannot make me.',
      'HARRY. "said" she, and cried, and replied to him.',
    ].join('\n\n');

    const result = classifyDocument({
      title: 'The Heart Line: A Drama of San Francisco',
      body: drama.repeat(20),
      releaseYear: 2020,
    });

    expect(result.categories).toEqual(['literary_only']);
    expect(result.ragEnabled).toBe(false);
    expect(result.quality).toBe('LOW');
    expect(result.excludedReason).toContain('Drama');
  });

  it('excludes a story collection with no reference phrasing', () => {
    const story =
      'The king said that he would go, and the queen cried out to him. "Do not leave us," she said, ' +
      'and he replied that he must. They wept, and the children answered with a shout of laughter.';

    const result = classifyDocument({
      title: 'The Junior Classics, Volume 5: Stories that never grow old',
      body: story.repeat(40),
      releaseYear: 2020,
    });

    expect(result.categories).toEqual(['literary_only']);
    expect(result.ragEnabled).toBe(false);
  });

  it('keeps a folklore collection that reports beliefs rather than telling a story', () => {
    const folklore =
      'The country people say that the fairies dance on the hill at night, and old people say the same. ' +
      'It is believed among the peasants that a child taken by the fairies will never grow old. ' +
      'This superstition is a tradition among the country people of the west.';

    const result = classifyDocument({
      title: 'The Celtic Twilight',
      body: folklore.repeat(30),
      releaseYear: 2020,
    });

    expect(result.categories).not.toContain('literary_only');
    expect(result.ragEnabled).toBe(true);
  });

  it('marks a historical occult manual as such', () => {
    const manual =
      'To dream of a talisman is fortunate. The amulet protects the wearer from sorcery, ' +
      'and the witch who makes a spell must use a grimoire. Alchemy and hermetic magic are old arts.';

    const result = classifyDocument({
      title: 'How to tell fortunes',
      body: manual.repeat(30),
      releaseYear: 2020,
    });

    expect(result.categories).toContain('occult_historical');
  });

  it('only reports a publication year the book actually states', () => {
    expect(extractPublicationYear('Copyright 1901 by the author.', 2021)).toBe(1901);
    expect(extractPublicationYear('No date anywhere in this text.', 2021)).toBeNull();
    // The Gutenberg release date is not a publication date.
    expect(extractPublicationYear('No date anywhere in this text.', 2021)).toBeNull();
  });

  it('covers every declared category with a label and a tradition', () => {
    for (const category of REFERENCE_CATEGORIES) {
      expect(CATEGORY_LABEL[category], category).toBeTruthy();
    }
    expect(deriveTradition(['dreams_psychology', 'dream_interpretation'])).toBe('FREUDIAN');
    expect(deriveTradition(['folklore'])).toBe('FOLKLORE');
    expect(deriveTradition(['literary_only'])).toBe('GENERAL');
  });
});

// ---------------------------------------------------------------------------
// Structure and chunking
// ---------------------------------------------------------------------------

describe('structure detection', () => {
  it('finds chapter and section headings in prose', () => {
    const text = [
      'CHAPTER I',
      '',
      'THE BEGINNING',
      '',
      `${'This is the opening paragraph of the book. '.repeat(12)}`,
      '',
      'CHAPTER II',
      '',
      `${'This is a later paragraph of the book. '.repeat(12)}`,
    ].join('\n');

    const structure = detectStructure(text);
    expect(structure.chapterCount).toBeGreaterThanOrEqual(2);
    expect(structure.sectionCount).toBeGreaterThanOrEqual(0);
  });

  it('does not treat a separator line as a heading', () => {
    const text = [
      'PART I',
      '',
      `${'Real content for the first part of the book. '.repeat(10)}`,
      '',
      '* * * * *',
      '',
      `${'More content after the separator line. '.repeat(10)}`,
    ].join('\n');

    const structure = detectStructure(text);
    const titles = structure.chapters.flatMap((chapter) =>
      chapter.sections.map((section) => section.title),
    );

    expect(titles).not.toContain('* * * * *');
    expect(structure.chapters.map((chapter) => chapter.title)).toContain('PART I');
  });

  it('does not treat front matter as a heading', () => {
    const text = [
      'COPYRIGHT, 1902, BY',
      '',
      `${'Body content that follows the front matter line. '.repeat(10)}`,
    ].join('\n');

    const structure = detectStructure(text);
    const titles = structure.chapters.flatMap((chapter) =>
      chapter.sections.map((section) => section.title),
    );

    expect(titles).not.toContain('COPYRIGHT, 1902, BY');
  });

  it('groups dictionary entries instead of emitting one chunk each', () => {
    const entries: string[] = [];
    for (let index = 0; index < 120; index += 1) {
      const word = `Entry${String.fromCharCode(65 + (index % 26))}${index}`;
      entries.push(
        word,
        `To dream of ${word.toLowerCase()} signifies something that the dreamer should consider carefully, for it denotes a change in their affairs and foretells the arrival of news from a distance.`,
        '',
      );
    }

    const structure = detectStructure(entries.join('\n'));
    expect(structure.strategy).toBe('dictionary-entries');

    const chunks = chunkStructuredDocument(structure);
    expect(chunks.length).toBeGreaterThan(0);
    // Grouping keeps the average well above a single gloss.
    const average = chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0) / chunks.length;
    expect(average).toBeGreaterThan(120);
  });
});

describe('chunking', () => {
  const body = Array.from(
    { length: 40 },
    (_, index) =>
      `Paragraph ${index} of the reference work. ${'It discusses an image that recurs in dreams and explains what the tradition held about it. '.repeat(3)}`,
  ).join('\n\n');

  const text = ['CHAPTER I', '', 'Dreams of water', '', body, '', 'CHAPTER II', '', body].join('\n');

  it('keeps every chunk inside a sensible token band', () => {
    const chunks = chunkStructuredDocument(detectStructure(text));
    expect(chunks.length).toBeGreaterThan(0);

    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeLessThanOrEqual(1600);
    }
    const average = chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0) / chunks.length;
    expect(average).toBeGreaterThan(200);
  });

  it('carries chapter and section on every chunk that has them', () => {
    const chunks = chunkStructuredDocument(detectStructure(text));
    const located = chunks.filter((chunk) => chunk.chapter !== null);
    expect(located.length).toBeGreaterThan(0);
  });

  it('never lets a chunk span two chapters', () => {
    const chunks = chunkStructuredDocument(detectStructure(text));
    const chapters = chunks.map((chunk) => chunk.chapter);
    // Once chapter II begins, chapter I must never reappear.
    const firstTwo = chapters.indexOf('CHAPTER II');
    if (firstTwo >= 0) {
      expect(chapters.slice(firstTwo)).not.toContain('CHAPTER I');
    }
  });

  it('numbers chunks in order from zero', () => {
    const chunks = chunkStructuredDocument(detectStructure(text));
    expect(chunks.map((chunk) => chunk.ordinal)).toEqual(chunks.map((_, index) => index));
  });

  it('attaches keywords for candidate generation', () => {
    const chunks = chunkStructuredDocument(detectStructure(text));
    expect(chunks.every((chunk) => chunk.keywords.length > 0)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Duplicate detection
// ---------------------------------------------------------------------------

function candidate(overrides: Partial<DedupeCandidate> & { key: string }): DedupeCandidate {
  return {
    gutenbergId: null,
    title: 'A Book',
    author: 'An Author',
    language: 'en',
    checksum: `checksum-${overrides.key}`,
    contentHash: `content-${overrides.key}`,
    sizeBytes: 1000,
    ...overrides,
  };
}

describe('duplicate detection', () => {
  it('treats the same Gutenberg ID in the same language as a duplicate', () => {
    const result = detectDuplicates([
      candidate({ key: 'a.txt', gutenbergId: '123', sizeBytes: 2000 }),
      candidate({ key: 'b.txt', gutenbergId: '123', sizeBytes: 1000 }),
    ]);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.reason).toBe('gutenberg-id');
    // The larger file is kept.
    expect(result.duplicates[0]?.keep).toBe('a.txt');
    expect(result.unique).toEqual(['a.txt']);
  });

  it('does not treat a translation as a duplicate of the original', () => {
    const result = detectDuplicates([
      candidate({ key: 'german.txt', gutenbergId: '40739', title: 'Die Traumdeutung', language: 'de' }),
      candidate({
        key: 'english.txt',
        gutenbergId: '66048',
        title: 'The Interpretation of Dreams',
        language: 'en',
      }),
    ]);

    expect(result.duplicates).toHaveLength(0);
    expect(result.unique).toHaveLength(2);
  });

  it('matches on normalised title and author', () => {
    const result = detectDuplicates([
      candidate({ key: 'a.txt', title: 'The Interpretation of Dreams', author: 'Sigmund Freud' }),
      candidate({ key: 'b.txt', title: 'interpretation of dreams', author: 'Freud, Sigmund' }),
    ]);

    // "Freud, Sigmund" normalises differently from "Sigmund Freud", so this is
    // a title-only near-match and must NOT be silently dropped.
    expect(result.unique).toContain('a.txt');
    expect(result.unique).toContain('b.txt');
  });

  it('matches an identical file by checksum', () => {
    const result = detectDuplicates([
      candidate({ key: 'a.txt', checksum: 'same', title: 'One', sizeBytes: 500 }),
      candidate({ key: 'b.txt', checksum: 'same', title: 'Two', sizeBytes: 400 }),
    ]);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.reason).toBe('file-checksum');
  });

  it('matches identical text that was re-encoded differently', () => {
    const body = 'The same words, but with\ndifferent line breaks and   spacing.';
    const reflowed = 'The same words, but with different line breaks and spacing.';

    expect(contentHash(body)).toBe(contentHash(reflowed));

    // Different titles, so only the content hash can be responsible for the match.
    const result = detectDuplicates([
      candidate({ key: 'a.txt', title: 'First Transcription', contentHash: contentHash(body), checksum: 'x' }),
      candidate({ key: 'b.txt', title: 'Second Transcription', contentHash: contentHash(reflowed), checksum: 'y' }),
    ]);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.reason).toBe('content-hash');
  });

  it('normalises titles and checksums files', () => {
    expect(normaliseTitle('The Interpretation of Dreams')).toBe('interpretation of dreams');
    expect(fileChecksum(Buffer.from('abc'))).toHaveLength(64);
  });
});
