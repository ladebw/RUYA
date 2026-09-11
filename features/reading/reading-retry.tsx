'use client';

import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { retryReadingAction } from '@/features/reading/actions';

/** Retries generation when the pipeline failed but the writing was saved. */
export function ReadingRetry({ readingId }: { readingId: string }) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await retryReadingAction(readingId);
          if (!result.ok) {
            toast({
              title: result.error ? t(result.error) : t('common.somethingWentWrong'),
              variant: 'error',
            });
            return;
          }
          router.replace(`/reading/${readingId}`);
          router.refresh();
        })
      }
    >
      <RefreshCw className="size-4" aria-hidden="true" />
      {t('reading.retry')}
    </Button>
  );
}
