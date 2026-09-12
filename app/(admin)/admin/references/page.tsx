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
  EMBEDDING_STATE_LABEL,
  PROCESSING_STATE_LABEL,
  QUALITY_LABEL,
  embeddingStateTone,
  processingStateTone,
  qualityTone,
} from '@/features/admin/components/reference-states';
import { CATEGORY_LABEL, type ReferenceCategory } from '@/services/references/categories';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { getRetrievalStats } from '@/services/rag/retrieval';

export const metadata: Metadata = { title: 'References' };

/**
 * Admin → References.
 *
 * The library is the grounding for every interpretation, so this page is about
 * provenance and state rather than convenience: what each document is, where it
 * came from, how it was assessed, whether it is in the retrieval index, and
 * whether its vectors exist yet.
 */
export default async function AdminReferencesPage() {
  const { t, locale } = await getLocaleContext();

  const [stats, documents] = await Promise.all([
    getRetrievalStats(),
    prisma.referenceDocument.findMany({
      include: { uploadedBy: { select: { name: true, email: true } } },
      orderBy: [{ enabled: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    }),
  ]);

  const categories = Object.entries(stats.categoryCounts).sort((a, b) => b[1] - a[1]);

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
        <Metric
          label={t('admin.referenceIndexed')}
          value={formatNumber(stats.retrievableDocuments, locale)}
        />
        <Metric
          label={t('admin.referenceAwaitingEmbeddings')}
          value={formatNumber(stats.awaitingEmbeddings, locale)}
        />
      </section>

      {stats.awaitingEmbeddings > 0 ? (
        <Card variant="default" padding="md" className="border-warning/30 bg-warning-soft">
          <p className="text-small text-warning">
            {t('admin.referenceVectorPending')}
          </p>
        </Card>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card variant="default" padding="md" className="space-y-3">
          <h2 className="ruya-eyebrow">{t('admin.referenceCategories')}</h2>
          <div className="flex flex-wrap gap-2">
            {categories.length === 0 ? (
              <span className="text-small text-muted">{t('common.none')}</span>
            ) : (
              categories.map(([category, count]) => (
                <Badge key={category} variant="outline" size="md">
                  {CATEGORY_LABEL[category as ReferenceCategory] ?? category} · {count}
                </Badge>
              ))
            )}
          </div>
        </Card>

        <Card variant="default" padding="md" className="space-y-3">
          <h2 className="ruya-eyebrow">{t('admin.referenceQuality')}</h2>
          <div className="flex flex-wrap gap-2">
            {Object.entries(stats.qualityCounts)
              .sort()
              .map(([quality, count]) => (
                <Badge
                  key={quality}
                  variant={qualityTone(quality as 'HIGH' | 'MEDIUM' | 'LOW') === 'success' ? 'success' : 'outline'}
                  size="md"
                >
                  {quality} · {count}
                </Badge>
              ))}
            <Badge variant="default" size="md">
              {t('admin.referenceExcludedFromRag')} · {stats.excludedFromRag}
            </Badge>
          </div>
          {stats.embeddingModels.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              {stats.embeddingModels.map((model) => (
                <Badge key={model} variant="accent" size="md">
                  {model}
                </Badge>
              ))}
            </div>
          ) : null}
        </Card>
      </section>

      <ReferenceForm />

      <Section title={t('admin.references')} description={t('subscription.usage')}>
        {documents.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('admin.references')} minWidth="96rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th>{t('interpret.titleLabel')}</Th>
                  <Th>{t('admin.referenceAuthor')}</Th>
                  <Th>{t('admin.referenceCategories')}</Th>
                  <Th>{t('admin.referenceLanguage')}</Th>
                  <Th>{t('admin.referenceQuality')}</Th>
                  <Th className="text-end">{t('admin.referenceChunks')}</Th>
                  <Th>{t('admin.referenceSource')}</Th>
                  <Th>{t('admin.referenceLicense')}</Th>
                  <Th>{t('admin.referenceProcessing')}</Th>
                  <Th>{t('admin.referenceEmbedding')}</Th>
                  <Th>{t('admin.referenceRagEnabled')}</Th>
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
                      <span className="mt-0.5 block font-mono text-micro text-subtle">
                        {document.sourceFileName ?? document.id}
                      </span>
                    </Td>
                    <Td className="text-muted">{document.author}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {document.categories.length === 0 ? (
                          <span className="text-subtle">{t('common.none')}</span>
                        ) : (
                          document.categories.map((category) => (
                            <Badge
                              key={category}
                              variant={category === 'literary_only' ? 'warning' : 'default'}
                            >
                              {CATEGORY_LABEL[category as ReferenceCategory] ?? category}
                            </Badge>
                          ))
                        )}
                      </div>
                    </Td>
                    <Td className="text-muted">{document.language}</Td>
                    <Td>
                      {document.quality ? (
                        <Badge variant={qualityTone(document.quality) === 'success' ? 'success' : 'outline'}>
                          {QUALITY_LABEL[document.quality]}
                        </Badge>
                      ) : (
                        <span className="text-subtle">{t('common.none')}</span>
                      )}
                    </Td>
                    <Td className="text-end tabular-nums">
                      {formatNumber(document.chunkCount, locale)}
                    </Td>
                    <Td>
                      <span
                        className="block max-w-[16rem] truncate text-small text-muted"
                        title={document.source ?? undefined}
                      >
                        {document.source ?? t('common.none')}
                      </span>
                    </Td>
                    <Td>
                      <span
                        className="block max-w-[12rem] truncate text-small text-muted"
                        title={document.license ?? undefined}
                      >
                        {document.license ?? t('common.none')}
                      </span>
                    </Td>
                    <Td>
                      <Badge variant={processingStateTone(document.processingState)}>
                        {PROCESSING_STATE_LABEL[document.processingState]}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge variant={embeddingStateTone(document.embeddingState)}>
                        {EMBEDDING_STATE_LABEL[document.embeddingState]}
                      </Badge>
                      {document.embeddingModel ? (
                        <span className="mt-0.5 block font-mono text-micro text-subtle">
                          {document.embeddingModel}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <Badge variant={document.enabled ? 'success' : 'warning'}>
                        {document.enabled ? t('common.yes') : t('common.no')}
                      </Badge>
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
