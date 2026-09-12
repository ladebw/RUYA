'use client';

import { ArrowUp, MessageCircle, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';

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

export interface ReadingChatProps {
  readingId: string;
  initialMessages: ConversationMessage[];
  /** Suggestions drawn from the reading, so the field is never a blank prompt. */
  suggestions: string[];
  onClose?: () => void;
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
 * The follow-up conversation.
 *
 * A continuation of the reading rather than a chatbot surface: no assistant
 * framing, no model vocabulary, and nothing about where an answer came from.
 * Messages carry no citation field at all, so a source has no way to reach this
 * component even by accident.
 */
export function ReadingChat({
  readingId,
  initialMessages,
  suggestions,
  onClose,
}: ReadingChatProps) {
  const t = useT();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [messages, setMessages] = useState<ConversationMessage[]>(initialMessages);
  const [question, setQuestion] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, pending]);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length === 0 || pending) return;

    setQuestion('');
    // Optimistic: the question appears immediately, the answer follows.
    setMessages((previous) => [
      ...previous,
      { id: `local-${Date.now()}`, role: 'USER', content: trimmed },
    ]);

    startTransition(async () => {
      const result = await askFollowUpAction({ readingId, question: trimmed });

      if (!result.ok) {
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

  return (
    <section className="animate-ruya-fade-in mt-10 border-t border-border pt-8">
      <div className="flex items-center gap-2.5">
        <MessageCircle className="size-4 text-accent-strong" aria-hidden="true" />
        <h2 className="ruya-serif text-heading text-foreground">{t('chat.title')}</h2>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="ms-auto text-small text-subtle underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
          >
            {t('common.close')}
          </button>
        ) : null}
      </div>

      {messages.length === 0 ? (
        <p className="mt-3 text-small leading-relaxed text-muted">{t('chat.empty')}</p>
      ) : (
        <ul className="mt-6 space-y-5">
          {messages.map((message) =>
            message.role === 'USER' ? (
              <li key={message.id} className="flex flex-col items-end gap-1.5">
                <p className="max-w-[85%] rounded-ruya-lg rounded-ee-sm bg-accent-soft px-4 py-3 text-small leading-relaxed text-foreground">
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
                  <div className="space-y-3 rounded-ruya-lg rounded-es-sm border border-border bg-surface px-4 py-3.5 text-body leading-relaxed text-foreground">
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
              <p className="ruya-shimmer-text mt-1.5 text-small">{t('chat.thinking')}</p>
            </li>
          ) : null}
        </ul>
      )}

      <div ref={endRef} />

      {messages.length === 0 && suggestions.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2">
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

      <form
        className="mt-6 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit(question);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          {t('chat.placeholder')}
        </label>
        <textarea
          id="chat-input"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit(question);
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={t('chat.placeholder')}
          className={cn(
            'min-h-[3rem] flex-1 resize-none rounded-full border border-border bg-surface px-4 py-3.5',
            'text-small text-foreground placeholder:text-subtle',
            'transition-[border-color,box-shadow] duration-200',
            'focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/12',
          )}
        />
        <Button
          type="submit"
          size="iconLg"
          loading={pending}
          disabled={question.trim().length === 0}
          aria-label={t('chat.send')}
          className="rounded-full"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
