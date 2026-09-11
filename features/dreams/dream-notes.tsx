'use client';

import { Check, Pencil } from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { saveDreamNotesAction } from '@/features/dreams/actions';

/** Private notes attached to a dream. Autosaves on blur via an explicit action. */
export function DreamNotes({ dreamId, initialNotes }: { dreamId: string; initialNotes: string | null }) {
  const t = useT();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(initialNotes ?? '');
  const [saved, setSaved] = useState(initialNotes ?? '');
  const [pending, startTransition] = useTransition();

  const onSave = () => {
    startTransition(async () => {
      const result = await saveDreamNotesAction(dreamId, notes);
      if (!result.ok) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      setSaved(notes);
      setEditing(false);
      toast({ title: t('common.saved'), variant: 'success' });
    });
  };

  if (!editing) {
    return (
      <div>
        {saved ? (
          <p className="whitespace-pre-wrap text-body text-foreground">{saved}</p>
        ) : (
          <p className="text-small text-subtle">{t('dreams.notesPlaceholder')}</p>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setEditing(true)}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          {saved ? t('common.edit') : t('dreams.notes')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <Textarea
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        rows={4}
        maxLength={4000}
        placeholder={t('dreams.notesPlaceholder')}
      />
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={onSave} loading={pending}>
          <Check className="size-3.5" aria-hidden="true" />
          {t('common.save')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setNotes(saved);
            setEditing(false);
          }}
        >
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  );
}
