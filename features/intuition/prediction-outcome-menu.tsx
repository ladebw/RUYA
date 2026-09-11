'use client';

import { Check } from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { recordPredictionOutcomeAction } from '@/features/intuition/actions';
import { cn } from '@/lib/utils';

const OUTCOMES = [
  { value: 'ACCURATE', labelKey: 'intuition.outcomeAccurate' },
  { value: 'PARTIALLY_ACCURATE', labelKey: 'intuition.outcomePartially' },
  { value: 'INACCURATE', labelKey: 'intuition.outcomeInaccurate' },
  { value: 'UNCLEAR', labelKey: 'intuition.outcomeUnclear' },
] as const;

/**
 * Outcome recording.
 *
 * Outcomes are appended to an audit trail rather than overwriting the original
 * prediction, so the statistics cannot be quietly improved later.
 */
export function PredictionOutcomeMenu({
  predictionId,
  current,
}: {
  predictionId: string;
  current: string;
}) {
  const t = useT();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(current);

  const record = (status: string) => {
    const formData = new FormData();
    formData.set('predictionId', predictionId);
    formData.set('status', status);

    startTransition(async () => {
      const result = await recordPredictionOutcomeAction({ ok: false }, formData);
      if (!result.ok) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      setValue(status);
      toast({ title: t('common.saved'), variant: 'success' });
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm" loading={pending}>
          <Check className="size-3.5" aria-hidden="true" />
          {t('intuition.markOutcome')}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        {OUTCOMES.map((outcome) => (
          <DropdownMenuItem
            key={outcome.value}
            onSelect={() => record(outcome.value)}
            className={cn(value === outcome.value && 'text-accent-strong')}
          >
            {t(outcome.labelKey)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
