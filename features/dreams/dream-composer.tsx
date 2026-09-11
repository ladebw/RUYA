'use client';

import { AlertCircle, CloudOff, Mic, MicOff, RotateCcw, Sparkles, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { createDreamAction, type CreateDreamResult } from '@/features/dreams/actions';
import {
  clearDraft,
  readDraft,
  useDraftAutosave,
  useOnlineStatus,
  type DreamDraft,
} from '@/features/dreams/draft-storage';
import { InterpretationProgress } from '@/features/interpretation/interpretation-progress';
import { useTheme } from '@/features/theme/theme-provider';
import { cn, countWords } from '@/lib/utils';
import type { InterpretationStyleValue } from '@/lib/validation/schemas';

const STYLES: InterpretationStyleValue[] = [
  'BALANCED',
  'TRADITIONAL',
  'PSYCHOLOGICAL',
  'JUNGIAN',
  'SYMBOLIC',
];

const INITIAL_STATE: CreateDreamResult = { ok: false };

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

export interface DreamComposerProps {
  defaultStyle: InterpretationStyleValue;
  locale: string;
  /** Free-form prompt suggestions, already translated. */
  prompts: Array<{ label: string; hint: string }>;
  voiceEnabled: boolean;
}

/**
 * The core RUYA composer.
 *
 * The layout is intentionally in normal document flow rather than fixed, so a
 * mobile keyboard resizes the viewport without pushing the field off-screen.
 */
export function DreamComposer({ defaultStyle, locale, prompts, voiceEnabled }: DreamComposerProps) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();
  const { currentHour } = useTheme();
  const online = useOnlineStatus();

  const [state, formAction, pending] = useActionState(createDreamAction, INITIAL_STATE);

  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState<InterpretationStyleValue>(defaultStyle);
  const [restored, setRestored] = useState<DreamDraft | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const submittedRef = useRef(false);

  // Restore an interrupted draft before the user types anything.
  useEffect(() => {
    const draft = readDraft();
    if (draft) setRestored(draft);
  }, []);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setVoiceSupported(Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition));
  }, []);

  const draftPayload = useMemo(
    () => ({ title, content, style }),
    [title, content, style],
  );

  const { savedAt } = useDraftAutosave(draftPayload, !pending && !submittedRef.current);

  // Navigate to the saved dream once the action reports success.
  useEffect(() => {
    if (state.ok && state.dreamId) {
      submittedRef.current = true;
      clearDraft();
      if (state.error) {
        toast({
          title: t(state.error),
          description: t('interpret.privacyNote'),
          variant: 'warning',
        });
      }
      router.push(`/dreams/${state.dreamId}`);
    }
  }, [state, router, toast, t]);

  const applyPrompt = useCallback(
    (hint: string) => {
      const prefix = content.trim().length === 0 ? '' : '\n\n';
      const next = `${content}${prefix}${hint} `;
      setContent(next);
      contentRef.current?.focus();
    },
    [content],
  );

  const toggleDictation = useCallback(() => {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      toast({ title: t('interpret.voiceUnsupported'), variant: 'warning' });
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
        const result = event.results[index];
        const alternative = result?.[0];
        if (alternative) transcript += `${alternative.transcript} `;
      }
      setContent((previous) => `${previous}${transcript}`.trimStart());
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening, locale, t, toast]);

  const wordCount = countWords(content);

  if (pending) {
    return (
      <Card variant="elevated" padding="lg">
        <InterpretationProgress />
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="interpret" value="true" />
      <input type="hidden" name="source" value={listening ? 'VOICE' : 'TEXT'} />
      <input type="hidden" name="style" value={style} />

      {!online ? (
        <div className="flex items-start gap-2.5 rounded-ruya border border-warning/35 bg-warning-soft p-3 text-small text-warning">
          <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-medium">{t('common.offline')}.</strong> {t('common.offlineDetail')}
          </span>
        </div>
      ) : null}

      {restored && content.trim().length === 0 ? (
        <div className="flex flex-col gap-3 rounded-ruya border border-accent/30 bg-accent-soft/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-small text-foreground">
            <RotateCcw className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden="true" />
            {t('interpret.draftRestored')}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setContent(restored.content);
                setTitle(restored.title);
                setStyle(restored.style);
                setRestored(null);
              }}
            >
              {t('interpret.continueWriting')}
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
              {t('interpret.discardDraft')}
            </Button>
          </div>
        </div>
      ) : null}

      {state.error && !state.fieldErrors ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-ruya border border-danger/35 bg-danger-soft p-3 text-small text-danger-strong"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t(state.error)}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="dream-content" className="ruya-serif mb-2.5 block text-title text-foreground">
          {currentHour >= 20 || currentHour < 5 ? t('interpret.promptNight') : currentHour < 8 ? t('interpret.promptDawn') : t('interpret.prompt')}
        </label>

        <Textarea
          id="dream-content"
          ref={contentRef}
          name="content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          rows={9}
          required
          minLength={3}
          maxLength={20_000}
          placeholder={t('interpret.placeholder')}
          aria-describedby="dream-content-meta"
          aria-invalid={state.fieldErrors?.content ? true : undefined}
          className="min-h-[11rem] text-body leading-relaxed"
        />

        <div id="dream-content-meta" className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.6875rem] text-subtle">
            {t('interpret.wordCount', { count: wordCount })}
            {savedAt ? ` · ${t('interpret.savedLocally')}` : ''}
          </p>

          {voiceEnabled && voiceSupported ? (
            <button
              type="button"
              onClick={toggleDictation}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-small font-medium transition-colors',
                listening
                  ? 'border-danger/40 bg-danger-soft text-danger-strong'
                  : 'border-border bg-surface text-muted hover:text-foreground',
              )}
              aria-pressed={listening}
            >
              {listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
              {listening ? t('interpret.voiceStop') : t('interpret.voiceStart')}
            </button>
          ) : null}
        </div>

        {state.fieldErrors?.content ? (
          <p role="alert" className="mt-2 text-small text-danger-strong">
            {t(state.fieldErrors.content)}
          </p>
        ) : null}
      </div>

      {/* Optional prompts ------------------------------------------------- */}
      <div>
        <p className="ruya-eyebrow mb-2">{t('interpret.promptsTitle')}</p>
        <div className="ruya-rail">
          {prompts.map((prompt) => (
            <button key={prompt.label} type="button" onClick={() => applyPrompt(prompt.hint)}>
              <Chip label={prompt.label} tone="muted" />
            </button>
          ))}
        </div>
      </div>

      {/* Details ---------------------------------------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('interpret.titleLabel')}
          description={t('interpret.autoTitle')}
          error={state.fieldErrors?.title ? t(state.fieldErrors.title) : undefined}
        >
          <Input
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('interpret.titlePlaceholder')}
            maxLength={120}
          />
        </Field>

        <Field label={t('interpret.styleLabel')} description={t('interpret.styleHint')}>
          <Select value={style} onChange={(event) => setStyle(event.target.value as InterpretationStyleValue)}>
            {STYLES.map((option) => (
              <option key={option} value={option}>
                {option.charAt(0) + option.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button type="submit" size="lg" block loadingLabel={t('progress.reading')} className="sm:flex-1">
          <Sparkles className="size-4" />
          {t('interpret.submit')}
        </Button>

        <Button
          type="submit"
          name="interpret"
          value="false"
          size="lg"
          variant="secondary"
          block
          className="sm:w-auto"
        >
          {t('interpret.saveWithoutInterpreting')}
        </Button>
      </div>

      <p className="flex items-center gap-1.5 text-[0.6875rem] text-subtle">
        <X className="size-3 rotate-45 text-accent" aria-hidden="true" />
        {t('interpret.privacyNote')}
      </p>
    </form>
  );
}
