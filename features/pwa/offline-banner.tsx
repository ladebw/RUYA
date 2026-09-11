'use client';

import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useT } from '@/features/i18n/i18n-provider';
import { cn } from '@/lib/utils';

/**
 * Connectivity banner.
 *
 * RUYA drafts locally, so going offline is informational rather than blocking —
 * the banner says what still works instead of implying the app is broken.
 */
export function OfflineBanner() {
  const t = useT();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);

    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);

    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className={cn(
        'sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-warning/35 bg-warning-soft px-4 py-2',
        'text-[0.6875rem] text-warning',
      )}
    >
      <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {t('common.offline')} · {t('common.offlineDetail')}
      </span>
    </div>
  );
}
