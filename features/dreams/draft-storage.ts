'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { InterpretationStyleValue } from '@/lib/validation/schemas';

export const DRAFT_STORAGE_KEY = 'ruya.dream-draft.v1';

export interface DreamDraft {
  title: string;
  content: string;
  style: InterpretationStyleValue;
  savedAt: string;
}

/**
 * Local draft persistence.
 *
 * Drafts live on the device so an interrupted session — or a lost connection —
 * never costs the dreamer what they wrote. Nothing is sent to the server until
 * they explicitly submit, which also keeps offline drafting honest.
 */
export function readDraft(): DreamDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DreamDraft>;
    if (typeof parsed.content !== 'string' || parsed.content.trim().length === 0) return null;
    return {
      title: typeof parsed.title === 'string' ? parsed.title : '',
      content: parsed.content,
      style: (parsed.style as InterpretationStyleValue) ?? 'BALANCED',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeDraft(draft: Omit<DreamDraft, 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    /* storage unavailable — drafting still works in memory */
  }
}

export function clearDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

const AUTOSAVE_DELAY_MS = 900;

/** Debounced autosave for the composer. */
export function useDraftAutosave(draft: Omit<DreamDraft, 'savedAt'>, enabled: boolean) {
  const timer = useRef<number | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    if (draft.content.trim().length === 0) return undefined;

    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      writeDraft(draft);
      setSavedAt(new Date());
    }, AUTOSAVE_DELAY_MS);

    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [draft, enabled]);

  const flush = useCallback(() => {
    if (draft.content.trim().length === 0) return;
    writeDraft(draft);
    setSavedAt(new Date());
  }, [draft]);

  return { savedAt, flush };
}

/** Connected-state helper used to show the offline banner. */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return online;
}
