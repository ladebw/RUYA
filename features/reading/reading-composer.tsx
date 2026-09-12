'use client';

import { ArrowUp, Mic, MicOff, RotateCcw, X } from 'lucide-react';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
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

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface SpeechWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

/**
 * The whole product, in one field.
 *
 * One large input, one action. No category, no style, no title, no optional
 * prompt chips, no "save without interpreting" — RUYA works out what kind of
 * reading this is on its own. Drafts still autosave locally, because that is
 * invisible and stops a lost connection costing someone their writing.
 *
 * Layout stays in normal document flow rather than fixed, so a mobile keyboard
 * resizes the viewport without displacing the field.
 */
export function ReadingComposer({
  locale,
  placeholder,
  eyebrow,
}: {
  locale: string;
  /** Topic-flavoured placeholder when arriving from a Home example. */
  placeholder?: string;
  /** Optional eyebrow naming the example that was tapped. */
  eyebrow?: string | null;
}) {
  const t = useT();
  const { toast } = useToast();
  const online = useOnlineStatus();

  const [state, formAction, pending] = useActionState(readAction, EMPTY_READING_STATE);

  const [text, setText] = useState('');
  const [restored, setRestored] = useState<DreamDraft | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const draft = readDraft();
    if (draft) setRestored(draft);
  }, []);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setVoiceSupported(
      Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition),
    );
  }, []);

  const { savedAt } = useDraftAutosave({ title: '', content: text, style: 'BALANCED' }, !pending);

  // The reading is committed; drop the local draft.
  useEffect(() => {
    if (pending) clearDraft();
  }, [pending]);

  useEffect(() => {
    if (state.error || state.fieldErrors) setRestored(null);
  }, [state]);

  const toggleDictation = useCallback(() => {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      toast({ title: t('reading.voiceUnsupported'), variant: 'warning' });
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new Recognition();
    recognition.lang = locale === 'ar' ? 'ar-SA' : locale === 'fr' ? 'fr-FR' : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const alternative = event.results[index]?.[0];
        if (alternative) transcript += `${alternative.transcript} `;
      }
      setText((previous) => `${previous}${transcript}`.trimStart());
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening, locale, t, toast]);

  // Full-screen ceremony takes over while RUYA reads.
  if (pending) {
    return <ReadingCeremony text={text} />;
  }

  const wordCount = countWords(text);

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

      {/* The field */}
      <div
        className={cn(
          'mt-5 rounded-ruya-xl border border-border bg-surface shadow-ruya-sm',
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
            'w-full resize-none bg-transparent px-4 pt-4 text-body leading-relaxed text-foreground sm:px-5 sm:pt-5',
            'placeholder:text-subtle focus:outline-none',
            'min-h-[9rem] sm:min-h-[11rem]',
          )}
        />

        <div className="flex items-center gap-2 px-3 pb-3 sm:px-4 sm:pb-4">
          {voiceSupported ? (
            <button
              type="button"
              onClick={toggleDictation}
              aria-pressed={listening}
              aria-label={listening ? t('reading.voiceStop') : t('reading.voiceStart')}
              className={cn(
                'flex size-9 items-center justify-center rounded-full border transition-colors',
                listening
                  ? 'border-danger/40 bg-danger-soft text-danger-strong'
                  : 'border-border bg-surface text-subtle hover:text-foreground',
              )}
            >
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>
          ) : null}

          <span className="text-[0.6875rem] text-subtle">
            {wordCount > 0 ? t('reading.wordCount', { count: wordCount }) : null}
            {wordCount > 0 && savedAt ? ' · ' : null}
            {savedAt ? t('reading.savedLocally') : null}
          </span>

          <Button
            type="submit"
            size="md"
            disabled={text.trim().length < 3}
            className="ms-auto"
          >
            {t('reading.action')}
            <ArrowUp className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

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

      <p className="mt-4 flex items-start gap-1.5 text-[0.6875rem] leading-relaxed text-subtle">
        <X className="mt-0.5 size-3 rotate-45 shrink-0 text-accent" aria-hidden="true" />
        {t('reading.privacyNote')}
      </p>
    </form>
  );
}
