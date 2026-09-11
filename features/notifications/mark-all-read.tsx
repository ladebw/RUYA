'use client';

import { CheckCheck } from 'lucide-react';
import { useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { markAllNotificationsReadAction } from '@/features/notifications/actions';

export function MarkAllReadButton() {
  const t = useT();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await markAllNotificationsReadAction();
          toast({
            title: result.ok ? t('common.saved') : t('common.somethingWentWrong'),
            variant: result.ok ? 'success' : 'error',
          });
        })
      }
    >
      <CheckCheck className="size-3.5" aria-hidden="true" />
      {t('notifications.markAllRead')}
    </Button>
  );
}
