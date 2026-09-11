import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass, Pencil } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { SymbolActions } from '@/features/admin/components/symbol-actions';
import { SymbolForm } from '@/features/admin/components/symbol-form';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { getSymbolBySlug, listSymbolsForAdmin } from '@/services/symbols/service';

export const metadata: Metadata = { title: 'Symbols' };

type SearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default async function AdminSymbolsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { t, locale } = await getLocaleContext();

  const editSlug = single(params.edit).trim();

  const [symbols, editing] = await Promise.all([
    listSymbolsForAdmin(150),
    editSlug.length > 0 ? getSymbolBySlug(editSlug) : Promise.resolve(null),
  ]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.symbols')}
        description={t('symbols.subtitle')}
        variant="plain"
        actions={
          <Badge variant="default" size="md">
            {formatNumber(symbols.length, locale)}
          </Badge>
        }
      />

      {editing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-small font-medium text-foreground">{t('common.edit')}</p>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/symbols">{t('common.close')}</Link>
            </Button>
          </div>

          <SymbolForm
            key={editing.id}
            initial={{
              slug: editing.slug,
              canonicalName: editing.canonicalName,
              description: editing.description,
              category: editing.category,
              aliases: editing.aliases.map((alias) => alias.alias).join(', '),
            }}
          />
        </div>
      ) : (
        <SymbolForm />
      )}

      <Section title={t('symbols.title')} description={t('symbols.categories')}>
        {symbols.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('admin.symbols')} minWidth="68rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th>{t('interpret.titleLabel')}</Th>
                  <Th>{t('symbols.overview')}</Th>
                  <Th>{t('symbols.categories')}</Th>
                  <Th className="text-end">{t('interpretation.meaning')}</Th>
                  <Th className="text-end">{t('symbols.aliases')}</Th>
                  <Th className="text-end">{t('symbols.relatedSymbols')}</Th>
                  <Th className="text-end">{t('common.edit')}</Th>
                  <Th className="text-end">{t('common.more')}</Th>
                </tr>
              </thead>
              <tbody>
                {symbols.map((symbol) => (
                  <tr
                    key={symbol.id}
                    className="border-b border-border transition-colors last:border-0 hover:bg-surface-sunken"
                  >
                    <Td>
                      <span className="flex flex-col">
                        <span className="font-medium text-foreground">{symbol.canonicalName}</span>
                        <span className="font-mono text-small text-subtle">{symbol.slug}</span>
                      </span>
                    </Td>
                    <Td>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={symbol.isCurated ? 'accent' : 'default'}>
                          {symbol.isCurated ? t('common.yes') : t('common.no')}
                        </Badge>
                        <span className="text-small tabular-nums text-subtle">
                          {formatNumber(symbol.popularity, locale)}
                        </span>
                      </span>
                    </Td>
                    <Td>
                      <Badge variant="outline">{symbol.category}</Badge>
                    </Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(symbol._count.meanings, locale)}
                    </Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(symbol._count.aliases, locale)}
                    </Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(symbol._count.dreamSymbols, locale)}
                    </Td>
                    <Td className="text-end">
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/admin/symbols?edit=${encodeURIComponent(symbol.slug)}`}>
                          <Pencil className="size-3.5" aria-hidden="true" />
                          {t('common.edit')}
                        </Link>
                      </Button>
                    </Td>
                    <Td className="text-end">
                      <SymbolActions
                        symbolId={symbol.id}
                        slug={symbol.slug}
                        name={symbol.canonicalName}
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        ) : (
          <EmptyState
            icon={Compass}
            title={t('symbols.emptyTitle')}
            description={t('symbols.emptyBody')}
          />
        )}
      </Section>
    </div>
  );
}
