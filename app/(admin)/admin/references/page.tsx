import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, ShieldCheck } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { prisma } from '@/db/client';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { ReferenceActions } from '@/features/admin/components/reference-actions';
import { ReferenceForm } from '@/features/admin/components/reference-form';
import {
  PROCESSING_STATE_LABEL,
  processingStateTone,
} from '@/features/admin/components/reference-states';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { getRetrievalStats } from '@/services/rag/retrieval';

export const metadata: Metadata = { title: 'References' };

export default async function AdminReferencesPage() {
  const { t, locale } = await getLocaleContext();

  const [stats, documents] = await Promise.all([
    getRetrievalStats(),
    prisma.referenceDocument.findMany({
      include: { uploadedBy: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <PageHeader
        eyebrow={t('nav.admin')}
        title={t('admin.references')}
        description={t('search.references')}
        variant="plain"
      />

      <Card
        variant="elevated"
        padding="md"
        className="flex flex-wrap items-start gap-x-4 gap-y-3 border-accent/30 bg-accent-soft"
      >
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-small text-accent-strong">
          {t('landing.featureTraditionsBody')}
        </p>
      </Card>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={t('admin.references')} value={formatNumber(stats.documentCount, locale)} />
        <Metric label={t('interpretation.sources')} value={formatNumber(stats.chunkCount, locale)} />
        <Metric label={t('common.yes')} value={formatNumber(stats.readyDocuments, locale)} />
        <Metric
          label={t('common.somethingWentWrong')}
          value={formatNumber(stats.failedDocuments, locale)}
        />
      </section>

      {stats.embeddingModels.length > 0 ? (
        <div className="ruya-rail">
          {stats.embeddingModels.map((model) => (
            <Badge key={model} variant="outline" size="md">
              {model}
            </Badge>
          ))}
        </div>
      ) : null}

      <ReferenceForm />

      <Section title={t('admin.references')} description={t('subscription.usage')}>
        {documents.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('admin.references')} minWidth="72rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th>{t('interpret.titleLabel')}</Th>
                  <Th>{t('interpretation.confidence')}</Th>
                  <Th className="text-end">{t('profile.memberSince', { date: '' }).trim()}</Th>
                  <Th>{t('symbols.traditionalInterpretations')}</Th>
                  <Th>{t('settings.language')}</Th>
                  <Th>{t('auth.agreeToTerms')}</Th>
                  <Th>{t('settings.account')}</Th>
                  <Th>{t('progress.reading')}</Th>
                  <Th className="text-end">{t('interpretation.summary')}</Th>
                  <Th className="text-end">{t('common.more')}</Th>
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr
                    key={document.id}
                    className="border-b border-border transition-colors last:border-0 hover:bg-surface-sunken"
                  >
                    <Td>
                      <Link
                        href={`/admin/references/${document.id}`}
                        className="font-medium text-foreground underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent"
                      >
                        {document.title}
                      </Link>
                      {document.uploadedBy ? (
                        <span className="mt-0.5 block text-small text-subtle">
                          {document.uploadedBy.email}
                        </span>
                      ) : null}
                    </Td>
                    <Td className="text-muted">{document.author}</Td>
                    <Td className="text-end tabular-nums text-muted">
                      {document.publicationYear === null ? t('common.none') : document.publicationYear}
                    </Td>
                    <Td>
                      <Badge variant="default">{document.tradition}</Badge>
                    </Td>
                    <Td className="text-muted">{document.language}</Td>
                    <Td>
                      <Badge variant="outline">{document.copyrightStatus}</Badge>
                    </Td>
                    <Td>
                      <Badge variant={document.enabled ? 'success' : 'default'}>
                        {document.enabled ? t('settings.account') : t('settings.maintenance')}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge variant={processingStateTone(document.processingState)}>
                        {PROCESSING_STATE_LABEL[document.processingState]}
                      </Badge>
                    </Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(document.chunkCount, locale)}
                    </Td>
                    <Td className="text-end">
                      <ReferenceActions documentId={document.id} enabled={document.enabled} compact />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        ) : (
          <EmptyState
            icon={BookMarked}
            title={t('search.noResults')}
            description={t('search.noResultsBody')}
          />
        )}
      </Section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card variant="default" padding="md" className="flex flex-col gap-1">
      <span className="ruya-eyebrow">{label}</span>
      <span className="text-heading font-medium tabular-nums text-foreground">{value}</span>
    </Card>
  );
}
