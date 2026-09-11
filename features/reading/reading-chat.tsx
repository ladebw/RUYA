'use client';

import { MessageCircle, Sparkles } from 'lucide-react';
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
  citations: Array<{ title: string; author: string; tradition: string; excerpt: string }>;
}

export interface ReadingChatProps {
  readingId: string;
  initialMessages: ConversationMessage[];
  /** Suggestions drawn from the reading, so the field is never a blank prompt. */
  suggestions: string[];
  onClose?: () => void;
}

/**
 * The follow-up conversation.
 *
 * Deliberately not a chatbot surface: no avatar bubbles, no "assistant"
 * framing, no infinite history styling. It reads as a continuation of the
 * reading, with the same typography and the sources kept quietly attached to
 * each answer.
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
      { id: `local-${Date.now()}`, role: 'USER', content: trimmed, citations: [] },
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
    <section className="animate-ruya-fade-in border-t border-border pt-8">
      <div className="flex items-center gap-2.5">
        <MessageCircle className="size-4 text-accent-strong" aria-hidden="true" />
        <h2 className="text-subheading font-medium text-foreground">{t('chat.title')}</h2>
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
        <p className="mt-3 text-small text-muted">{t('chat.empty')}</p>
      ) : (
        <ul className="mt-5 space-y-6">
          {messages.map((message) =>
            message.role === 'USER' ? (
              <li key={message.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-ruya-lg rounded-ee-sm bg-surface-sunken px-4 py-2.5 text-small text-foreground">
                  {message.content}
                </p>
              </li>
            ) : (
              <li key={message.id}>
                <p className="ruya-eyebrow mb-2">RUYA</p>
                <div className="space-y-3 text-body leading-relaxed text-foreground">
                  {message.content
                    .split('\n\n')
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                </div>

                {message.citations.length > 0 ? (
                  <p className="mt-3 text-[0.6875rem] leading-relaxed text-subtle">
                    {message.citations
                      .slice(0, 3)
                      .map((citation) => `${citation.title} — ${citation.author}`)
                      .join(' · ')}
                  </p>
                ) : null}
              </li>
            ),
          )}

          {pending ? (
            <li>
              <p className="ruya-eyebrow mb-2">RUYA</p>
              <p className="ruya-shimmer-text text-small">{t('chat.thinking')}</p>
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
            'min-h-[2.75rem] flex-1 resize-none rounded-ruya border border-border bg-surface px-3.5 py-3',
            'text-small text-foreground placeholder:text-subtle',
            'transition-[border-color,box-shadow] duration-200',
            'focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/12',
          )}
        />
        <Button type="submit" size="md" loading={pending} disabled={question.trim().length === 0}>
          {t('chat.send')}
        </Button>
      </form>
    </section>
  );
}
