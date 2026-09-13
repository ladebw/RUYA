'use client';

import { ArrowRight, Lock, RotateCcw } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useT } from '@/features/i18n/i18n-provider';
import { ReadingCeremony } from '@/features/reading/reading-ceremony';
import { readAction } from '@/features/reading/actions';
import { EMPTY_READING_STATE } from '@/features/reading/reading-form-state';
import {
  clearDraft,
  readDraft,
  useDraftAutosave,
  useOnlineStatus,
  type DreamDraft,
} from '@/features/dreams/draft-storage';
import { cn, countWords } from '@/lib/utils';

/**
 * The whole product, in one field.
 *
 * One large input, one action. No category, no style, no title, no optional
 * prompt chips, no dictation — RUYA works out what kind of reading this is on
 * its own, and a microphone button competing with the writing for attention was
 * noise rather than capability. Drafts still autosave locally, because that is
 * invisible and stops a lost connection costing someone their writing.
 *
 * The field holds the writing and nothing else. The action sits below it as a
 * full-width button on the same measure, so the composer reads as one clean
 * card rather than a card with a toolbar in it, and the button gets a real
 * touch target instead of a 36px chip in the corner.
 *
 * Layout stays in normal document flow rather than fixed, so a mobile keyboard
 * resizes the viewport without displacing the field.
 */
export function ReadingComposer({
  placeholder,
  eyebrow,
}: {
  /** Topic-flavoured placeholder when arriving from a Home example. */
  placeholder?: string;
  /** Optional eyebrow naming the example that was tapped. */
  eyebrow?: string | null;
}) {
  const t = useT();
  const online = useOnlineStatus();

  const [state, formAction, pending] = useActionState(readAction, EMPTY_READING_STATE);

  const [text, setText] = useState('');
  const [restored, setRestored] = useState<DreamDraft | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const draft = readDraft();
    if (draft) setRestored(draft);
  }, []);

  const { savedAt } = useDraftAutosave({ title: '', content: text, style: 'BALANCED' }, !pending);

  // The reading is committed; drop the local draft.
  useEffect(() => {
    if (pending) clearDraft();
  }, [pending]);

  useEffect(() => {
    if (state.error || state.fieldErrors) setRestored(null);
  }, [state]);

  // Full-screen ceremony takes over while RUYA reads. Because `pending` swaps
  // the whole composer out, the button never renders a spinner state and a
  // second submission is impossible.
  if (pending) {
    return <ReadingCeremony />;
  }

  const wordCount = countWords(text);
  const canSubmit = text.trim().length >= 3;

  return (
    <form action={formAction} className="w-full">
      <label htmlFor="reading-input" className="sr-only">
        {t('reading.prompt')}
      </label>

      {eyebrow ? <p className="ruya-eyebrow">{eyebrow}</p> : null}
      <h1 className="ruya-serif text-title text-foreground">{t('reading.prompt')}</h1>
      <p className="mt-2 text-body text-muted">{t('reading.promptHint')}</p>

      {!online ? (
        <p className="mt-5 rounded-ruya border border-warning/35 bg-warning-soft p-3 text-small text-warning">
          {t('common.offline')} · {t('common.offlineDetail')}
        </p>
      ) : null}

      {restored && text.trim().length === 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-ruya border border-accent/30 bg-accent-soft/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-small text-foreground">
            <RotateCcw className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
            {t('reading.draftRestored')}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setText(restored.content);
                setRestored(null);
                textareaRef.current?.focus();
              }}
            >
              {t('reading.continueWriting')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                clearDraft();
                setRestored(null);
              }}
            >
              {t('reading.discardDraft')}
            </Button>
          </div>
        </div>
      ) : null}

      {/*
        The composer: the writing, and only the writing.

        The minimum height sits on the card rather than the textarea so the
        rendered height is exactly the intended one — a `min-height` on a
        border-box textarea is consumed by its own padding, which left the card
        shorter than intended. Flex stretches the field to fill the card.
      */}
      <div
        className={cn(
          'mt-5 flex min-h-[18.75rem] rounded-ruya-xl border border-border bg-surface shadow-ruya-sm',
          'sm:min-h-[20.5rem]',
          'transition-[border-color,box-shadow] duration-200 ease-ruya-soft',
          'focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/12',
          state.fieldErrors?.text && 'border-danger',
        )}
      >
        <textarea
          id="reading-input"
          ref={textareaRef}
          name="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={7}
          required
          minLength={3}
          maxLength={20_000}
          placeholder={placeholder ?? t('reading.placeholder')}
          aria-invalid={state.fieldErrors?.text ? true : undefined}
          className={cn(
            'w-full resize-none bg-transparent p-4 text-body leading-relaxed text-foreground sm:p-5',
            'placeholder:text-subtle focus:outline-none',
          )}
        />
      </div>

      {/*
        The action, on the composer's own measure. `xl` is the design system's
        56px control with an 18px radius, so the button keeps a token radius
        instead of an arbitrary one that a size default would override.
      */}
      <Button
        type="submit"
        size="xl"
        block
        disabled={!canSubmit}
        aria-busy={pending || undefined}
        className={cn(
          'mt-5 bg-accent text-accent-foreground shadow-ruya-xs',
          // Brightening the gold only deepens the contrast with its dark label,
          // so the hover state is safe in both themes without a second colour.
          'hover:bg-accent hover:brightness-105 hover:shadow-ruya-sm',
          'disabled:bg-accent-soft disabled:text-muted disabled:opacity-100 disabled:shadow-none',
        )}
      >
        {t('reading.action')}
        <ArrowRight aria-hidden="true" />
      </Button>

      {state.fieldErrors?.text ? (
        <p role="alert" className="mt-2 text-small text-danger-strong">
          {t(state.fieldErrors.text)}
        </p>
      ) : null}

      {state.error ? (
        <p role="alert" className="mt-2 text-small text-danger-strong">
          {t(state.error)}
        </p>
      ) : null}

      <p className="mt-5 flex items-center justify-center gap-1.5 text-[0.6875rem] leading-relaxed text-subtle">
        <Lock className="size-3 shrink-0 text-accent" aria-hidden="true" />
        {t('reading.privacyNote')}
      </p>

      {/* Autosave feedback, kept but moved out of the field. */}
      {wordCount > 0 || savedAt ? (
        <p className="mt-1.5 text-center text-[0.6875rem] text-subtle">
          {wordCount > 0 ? t('reading.wordCount', { count: wordCount }) : null}
          {wordCount > 0 && savedAt ? ' · ' : null}
          {savedAt ? t('reading.savedLocally') : null}
        </p>
      ) : null}
    </form>
  );
}
