'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { SubscriptionTier } from '@prisma/client';

import {
  adminReferenceSchema,
  adminSymbolMeaningSchema,
  adminSymbolSchema,
  adminUserUpdateSchema,
  fieldErrors,
} from '@/lib/validation/schemas';
import { getCurrentUser } from '@/services/auth/session';
import {
  getAdminUserDetail,
  logAdminAction,
  setUserRole,
  setUserStatus,
  setUserTier,
  viewDreamContentAudited,
} from '@/services/admin/service';
import { setFeatureFlag, setSettings, type SettingKey } from '@/services/admin/settings';
import { deleteSymbol, mergeSymbols, upsertSymbol, upsertSymbolMeaning } from '@/services/symbols/service';
import { ingestDocument } from '@/services/rag/ingest';
import { pruneRateLimits } from '@/services/security/rate-limit';
import { pruneExpiredTokens } from '@/services/auth/tokens';
import { prisma } from '@/db/client';
import type { FormState } from '@/features/auth/form-state';
import type { SymbolCategory, Tradition } from '@prisma/client';

async function requireAdminActor() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

async function auditContext() {
  const store = await headers();
  return {
    ip: store.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    userAgent: store.get('user-agent') ?? null,
  };
}

export async function adminUpdateUserAction(
  targetId: string,
  input: Record<string, unknown>,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const parsed = adminUserUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const context = await auditContext();

  if (parsed.data.status) {
    await setUserStatus(actor.id, targetId, parsed.data.status, context);
  }

  if (parsed.data.tier) {
    await setUserTier(actor.id, targetId, parsed.data.tier as SubscriptionTier, context);
  }

  if (parsed.data.role) {
    const result = await setUserRole(actor.id, targetId, parsed.data.role, context);
    if (!result.ok) {
      return {
        ok: false,
        error: result.reason === 'self_demotion' ? 'errors.forbiddenBody' : 'common.somethingWentWrong',
      };
    }
  }

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${targetId}`);
  return { ok: true };
}

export async function adminViewUserAction(userId: string) {
  const actor = await requireAdminActor();
  if (!actor) return null;
  return getAdminUserDetail(userId);
}

/**
 * Audited read of a single dream's text.
 * The audit entry is written before the content is returned.
 */
export async function adminViewDreamContentAction(
  dreamId: string,
  reason: string,
): Promise<FormState & { content?: string; title?: string }> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  if (reason.trim().length < 8) {
    return { ok: false, fieldErrors: { reason: 'admin.auditReason' } };
  }

  const context = await auditContext();
  const result = await viewDreamContentAudited(actor.id, dreamId, reason.trim(), context);

  if (!result.ok || !result.dream) return { ok: false, error: 'common.somethingWentWrong' };

  revalidatePath('/admin/dreams');
  return { ok: true, content: result.dream.content, title: result.dream.title };
}

export async function adminSaveSettingsAction(
  values: Partial<Record<SettingKey, unknown>>,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  await setSettings(values);

  const context = await auditContext();
  await logAdminAction(actor.id, 'settings.updated', 'AppSetting', null, values, context);

  revalidatePath('/admin/settings');
  return { ok: true };
}

export async function adminToggleFeatureFlagAction(
  key: string,
  enabled: boolean,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  await setFeatureFlag(key, enabled);

  const context = await auditContext();
  await logAdminAction(actor.id, 'feature_flag.toggled', 'FeatureFlag', key, { enabled }, context);

  revalidatePath('/admin/settings');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// References
// ---------------------------------------------------------------------------

export async function adminCreateReferenceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState & { documentId?: string }> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const parsed = adminReferenceSchema.safeParse({
    title: formData.get('title'),
    author: formData.get('author'),
    publicationYear: formData.get('publicationYear')
      ? Number(formData.get('publicationYear'))
      : null,
    tradition: formData.get('tradition'),
    language: formData.get('language') ?? 'en',
    copyrightStatus: formData.get('copyrightStatus'),
    license: formData.get('license') ?? undefined,
    source: formData.get('source') ?? undefined,
    description: formData.get('description'),
    enabled: formData.get('enabled') === 'on',
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const document = await prisma.referenceDocument.create({
    data: {
      title: parsed.data.title,
      author: parsed.data.author,
      publicationYear: parsed.data.publicationYear ?? null,
      tradition: parsed.data.tradition as Tradition,
      language: parsed.data.language,
      copyrightStatus: parsed.data.copyrightStatus,
      license: parsed.data.license ?? null,
      source: parsed.data.source ?? null,
      description: parsed.data.description,
      enabled: parsed.data.enabled,
      uploadedById: actor.id,
      processingState: 'UPLOADED',
    },
    select: { id: true },
  });

  const text = String(formData.get('text') ?? '').trim();

  if (text.length > 0) {
    await ingestDocument(document.id, { text });
  }

  const context = await auditContext();
  await logAdminAction(
    actor.id,
    'reference.created',
    'ReferenceDocument',
    document.id,
    { title: parsed.data.title, ingested: text.length > 0 },
    context,
  );

  revalidatePath('/admin/references');
  return { ok: true, documentId: document.id };
}

export async function adminIngestReferenceAction(
  documentId: string,
  text?: string,
): Promise<FormState & { chunkCount?: number; state?: string }> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const document = await prisma.referenceDocument.findUnique({
    where: { id: documentId },
    select: { id: true },
  });
  if (!document) return { ok: false, error: 'common.somethingWentWrong' };

  // Re-index from stored chunks when no new text is supplied.
  const source =
    text ??
    (
      await prisma.referenceChunk.findMany({
        where: { documentId },
        orderBy: { ordinal: 'asc' },
        select: { content: true },
      })
    )
      .map((chunk) => chunk.content)
      .join('\n\n');

  if (!source.trim()) {
    return { ok: false, error: 'common.somethingWentWrong' };
  }

  const result = await ingestDocument(documentId, { text: source });

  const context = await auditContext();
  await logAdminAction(
    actor.id,
    'reference.reindexed',
    'ReferenceDocument',
    documentId,
    { state: result.state, chunkCount: result.chunkCount },
    context,
  );

  revalidatePath('/admin/references');
  revalidatePath(`/admin/references/${documentId}`);
  return { ok: result.state === 'READY', chunkCount: result.chunkCount, state: result.state };
}

export async function adminToggleReferenceAction(
  documentId: string,
  enabled: boolean,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  await prisma.referenceDocument.update({ where: { id: documentId }, data: { enabled } });

  const context = await auditContext();
  await logAdminAction(actor.id, 'reference.toggled', 'ReferenceDocument', documentId, { enabled }, context);

  revalidatePath('/admin/references');
  return { ok: true };
}

export async function adminDeleteReferenceAction(documentId: string): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  await prisma.referenceDocument.delete({ where: { id: documentId } });

  const context = await auditContext();
  await logAdminAction(actor.id, 'reference.deleted', 'ReferenceDocument', documentId, null, context);

  revalidatePath('/admin/references');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Symbols
// ---------------------------------------------------------------------------

export async function adminSaveSymbolAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const parsed = adminSymbolSchema.safeParse({
    slug: formData.get('slug'),
    canonicalName: formData.get('canonicalName'),
    description: formData.get('description'),
    category: formData.get('category'),
    aliases: String(formData.get('aliases') ?? '')
      .split(',')
      .map((alias) => alias.trim())
      .filter(Boolean),
    languages: ['en'],
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const symbolId = await upsertSymbol({
    slug: parsed.data.slug,
    canonicalName: parsed.data.canonicalName,
    description: parsed.data.description,
    category: parsed.data.category as SymbolCategory,
    aliases: parsed.data.aliases,
    languages: parsed.data.languages,
  });

  const meaningText = String(formData.get('meaning') ?? '').trim();
  if (meaningText.length > 0) {
    await upsertSymbolMeaning({
      symbolId,
      tradition: (String(formData.get('tradition') ?? 'GENERAL') as Tradition),
      locale: 'en',
      meaning: meaningText,
      positiveThemes: [],
      negativeThemes: [],
      contextRules: [],
      referenceIds: [],
    });
  }

  const context = await auditContext();
  await logAdminAction(actor.id, 'symbol.saved', 'Symbol', symbolId, { slug: parsed.data.slug }, context);

  revalidatePath('/admin/symbols');
  revalidatePath('/symbols');
  return { ok: true };
}

export async function adminSaveSymbolMeaningAction(
  symbolId: string,
  input: Record<string, unknown>,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const parsed = adminSymbolMeaningSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), error: 'auth.errors.generic' };
  }

  const meaningId = await upsertSymbolMeaning({
    symbolId,
    tradition: parsed.data.tradition as Tradition,
    locale: parsed.data.locale,
    meaning: parsed.data.meaning,
    positiveThemes: parsed.data.positiveThemes,
    negativeThemes: parsed.data.negativeThemes,
    contextRules: parsed.data.contextRules,
    referenceIds: parsed.data.referenceIds,
  });

  const context = await auditContext();
  await logAdminAction(actor.id, 'symbol.meaning_saved', 'SymbolMeaning', meaningId, { symbolId }, context);

  revalidatePath('/admin/symbols');
  revalidatePath('/symbols');
  return { ok: true };
}

export async function adminMergeSymbolsAction(
  sourceId: string,
  targetId: string,
): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };
  if (sourceId === targetId) return { ok: false, error: 'auth.errors.generic' };

  await mergeSymbols(sourceId, targetId);

  const context = await auditContext();
  await logAdminAction(actor.id, 'symbol.merged', 'Symbol', targetId, { sourceId }, context);

  revalidatePath('/admin/symbols');
  revalidatePath('/symbols');
  return { ok: true };
}

export async function adminDeleteSymbolAction(symbolId: string): Promise<FormState> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  await deleteSymbol(symbolId);

  const context = await auditContext();
  await logAdminAction(actor.id, 'symbol.deleted', 'Symbol', symbolId, null, context);

  revalidatePath('/admin/symbols');
  revalidatePath('/symbols');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// System
// ---------------------------------------------------------------------------

export async function adminPruneSystemAction(): Promise<FormState & { removed?: number }> {
  const actor = await requireAdminActor();
  if (!actor) return { ok: false, error: 'errors.forbiddenTitle' };

  const [rateLimits, tokens] = await Promise.all([pruneRateLimits(), pruneExpiredTokens()]);

  const context = await auditContext();
  await logAdminAction(
    actor.id,
    'system.pruned',
    'System',
    null,
    { rateLimits, tokens },
    context,
  );

  revalidatePath('/admin/system');
  return { ok: true, removed: rateLimits + tokens };
}
