import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookMarked } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, Section } from '@/components/layout/page-header';
import { TableShell, Td, Th } from '@/features/admin/components/admin-table';
import { ReferenceActions } from '@/features/admin/components/reference-actions';
import {
  EMBEDDING_STATE_LABEL,
  PROCESSING_STATE_LABEL,
  QUALITY_LABEL,
  embeddingStateTone,
  processingStateTone,
  qualityTone,
} from '@/features/admin/components/reference-states';
import { CATEGORY_LABEL, type ReferenceCategory } from '@/services/references/categories';
import { prisma } from '@/db/client';
import { getLocaleContext } from '@/lib/i18n/server';
import { formatDate, formatNumber } from '@/lib/utils';
import { getRetrievalStats } from '@/services/rag/retrieval';

export const metadata: Metadata = { title: 'Reference' };

const EXCERPT_LENGTH = 400;

export default async function AdminReferenceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t, locale } = await getLocaleContext();

  const [document, stats] = await Promise.all([
    prisma.referenceDocument.findUnique({
      where: { id },
      include: {
        uploadedBy: { select: { name: true, email: true } },
        chunks: { orderBy: { ordinal: 'asc' }, take: 200 },
      },
    }),
    getRetrievalStats(),
  ]);

  if (!document) notFound();

  const metadataRows: Array<{ label: string; value: string }> = [
    { label: t('admin.referenceAuthor'), value: document.author },
    { label: t('admin.referenceLanguage'), value: document.language },
    {
      label: t('admin.referenceQuality'),
      value: document.quality ? QUALITY_LABEL[document.quality] : t('common.none'),
    },
    {
      label: t('profile.memberSince', { date: '' }).trim(),
      value: document.publicationYear === null ? t('common.none') : String(document.publicationYear),
    },
    { label: t('symbols.traditionalInterpretations'), value: document.tradition },
    { label: t('auth.agreeToTerms'), value: document.copyrightStatus },
    { label: t('admin.referenceLicense'), value: document.license ?? t('common.none') },
    { label: t('admin.referenceSource'), value: document.source ?? t('common.none') },
    { label: t('admin.referenceCorpus'), value: document.sourceFileName ?? t('common.none') },
    { label: t('admin.referenceChecksum'), value: document.checksum ?? t('common.none') },
    {
      label: 'Project Gutenberg',
      value: document.gutenbergId ? `eBook #${document.gutenbergId}` : t('common.none'),
    },
    { label: t('admin.referenceChunks'), value: formatNumber(document.chunkCount, locale) },
    {
      label: t('interpret.wordCount', { count: '' }).trim(),
      value:
        document.cleanCharCount === null
          ? t('common.none')
          : formatNumber(document.cleanCharCount, locale),
    },
    {
      label: t('admin.referenceProcessing'),
      value: PROCESSING_STATE_LABEL[document.processingState],
    },
    {
      label: t('admin.referenceEmbedding'),
      value: `${EMBEDDING_STATE_LABEL[document.embeddingState]}${
        document.embeddingModel ? ` · ${document.embeddingModel}` : ''
      }`,
    },
    {
      label: t('admin.referenceRagEnabled'),
      value: document.enabled ? t('common.yes') : t('common.no'),
    },
    { label: t('profile.title'), value: document.uploadedBy?.email ?? t('common.none') },
    { label: t('profile.memberSince', { date: formatDate(document.createdAt, locale) }), value: '' },
    {
      label: t('settings.newReference'),
      value: document.processedAt
        ? formatDate(document.processedAt, locale)
        : t('common.loading'),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ms-2">
          <Link href="/admin/references">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            {t('admin.references')}
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow={t('admin.references')}
        title={document.title}
        description={document.description}
        variant="plain"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={processingStateTone(document.processingState)} size="md">
              {PROCESSING_STATE_LABEL[document.processingState]}
            </Badge>
            <Badge variant={embeddingStateTone(document.embeddingState)} size="md">
              {EMBEDDING_STATE_LABEL[document.embeddingState]}
            </Badge>
            {document.quality ? (
              <Badge variant={qualityTone(document.quality) === 'success' ? 'success' : 'outline'} size="md">
                {QUALITY_LABEL[document.quality]}
              </Badge>
            ) : null}
            <Badge variant={document.enabled ? 'success' : 'warning'} size="md">
              {document.enabled ? t('admin.referenceRagEnabled') : t('admin.referenceExcludedFromRag')}
            </Badge>
          </div>
        }
      />

      {document.categories.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {document.categories.map((category) => (
            <Badge
              key={category}
              variant={category === 'literary_only' ? 'warning' : 'accent'}
              size="md"
            >
              {CATEGORY_LABEL[category as ReferenceCategory] ?? category}
            </Badge>
          ))}
        </div>
      ) : null}

      {!document.enabled && document.excludedReason ? (
        <Card variant="default" padding="md" className="border-warning/30 bg-warning-soft">
          <p className="text-small text-warning">
            {t('admin.referenceExcludedFromRag')} — {document.excludedReason}
          </p>
        </Card>
      ) : null}

      {document.embeddingState === 'PENDING' && document.chunkCount > 0 ? (
        <Card variant="default" padding="md" className="border-warning/30 bg-warning-soft">
          <p className="text-small text-warning">{t('admin.referenceVectorPending')}</p>
        </Card>
      ) : null}

      {document.processingError ? (
        <Card variant="default" padding="md" className="border-danger/35 bg-danger-soft">
          <p className="break-words text-small text-danger-strong">{document.processingError}</p>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <ReferenceActions documentId={document.id} enabled={document.enabled} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title={t('admin.references')}>
          <Card variant="default" padding="none" className="overflow-hidden">
            <dl className="divide-y divide-border">
              {metadataRows.map((row, index) => (
                <div key={`${row.label}-${index}`} className="flex items-baseline gap-4 px-4 py-3">
                  <dt className="min-w-0 flex-1 text-small text-muted">{row.label}</dt>
                  {row.value.length > 0 ? (
                    <dd className="break-words text-small font-medium text-foreground">
                      {row.value}
                    </dd>
                  ) : null}
                </div>
              ))}
            </dl>
          </Card>
        </Section>

        <Section title={t('interpretation.grounded', { count: stats.chunkCount })}>
          <Card variant="default" padding="none" className="overflow-hidden">
            <dl className="divide-y divide-border">
              <StatRow label={t('admin.references')} value={formatNumber(stats.documentCount, locale)} />
              <StatRow label={t('interpretation.sources')} value={formatNumber(stats.chunkCount, locale)} />
              <StatRow label={t('common.yes')} value={formatNumber(stats.readyDocuments, locale)} />
              <StatRow
                label={t('common.somethingWentWrong')}
                value={formatNumber(stats.failedDocuments, locale)}
              />
            </dl>
          </Card>

          {stats.embeddingModels.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.embeddingModels.map((model) => (
                <Badge key={model} variant="outline" size="md">
                  {model}
                </Badge>
              ))}
            </div>
          ) : null}
        </Section>
      </div>

      <Section
        title={t('interpretation.sources')}
        description={t('admin.aggregateOnly')}
      >
        {document.chunks.length > 0 ? (
          <Card variant="default" padding="none" className="overflow-hidden">
            <TableShell caption={t('interpretation.sources')} minWidth="68rem">
              <thead>
                <tr className="border-b border-border bg-surface-sunken">
                  <Th className="text-end">{t('common.back')}</Th>
                  <Th>{t('symbols.categories')}</Th>
                  <Th>{t('interpretation.summary')}</Th>
                  <Th className="text-end">{t('interpret.wordCount', { count: '' }).trim()}</Th>
                  <Th>{t('admin.viewContent')}</Th>
                  <Th>{t('admin.topSymbols')}</Th>
                  <Th>{t('common.more')}</Th>
                </tr>
              </thead>
              <tbody>
                {document.chunks.map((chunk) => (
                  <tr key={chunk.id} className="border-b border-border align-top last:border-0">
                    <Td className="text-end tabular-nums text-subtle">{chunk.ordinal}</Td>
                    <Td className="text-muted">{chunk.chapter ?? t('common.none')}</Td>
                    <Td className="text-muted">{chunk.section ?? t('common.none')}</Td>
                    <Td className="text-end tabular-nums">{formatNumber(chunk.tokenCount, locale)}</Td>
                    <Td className="max-w-md">
                      <p className="ruya-prose break-words text-muted">
                        {chunk.content.slice(0, EXCERPT_LENGTH)}
                        {chunk.content.length > EXCERPT_LENGTH ? '…' : ''}
                      </p>
                    </Td>
                    <Td>
                      <span className="flex flex-wrap gap-1">
                        {chunk.symbolSlugs.length > 0 ? (
                          chunk.symbolSlugs.slice(0, 6).map((slug) => (
                            <Badge key={slug} variant="accent">
                              {slug}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-subtle">{t('common.none')}</span>
                        )}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex flex-wrap gap-1">
                        {chunk.keywords.length > 0 ? (
                          chunk.keywords.slice(0, 6).map((keyword) => (
                            <Badge key={keyword} variant="outline">
                              {keyword}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-subtle">{t('common.none')}</span>
                        )}
                      </span>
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

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-4 px-4 py-3">
      <dt className="min-w-0 flex-1 text-small text-muted">{label}</dt>
      <dd className="text-small font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
