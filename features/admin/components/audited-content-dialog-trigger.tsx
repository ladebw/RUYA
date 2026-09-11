'use client';

import { Eye } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { AuditedContentDialog } from '@/features/admin/components/audited-content-dialog';
import { useT } from '@/features/i18n/i18n-provider';

/**
 * Opens the audited dream-content dialog without a preset dream id, so an
 * administrator can paste the id they need to review.
 */
export function AuditedContentDialogTrigger({
  variant = 'dangerOutline',
  size = 'sm',
}: {
  variant?: 'dangerOutline' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => setOpen(true)}
        className="shrink-0"
      >
        <Eye className="size-4" aria-hidden="true" />
        {t('admin.viewContent')}
      </Button>

      <AuditedContentDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
