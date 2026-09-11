import type { Metadata } from 'next';

import { AdminMobileBar, AdminSidebar } from '@/features/admin/components/admin-sidebar';
import { I18nProvider } from '@/features/i18n/i18n-provider';
import { getLocaleContext } from '@/lib/i18n/server';
import { requireAdmin } from '@/services/auth/session';

export const metadata: Metadata = { title: 'Admin' };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const { locale, dir, t } = await getLocaleContext();

  return (
    <I18nProvider locale={locale}>
      <div dir={dir} lang={locale} className="flex min-h-dvh bg-background">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[100] focus:rounded-ruya focus:bg-primary focus:px-4 focus:py-2 focus:text-small focus:text-primary-foreground"
        >
          {t('common.continue')}
        </a>

        <AdminSidebar email={user.email} />

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminMobileBar />
          <main id="main" className="min-w-0 flex-1">
            {children}
          </main>
        </div>
      </div>
    </I18nProvider>
  );
}
