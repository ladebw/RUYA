import type { SymbolCategory } from '@prisma/client';

import {
  buildTermPattern,
  getTaxonomyIndex,
  sortedTermsByLength,
  type TaxonomyIndex,
} from '@/services/symbols/taxonomy';

export interface ExtractedSymbol {
  slug: string;
  rawTerm: string;
  canonicalName: string;
  category: SymbolCategory;
  occurrences: number;
  /** 0..1 — how central the symbol looks inside this dream. */
  salience: number;
  /** The sentence in which the symbol appeared, trimmed for display. */
  context: string | null;
  isNovel: boolean;
}

export interface ExtractedEmotion {
  label: string;
  intensity: number;
  valence: number;
}

export interface ExtractionResult {
  symbols: ExtractedSymbol[];
  emotions: ExtractedEmotion[];
  people: string[];
  places: string[];
  themes: string[];
  wordCount: number;
  normalizedText: string;
}

/**
 * Emotion lexicon. Valence runs -1 (unpleasant) to 1 (pleasant); intensity is
 * used to rank emotions inside a dream.
 */
const EMOTION_LEXICON: Array<{
  label: string;
  valence: number;
  intensity: number;
  terms: string[];
}> = [
  { label: 'anxiety', valence: -0.7, intensity: 0.8, terms: ['anxious', 'anxiety', 'worried', 'worry', 'nervous', 'uneasy', 'apprehensive', 'angoisse', 'anxieux', 'inquiet', 'قلق', 'خوف'] },
  { label: 'fear', valence: -0.9, intensity: 0.9, terms: ['afraid', 'fear', 'scared', 'terrified', 'frightened', 'panic', 'panicked', 'peur', 'effrayé', 'terrifié', 'خوف', 'رعب', 'خائف'] },
  { label: 'relief', valence: 0.8, intensity: 0.6, terms: ['relieved', 'relief', 'calm', 'soothed', 'settled', 'soulagement', 'soulagé', 'calme', 'ارتياح', 'هدوء'] },
  { label: 'joy', valence: 0.9, intensity: 0.7, terms: ['happy', 'joy', 'joyful', 'delighted', 'elated', 'glad', 'heureux', 'joie', 'فرح', 'سعادة'] },
  { label: 'curiosity', valence: 0.3, intensity: 0.5, terms: ['curious', 'curiosity', 'intrigued', 'wondered', 'wonder', 'curieux', 'curiosité', 'فضول'] },
  { label: 'confusion', valence: -0.4, intensity: 0.6, terms: ['confused', 'confusion', 'lost', 'disoriented', 'bewildered', 'perdu', 'confus', 'ارتباك', 'حيرة'] },
  { label: 'sadness', valence: -0.8, intensity: 0.7, terms: ['sad', 'sadness', 'unhappy', 'sorrow', 'grief', 'crying', 'cried', 'tears', 'triste', 'tristesse', 'pleurs', 'حزن', 'حزين', 'بكاء'] },
  { label: 'anger', valence: -0.8, intensity: 0.8, terms: ['angry', 'anger', 'furious', 'rage', 'irritated', 'enraged', 'colère', 'furieux', 'غضب', 'غاضب'] },
  { label: 'shame', valence: -0.7, intensity: 0.7, terms: ['ashamed', 'shame', 'embarrassed', 'humiliated', 'guilty', 'guilt', 'honte', 'honteux', 'خجل', 'عار'] },
  { label: 'longing', valence: -0.2, intensity: 0.6, terms: ['longing', 'yearning', 'missed', 'missing', 'nostalgic', 'homesick', 'manque', 'nostalgie', 'شوق', 'حنين'] },
  { label: 'love', valence: 0.9, intensity: 0.8, terms: ['love', 'loved', 'loving', 'affection', 'tender', 'warmth', 'amour', 'tendresse', 'حب', 'مودة'] },
  { label: 'peace', valence: 0.8, intensity: 0.5, terms: ['peaceful', 'peace', 'serene', 'still', 'quiet', 'paisible', 'sérénité', 'سلام', 'سكينة', 'طمأنينة'] },
  { label: 'surprise', valence: 0.1, intensity: 0.6, terms: ['surprised', 'surprise', 'astonished', 'shocked', 'startled', 'surpris', 'étonné', 'مفاجأة', 'مندهش'] },
  { label: 'frustration', valence: -0.6, intensity: 0.7, terms: ['frustrated', 'frustration', 'stuck', 'blocked', 'helpless', 'frustré', 'bloqué', 'إحباط', 'عجز'] },
  { label: 'awe', valence: 0.4, intensity: 0.7, terms: ['awe', 'awestruck', 'vast', 'overwhelming', 'majestic', 'émerveillé', 'immense', 'رهبة', 'مهابة'] },
  { label: 'determination', valence: 0.5, intensity: 0.6, terms: ['determined', 'resolute', 'decided', 'resolved', 'déterminé', 'résolu', 'عزم', 'إصرار'] },
];

