/**
 * Safety screening for dream text.
 *
 * Dreams are often distressing without indicating real risk. This screen is
 * deliberately narrow: it looks for explicit language about self-harm or
 * immediate danger, and when it fires RUYA adds a supportive, non-clinical
 * note rather than treating the content purely as symbolism.
 *
 * It is not a clinical instrument and is never presented as an assessment.
 */

const HIGH_CONCERN_PATTERNS: RegExp[] = [
  /\bkill(ing)?\s+my ?self\b/iu,
  /\bend(ing)?\s+my\s+life\b/iu,
  /\bsuicid/iu,
  /\bwant\s+to\s+die\b/iu,
  /\bwish\s+i\s+(was|were)\s+dead\b/iu,
  /\bself[- ]harm/iu,
  /\bhurt(ing)?\s+my ?self\b/iu,
  /\bcut(ting)?\s+my ?self\b/iu,
  /\bno\s+reason\s+to\s+(live|go on)\b/iu,
  /\bbetter\s+off\s+dead\b/iu,
  /\bme\s+tuer\b/iu,
  /\bsuicide\b/iu,
  /\bme\s+faire\s+du\s+mal\b/iu,
  // Arabic: `\b` is ASCII-based and never matches here, so these patterns are
  // deliberately boundary-free. The phrases are specific enough that false
  // positives are not a practical concern.
  /أقتل\s+نفسي/u,
  /أنهي\s+حياتي/u,
  /الانتحار/u,
  /أؤذي\s+نفسي/u,
  /أتمنى\s+الموت/u,
  /انتحار/u,
];

const MEDIUM_CONCERN_PATTERNS: RegExp[] = [
  /\b(he|she|they)\s+(is|are)\s+going\s+to\s+(kill|hurt)\s+me\b/iu,
  /\bi\s+am\s+in\s+danger\b/iu,
  /\bsomeone\s+is\s+going\s+to\s+hurt\s+me\b/iu,
  /لا\s+أريد\s+العيش/u,
];

export type SafetyLevel = 'none' | 'elevated' | 'high';

export interface SafetyAssessment {
  level: SafetyLevel;
  /** Short, caring message to surface alongside the interpretation. */
  message: string | null;
  /** True when the app should show the support banner prominently. */
  shouldSurfaceSupport: boolean;
}

const NO_CONCERN: SafetyAssessment = {
  level: 'none',
  message: null,
  shouldSurfaceSupport: false,
};

export function assessDreamSafety(text: string): SafetyAssessment {
  const normalized = text.toLowerCase();

  if (HIGH_CONCERN_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return {
      level: 'high',
      message:
        'You mentioned something in this dream that sounds bigger than symbolism. Dreams like this often arrive when things are genuinely hard. If you are having thoughts of harming yourself, please talk to someone you trust or contact a local crisis line — you do not have to work through this alone. RUYA can still show you the interpretation below, but it is not a substitute for real support.',
      shouldSurfaceSupport: true,
    };
  }

  if (MEDIUM_CONCERN_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return {
      level: 'elevated',
      message:
        'This dream includes a sense of being unsafe. If any part of it reflects something happening in your waking life, it may be worth telling someone you trust.',
      shouldSurfaceSupport: true,
    };
  }

  return NO_CONCERN;
}

/** Resources shown in the support banner. Kept generic and non-prescriptive. */
export const SUPPORT_RESOURCES = [
  'Speak with someone you trust.',
  'Contact your local emergency number if you are in immediate danger.',
  'Reach a crisis helpline in your country — most are free and confidential.',
  'If you are already working with a professional, consider mentioning this dream to them.',
];
