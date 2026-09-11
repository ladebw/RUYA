'use client';

import { RefreshCw, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { interpretDreamAction } from '@/features/dreams/actions';
import { InterpretationProgress } from '@/features/interpretation/interpretation-progress';
import type { InterpretationStyleValue } from '@/lib/validation/schemas';

const STYLES: InterpretationStyleValue[] = [
  'BALANCED',
  'TRADITIONAL',
  'PSYCHOLOGICAL',
  'JUNGIAN',
  'SYMBOLIC',
];

export interface InterpretPanelProps {
  dreamId: string;
  defaultStyle: InterpretationStyleValue;
  hasInterpretation: boolean;
  quotaExhausted: boolean;
}

/**
 * Interpret, or re-interpret with a different perspective.
 *
 * A new interpretation of the same style replaces the previous one; a different
 * style is stored alongside it, so the dream can be read several ways.
 */
export function InterpretPanel({
  dreamId,
  defaultStyle,
  hasInterpretation,
  quotaExhausted,
}: InterpretPanelProps) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [style, setStyle] = useState<InterpretationStyleValue>(defaultStyle);
  const [pending, startTransition] = useTransition();
  const [showProgress, setShowProgress] = useState(false);

  const onInterpret = () => {
    setShowProgress(true);
    startTransition(async () => {
      const result = await interpretDreamAction(dreamId, style);
      setShowProgress(false);

      if (!result.ok) {
        toast({
          title: result.error ? t(result.error) : t('common.somethingWentWrong'),
          variant: result.reason === 'limit_reached' ? 'warning' : 'error',
        });
        return;
      }

      toast({ title: t('interpret.submit'), variant: 'success' });
      router.refresh();
    });
  };

  if (showProgress) {
    return (
      <Card variant="elevated" padding="lg">
        <InterpretationProgress />
      </Card>
    );
  }

  return (
    <Card variant="default" padding="md" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="interpret-style" className="ruya-eyebrow mb-1.5 block">
          {t('interpret.styleLabel')}
        </label>
        <Select
          id="interpret-style"
          value={style}
          onChange={(event) => setStyle(event.target.value as InterpretationStyleValue)}
        >
          {STYLES.map((option) => (
            <option key={option} value={option}>
              {option.charAt(0) + option.slice(1).toLowerCase()}
            </option>
          ))}
        </Select>
        <p className="mt-1.5 text-[0.6875rem] text-subtle">{t('interpret.styleHint')}</p>
      </div>

      <Button
        type="button"
        onClick={onInterpret}
        loading={pending}
        disabled={quotaExhausted}
        title={quotaExhausted ? t('subscription.limitReachedTitle') : undefined}
      >
        {hasInterpretation ? (
          <RefreshCw className="size-4" aria-hidden="true" />
        ) : (
          <Sparkles className="size-4" aria-hidden="true" />
        )}
        {hasInterpretation ? t('common.retry') : t('interpret.submit')}
      </Button>
    </Card>
  );
}