/** Relationship and role nouns, in all supported languages. */
const PEOPLE_LEXICON = [
  'mother', 'mom', 'mum', 'father', 'dad', 'sister', 'brother', 'son', 'daughter', 'grandmother',
  'grandfather', 'grandmother', 'aunt', 'uncle', 'cousin', 'wife', 'husband', 'partner', 'friend',
  'boyfriend', 'girlfriend', 'colleague', 'boss', 'teacher', 'student', 'doctor', 'nurse', 'child',
  'baby', 'stranger', 'neighbour', 'neighbor', 'police', 'priest', 'imam', 'crowd', 'family',
  'mère', 'père', 'sœur', 'frère', 'fils', 'fille', 'grand-mère', 'grand-père', 'tante', 'oncle',
  'cousin', 'épouse', 'mari', 'ami', 'amie', 'collègue', 'patron', 'professeur', 'élève', 'médecin',
  'enfant', 'bébé', 'inconnu', 'voisin', 'famille',
  'أم', 'أب', 'أخت', 'أخ', 'ابن', 'ابنة', 'جدة', 'جد', 'عمة', 'خال', 'زوجة', 'زوج', 'صديق', 'صديقة',
  'زميل', 'مدير', 'معلم', 'طالب', 'طبيب', 'طفل', 'غريب', 'جيران', 'عائلة',
];

const PLACE_LEXICON = [
  'house', 'home', 'room', 'kitchen', 'bedroom', 'bathroom', 'garden', 'street', 'city', 'village',
  'school', 'university', 'office', 'hospital', 'station', 'airport', 'beach', 'forest', 'mountain',
  'desert', 'sea', 'ocean', 'river', 'lake', 'bridge', 'tunnel', 'market', 'shop', 'church',
  'mosque', 'temple', 'cemetery', 'graveyard', 'prison', 'hotel', 'restaurant', 'train', 'bus',
  'car', 'plane', 'basement', 'cellar', 'attic', 'corridor', 'hallway', 'staircase', 'rooftop',
  'maison', 'chambre', 'cuisine', 'jardin', 'rue', 'ville', 'village', 'école', 'bureau', 'gare',
  'plage', 'forêt', 'montagne', 'désert', 'mer', 'rivière', 'lac', 'pont', 'marché', 'église',
  'mosquée', 'cimetière', 'prison', 'hôtel', 'restaurant', 'sous-sol', 'grenier', 'couloir',
  'بيت', 'منزل', 'غرفة', 'مطبخ', 'حديقة', 'شارع', 'مدينة', 'قرية', 'مدرسة', 'جامعة', 'مكتب',
  'مستشفى', 'محطة', 'مطار', 'شاطئ', 'غابة', 'جبل', 'صحراء', 'بحر', 'نهر', 'بحيرة', 'جسر', 'نفق',
  'سوق', 'متجر', 'مسجد', 'مقبرة', 'سجن', 'فندق', 'مطعم', 'قبو', 'سطح', 'ممر',
];

