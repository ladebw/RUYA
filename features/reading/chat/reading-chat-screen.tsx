'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowUp, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { askFollowUpAction } from '@/features/reading/actions';
import { cn } from '@/lib/utils';

export interface ConversationMessage {
  id: string;
  role: 'USER' | 'RUYA';
  content: string;
  /** ISO timestamp; omitted for an optimistic local echo. */
  createdAt?: string;
}

export interface ReadingChatScreenProps {
  readingId: string;
  /** The reading this conversation belongs to, shown in the header. */
  readingTitle: string;
  initialMessages: ConversationMessage[];
  /** Drawn from the reading, so the field is never a blank prompt. */
  suggestions: string[];
}

/** Past this the field stops growing and starts scrolling instead. */
const MAX_COMPOSER_HEIGHT = 168;

/**
 * How the return key behaves.
 *
 * On a phone the return key is how you write a second line and the send button
 * is the way to send, so Enter must insert a newline. With a hardware keyboard
 * the opposite is true, and Shift+Enter breaks the line.
 */
function prefersEnterToSend(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return !window.matchMedia('(pointer: coarse)').matches;
}

function formatTime(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/** RUYA's mark beside its own replies. */
function RuyaMark() {
  return (
    <span
      className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
      aria-hidden="true"
    >
      <Sparkles className="size-3.5" strokeWidth={1.8} />
    </span>
  );
}

/**
 * The conversation that follows a reading.
 *
 * A continuation of the reading rather than a chatbot surface: the reading is
 * already the server's context, so nothing has to be pasted in, and messages
 * carry no citation field at all — a source has no way to reach this component
 * even by accident.
 *
 * Layout is a fixed-height column rather than a fixed-position composer. The
 * conversation scrolls and the field sits below it in normal flow, so the mobile
 * keyboard resizes the viewport and moves the field with it instead of covering
 * it, and content can never end up hidden behind the composer.
 */
export function ReadingChatScreen({
  readingId,
  readingTitle,
  initialMessages,
  suggestions,
}: ReadingChatScreenProps) {
  const t = useT();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [messages, setMessages] = useState<ConversationMessage[]>(initialMessages);
  const [question, setQuestion] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const firstPaint = useRef(true);

  // Grow with the writing, up to a ceiling, then scroll inside the field.
  const fitComposer = useCallback(() => {
    const field = composerRef.current;
    if (!field) return;
    field.style.height = 'auto';
    const next = Math.min(field.scrollHeight, MAX_COMPOSER_HEIGHT);
    field.style.height = `${next}px`;
    field.style.overflowY = field.scrollHeight > MAX_COMPOSER_HEIGHT ? 'auto' : 'hidden';
  }, []);

  useEffect(() => {
    fitComposer();
  }, [question, fitComposer]);

  // Reveal the newest exchange. The first paint jumps; later ones glide.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const behavior: ScrollBehavior = firstPaint.current ? 'auto' : 'smooth';
    firstPaint.current = false;
    container.scrollTo({ top: container.scrollHeight, behavior });
  }, [messages.length, pending]);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length === 0 || pending) return;

    setQuestion('');
    const optimisticId = `local-${Date.now()}`;
    setMessages((previous) => [
      ...previous,
      { id: optimisticId, role: 'USER', content: trimmed },
    ]);

    startTransition(async () => {
      const result = await askFollowUpAction({ readingId, question: trimmed });

      if (!result.ok) {
        // The question never reached the reading, so it must not linger in the
        // transcript as though it had.
        setMessages((previous) => previous.filter((message) => message.id !== optimisticId));
        setQuestion(trimmed);
        toast({
          title: result.error ? t(result.error) : t('common.somethingWentWrong'),
          variant: 'error',
        });
        return;
      }

      // The server is the source of truth; re-read the persisted exchange.
      const response = await fetch(`/api/reading/${readingId}/messages`, {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return;

      const data = (await response.json()) as { messages: ConversationMessage[] };
      setMessages(data.messages);
    });
  };

  const empty = messages.length === 0;
  /*
   * One source of truth for every busy state: the transition `pending` flag the
   * submit path already checks. Nothing here invents a second boolean that
   * could drift out of step with it.
   */
  const canSend = question.trim().length > 0 && !pending;

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="ruya-safe-top z-40 shrink-0 border-b border-border bg-chrome backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-1 px-2 sm:px-4">
          <Link
            href={`/reading/${readingId}`}
            aria-label={t('chat.backToReading')}
            className="grid size-10 shrink-0 place-items-center rounded-ruya text-muted transition-colors hover:bg-surface-sunken hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>

          <p className="min-w-0 flex-1 truncate text-center text-small text-muted">
            {readingTitle || t('chat.title')}
          </p>

          {/* Balances the back arrow so the title stays optically centred. */}
          <span className="size-10 shrink-0" aria-hidden="true" />
        </div>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          {empty ? (
            <div className="animate-ruya-fade-in">
              <p className="text-center text-small leading-relaxed text-muted">
                {t('chat.empty')}
              </p>

              {suggestions.length > 0 ? (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => submit(suggestion)}
                      disabled={pending}
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-small text-muted',
                        'transition-colors hover:border-border-strong hover:text-foreground disabled:opacity-50',
                      )}
                    >
                      <Sparkles className="size-3 opacity-70" aria-hidden="true" />
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <ul className="space-y-5">
              {messages.map((message) =>
                message.role === 'USER' ? (
                  <li key={message.id} className="flex flex-col items-end gap-1.5">
                    {/* Multiline questions keep their line breaks. */}
                    <p className="max-w-[85%] whitespace-pre-wrap rounded-ruya-lg rounded-ee-sm bg-accent-soft px-4 py-3 text-small leading-relaxed text-foreground">
                      {message.content}
                    </p>
                    {formatTime(message.createdAt) ? (
                      <span className="pe-1 text-[0.6875rem] text-subtle">
                        {formatTime(message.createdAt)}
                      </span>
                    ) : null}
                  </li>
                ) : (
                  <li key={message.id} className="flex items-start gap-3">
                    <RuyaMark />
                    <div className="min-w-0 flex-1">
                      <div className="space-y-3 text-body leading-relaxed text-foreground">
                        {message.content
                          .split(/\n{2,}/u)
                          .map((paragraph) => paragraph.trim())
                          .filter(Boolean)
                          .map((paragraph, index) => (
                            <p key={index}>{paragraph}</p>
                          ))}
                      </div>
                      {formatTime(message.createdAt) ? (
                        <span className="mt-1.5 block ps-1 text-[0.6875rem] text-subtle">
                          {formatTime(message.createdAt)}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ),
              )}

              {pending ? (
                <li className="flex items-start gap-3">
                  <RuyaMark />
                  <p id="chat-thinking" role="status" className="ruya-shimmer-text mt-1.5 text-small">
                    {t('chat.thinking')}
                  </p>
                </li>
              ) : null}
            </ul>
          )}
        </div>
      </div>

      <div className="ruya-safe-bottom shrink-0 border-t border-border bg-background/95 backdrop-blur-md">
        <form
          className="mx-auto w-full max-w-3xl px-3 py-3 sm:px-6 sm:py-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit(question);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            {t('chat.placeholder')}
          </label>

          <div
            className={cn(
              'flex items-end gap-2 rounded-[1.5rem] border border-border bg-surface p-1.5 ps-4',
              'transition-[border-color,box-shadow] duration-200 ease-ruya-soft',
              'focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/12',
            )}
          >
            <textarea
              id="chat-input"
              ref={composerRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                if (event.shiftKey || !prefersEnterToSend()) return;
                event.preventDefault();
                submit(question);
              }}
              rows={1}
              maxLength={2000}
              placeholder={t('chat.placeholder')}
              /*
                Left enabled while RUYA is thinking on purpose. Disabling a
                focused textarea drops the mobile keyboard mid-question, which
                is worse than letting someone write the next line early. The
                submit path refuses a second turn regardless.
              */
              aria-describedby={pending ? 'chat-thinking' : undefined}
              className={cn(
                'max-h-[10.5rem] min-h-[2.25rem] flex-1 resize-none self-center bg-transparent py-2',
                'text-small leading-relaxed text-foreground placeholder:text-subtle',
                'focus:outline-none',
              )}
            />

            <Button
              type="submit"
              size="icon"
              loading={pending}
              // One glyph at a time: the spinner replaces the arrow rather than
              // sitting beside it.
              iconOnly
              disabled={!canSend}
              aria-label={t('chat.send')}
              className="shrink-0 rounded-full"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