/** Abstract theme lexicon — used to describe what the dream is *about*. */
const THEME_LEXICON: Array<{ label: string; terms: string[] }> = [
  { label: 'transition', terms: ['change', 'changing', 'transition', 'moving', 'move', 'leaving', 'starting', 'new', 'changement', 'transition', 'déménagement', 'تغيير', 'انتقال'] },
  { label: 'pursuit', terms: ['chased', 'chasing', 'escape', 'escaping', 'running', 'hiding', 'poursuite', 'fuite', 'مطاردة', 'هرب'] },
  { label: 'loss', terms: ['lost', 'missing', 'gone', 'death', 'died', 'funeral', 'abandoned', 'perte', 'disparu', 'mort', 'فقد', 'وفاة'] },
  { label: 'conflict', terms: ['fight', 'argue', 'argument', 'war', 'battle', 'conflict', 'quarrel', 'dispute', 'conflit', 'dispute', 'صراع', 'خلاف', 'قتال'] },
  { label: 'evaluation', terms: ['exam', 'test', 'judged', 'assessment', 'interview', 'graded', 'examen', 'évaluation', 'امتحان', 'تقييم'] },
  { label: 'intimacy', terms: ['kiss', 'embrace', 'held', 'holding', 'close', 'tender', 'baiser', 'étreinte', 'عناق', 'قبلة'] },
  { label: 'freedom', terms: ['free', 'freedom', 'escape', 'open', 'flying', 'release', 'libre', 'liberté', 'حرية', 'تحرر'] },
  { label: 'confinement', terms: ['trapped', 'stuck', 'locked', 'cage', 'prison', 'enclosed', 'coincé', 'enfermé', 'محبوس', 'سجن'] },
  { label: 'identity', terms: ['mirror', 'reflection', 'myself', 'who am i', 'face', 'mask', 'miroir', 'identité', 'هوية', 'مرآة'] },
  { label: 'searching', terms: ['searching', 'looking for', 'finding', 'search', 'hunting', 'chercher', 'recherche', 'بحث', 'يبحث'] },
  { label: 'protection', terms: ['safe', 'protect', 'shelter', 'guard', 'shield', 'protéger', 'abri', 'حماية', 'أمان'] },
  { label: 'reunion', terms: ['reunion', 'returned', 'came back', 'meeting again', 'retrouvailles', 'retour', 'لقاء', 'عود'] },
  { label: 'journey', terms: ['journey', 'travel', 'traveling', 'travelling', 'trip', 'road', 'voyage', 'chemin', 'رحلة', 'سفر', 'طريق'] },
  { label: 'creation', terms: ['building', 'making', 'creating', 'writing', 'painting', 'constructing', 'créer', 'construire', 'بناء', 'إبداع'] },
];

const SENTENCE_SPLIT = /(?<=[.!?؟。\n])\s+|\n+/u;

function sentences(text: string): string[] {
  return text
    .split(SENTENCE_SPLIT)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function findContext(sentenceList: readonly string[], patterns: readonly RegExp[]): string | null {
  for (const sentence of sentenceList) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      if (pattern.test(sentence)) {
        return sentence.length > 220 ? `${sentence.slice(0, 217)}…` : sentence;
      }
    }
  }
  return null;
}

function countMatches(text: string, term: string): number {
  const pattern = buildTermPattern(term);
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    count += 1;
    // Guard against zero-length matches looping forever.
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return count;
}

export interface ExtractOptions {
  /** Extra symbols added by an administrator, merged into the matcher. */
  index?: TaxonomyIndex;
  maxSymbols?: number;
}

/**
 * Deterministic entity extraction.
 *
 * Produces the same structured shape an LLM would, without a network call —
 * which is what makes the interpretation pipeline testable and offline-capable.
 * When a model *is* configured, its output is merged with this result and the
 * extraction acts as a safety net rather than the source of truth.
 */
export function extractDreamEntities(text: string, options: ExtractOptions = {}): ExtractionResult {
  const index = options.index ?? getTaxonomyIndex();
  const normalizedText = normalizeWhitespace(text);
  const lower = normalizedText.toLowerCase();
  const sentenceList = sentences(normalizedText);
  const words = normalizedText.length === 0 ? [] : normalizedText.split(/\s+/u);

  // --- Symbols -------------------------------------------------------------
  const candidates: Array<{ slug: string; term: string; count: number }> = [];

  for (const term of sortedTermsByLength(index)) {
    const slug = index.termToSlug.get(term);
    if (!slug) continue;
    const count = countMatches(lower, term);
    if (count > 0) candidates.push({ slug, term, count });
  }

  const bySlug = new Map<string, { count: number; terms: Set<string> }>();
  for (const candidate of candidates) {
    const existing = bySlug.get(candidate.slug) ?? { count: 0, terms: new Set<string>() };
    existing.count += candidate.count;
    existing.terms.add(candidate.term);
    bySlug.set(candidate.slug, existing);
  }

  const totalMentions = Array.from(bySlug.values()).reduce((sum, item) => sum + item.count, 0);

  const symbols: ExtractedSymbol[] = Array.from(bySlug.entries())
    .map(([slug, value]) => {
      const entry = index.bySlug.get(slug);
      if (!entry) return null;

      // Salience blends raw frequency with how much of the dream is about it,
      // then nudges several distinct symbols down so one dream is not dominated.
      const share = totalMentions > 0 ? value.count / totalMentions : 0;
      const salience = Math.min(
        1,
        Math.max(0.15, 0.45 * Math.min(1, value.count / 3) + 0.55 * share),
      );

      const patterns = Array.from(value.terms).map((term) => buildTermPattern(term));

      const extracted: ExtractedSymbol = {
        slug,
        rawTerm: Array.from(value.terms)[0] ?? entry.canonicalName,
        canonicalName: entry.canonicalName,
        category: entry.category,
        occurrences: value.count,
        salience: Math.round(salience * 1000) / 1000,
        context: findContext(sentenceList, patterns),
        isNovel: false,
      };
      return extracted;
    })
    .filter((value): value is ExtractedSymbol => value !== null)
    .sort((a, b) => b.salience - a.salience)
    .slice(0, options.maxSymbols ?? 12);

  // --- Emotions ------------------------------------------------------------
  const emotions: ExtractedEmotion[] = [];
  for (const entry of EMOTION_LEXICON) {
    let hits = 0;
    for (const term of entry.terms) {
      hits += countMatches(lower, term);
    }
    if (hits === 0) continue;
    emotions.push({
      label: entry.label,
      intensity: Math.min(1, Math.round((entry.intensity * (1 + Math.min(hits - 1, 2) * 0.15)) * 100) / 100),
      valence: entry.valence,
    });
  }
  emotions.sort((a, b) => b.intensity - a.intensity);

  // --- People --------------------------------------------------------------
  const people = collectLexiconMatches(lower, PEOPLE_LEXICON, 8);

  // --- Places --------------------------------------------------------------
  const places = collectLexiconMatches(lower, PLACE_LEXICON, 10);

  // --- Themes --------------------------------------------------------------
  const themes: string[] = [];
  for (const theme of THEME_LEXICON) {
    if (theme.terms.some((term) => countMatches(lower, term) > 0)) themes.push(theme.label);
  }

  // Symbol categories imply themes too — e.g. several water symbols ⇒ emotion.
  const categoryCounts = new Map<SymbolCategory, number>();
  for (const symbol of symbols) {
    categoryCounts.set(symbol.category, (categoryCounts.get(symbol.category) ?? 0) + 1);
  }
  if ((categoryCounts.get('WATER') ?? 0) >= 2) themes.push('emotional life');
  if ((categoryCounts.get('FEAR') ?? 0) >= 2) themes.push('threat and safety');
  if ((categoryCounts.get('PEOPLE') ?? 0) >= 2) themes.push('relationships');
  if ((categoryCounts.get('TRAVEL') ?? 0) + (categoryCounts.get('TRANSPORTATION') ?? 0) >= 2) {
    themes.push('movement');
  }

  return {
    symbols,
    emotions: emotions.slice(0, 6),
    people,
    places,
    themes: Array.from(new Set(themes)).slice(0, 8),
    wordCount: words.length,
    normalizedText,
  };
}

function collectLexiconMatches(text: string, lexicon: readonly string[], limit: number): string[] {
  const found: string[] = [];
  for (const term of lexicon) {
    if (found.includes(term)) continue;
    if (countMatches(text, term) > 0) found.push(term);
    if (found.length >= limit) break;
  }
  return found;
}

/** Title used when the dreamer did not provide one. */
export function suggestDreamTitle(result: ExtractionResult, fallback = 'Untitled dream'): string {
  const top = result.symbols.slice(0, 2).map((symbol) => symbol.canonicalName);
  if (top.length === 0) return fallback;
  return top.join(' and ');
}
