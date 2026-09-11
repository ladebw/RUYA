import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestUser, disconnect, prisma, resetDatabase } from '../helpers/db';
import { signInAs, signOut } from '../helpers/session';

import { createDreamWithEntities } from '@/services/dreams/service';
import {
  getAdminOverview,
  getAdminUserDetail,
  getAIStats,
  getDreamAnalytics,
  getSystemHealth,
  listAuditLogs,
  listUsers,
  setUserRole,
  setUserStatus,
  setUserTier,
  viewDreamContentAudited,
  getSubscriptionBreakdown,
} from '@/services/admin/service';
import {
  adminMergeSymbolsAction,
  adminDeleteReferenceAction,
  adminSaveSettingsAction,
  adminToggleFeatureFlagAction,
  adminUpdateUserAction,
  adminViewDreamContentAction,
  adminPruneSystemAction,
} from '@/features/admin/actions';
import { getFeatureFlags, getSetting, setFeatureFlag } from '@/services/admin/settings';
import { checkRateLimit } from '@/services/security/rate-limit';
import { deleteAccount, exportAccount } from '@/services/users/service';
import { hashPassword } from '@/services/auth/password';

beforeEach(async () => {
  await resetDatabase();
  signOut();
});

afterAll(async () => {
  await disconnect();
});

describe('admin authorization', () => {
  it('refuses admin actions when signed out', async () => {
    signOut();
    const result = await adminUpdateUserAction('someone', { tier: 'PLUS' });
    expect(result.ok).toBe(false);
  });

  it('refuses admin actions for a normal user', async () => {
    const user = await createTestUser({ email: 'normal@example.com', role: 'USER' });
    signInAs(user.id, 'USER');

    const result = await adminUpdateUserAction(user.id, { tier: 'PLUS' });
    expect(result.ok).toBe(false);

    const stillFree = await prisma.user.findUnique({
      where: { id: user.id },
      select: { tier: true },
    });
    expect(stillFree?.tier).toBe('FREE');
  });

  it('allows an administrator to change tier and status', async () => {
    const admin = await createTestUser({ email: 'admin@example.com', role: 'ADMIN' });
    const target = await createTestUser({ email: 'target@example.com' });

    signInAs(admin.id, 'ADMIN');

    expect((await adminUpdateUserAction(target.id, { tier: 'PLUS' })).ok).toBe(true);
    expect((await adminUpdateUserAction(target.id, { status: 'SUSPENDED' })).ok).toBe(true);

    const updated = await prisma.user.findUnique({
      where: { id: target.id },
      select: { tier: true, status: true },
    });

    expect(updated?.tier).toBe('PLUS');
    expect(updated?.status).toBe('SUSPENDED');
  });

  it('prevents an administrator from demoting themselves', async () => {
    const admin = await createTestUser({ email: 'admin2@example.com', role: 'ADMIN' });
    signInAs(admin.id, 'ADMIN');

    const result = await adminUpdateUserAction(admin.id, { role: 'USER' });
    expect(result.ok).toBe(false);

    const stillAdmin = await prisma.user.findUnique({
      where: { id: admin.id },
      select: { role: true },
    });
    expect(stillAdmin?.role).toBe('ADMIN');
  });

  it('refuses settings writes from a normal user', async () => {
    const user = await createTestUser({ email: 'normal2@example.com' });
    signInAs(user.id, 'USER');

    expect((await adminSaveSettingsAction({ freeMonthlyInterpretations: 999 })).ok).toBe(false);
    expect((await adminToggleFeatureFlagAction('share_cards', false)).ok).toBe(false);

    const value = await prisma.appSetting.findUnique({
      where: { key: 'freeMonthlyInterpretations' },
    });
    expect(value).toBeNull();
  });
});

describe('audit logging', () => {
  it('records every privileged change with the actor', async () => {
    const admin = await createTestUser({ email: 'admin3@example.com', role: 'ADMIN' });
    const target = await createTestUser({ email: 'target3@example.com' });

    await setUserTier(admin.id, target.id, 'PLUS');
    await setUserStatus(admin.id, target.id, 'SUSPENDED', { ip: '127.0.0.1', userAgent: 'vitest' });

    const logs = await listAuditLogs(20);

    expect(logs.length).toBeGreaterThanOrEqual(2);
    expect(logs.every((log) => log.actor?.id === admin.id)).toBe(true);
    expect(logs.map((log) => log.action)).toEqual(
      expect.arrayContaining(['user.tier_changed', 'user.suspended']),
    );
  });

  it('logs role changes', async () => {
    const admin = await createTestUser({ email: 'admin4@example.com', role: 'ADMIN' });
    const target = await createTestUser({ email: 'target4@example.com' });

    const result = await setUserRole(admin.id, target.id, 'ADMIN');
    expect(result.ok).toBe(true);

    const logs = await listAuditLogs(5);
    expect(logs.some((log) => log.action === 'user.role_changed')).toBe(true);
  });

  it('writes the audit entry before private dream content is returned', async () => {
    const admin = await createTestUser({ email: 'admin5@example.com', role: 'ADMIN' });
    const owner = await createTestUser({ email: 'owner5@example.com' });

    const { dream } = await createDreamWithEntities(owner.id, {
      title: 'Private',
      content: 'A very private dream about water and a locked door.',
    });

    const result = await viewDreamContentAudited(admin.id, dream.id, 'Reported content review');

    expect(result.ok).toBe(true);
    expect(result.dream?.content).toContain('very private dream');

    const logs = await listAuditLogs(5);
    const entry = logs.find((log) => log.action === 'dream.content_viewed');

    expect(entry).toBeTruthy();
    expect(entry?.targetId).toBe(dream.id);
    expect(entry?.actorId).toBe(admin.id);
    expect((entry?.metadata as { reason?: string } | null)?.reason).toBe('Reported content review');
  });

  it('requires a reason for audited content access', async () => {
    const admin = await createTestUser({ email: 'admin6@example.com', role: 'ADMIN' });
    const owner = await createTestUser({ email: 'owner6@example.com' });

    const { dream } = await createDreamWithEntities(owner.id, { content: 'A private dream.' });

    signInAs(admin.id, 'ADMIN');
    const tooShort = await adminViewDreamContentAction(dream.id, 'because');
    expect(tooShort.ok).toBe(false);
    expect(tooShort.content).toBeUndefined();

    const valid = await adminViewDreamContentAction(dream.id, 'Content reported by the user');
    expect(valid.ok).toBe(true);
    expect(valid.content).toContain('private dream');
  });

  it('refuses audited content access to a normal user and writes no log', async () => {
    const user = await createTestUser({ email: 'normal3@example.com' });
    const owner = await createTestUser({ email: 'owner7@example.com' });

    const { dream } = await createDreamWithEntities(owner.id, { content: 'A private dream.' });

    signInAs(user.id, 'USER');
    const result = await adminViewDreamContentAction(dream.id, 'I want to read it anyway');

    expect(result.ok).toBe(false);
    expect(result.content).toBeUndefined();
    expect(await listAuditLogs(5)).toHaveLength(0);
  });
});

describe('admin dashboards', () => {
  it('reports aggregate metrics without any dream text', async () => {
    const user = await createTestUser({ email: 'metrics@example.com' });
    await createDreamWithEntities(user.id, {
      content: 'A secret dream about a hidden staircase.',
    });

    const overview = await getAdminOverview();

    expect(overview.totalUsers).toBeGreaterThan(0);
    expect(overview.totalDreams).toBeGreaterThan(0);
    expect(JSON.stringify(overview)).not.toContain('hidden staircase');
  });

  it('produces dream analytics as aggregates only', async () => {
    const user = await createTestUser({ email: 'analytics@example.com' });
    await createDreamWithEntities(user.id, {
      content: 'A confidential dream about an ocean and a snake.',
    });

    const analytics = await getDreamAnalytics(30);

    expect(analytics.topSymbols.length).toBeGreaterThan(0);
    expect(analytics.averageWordCount).toBeGreaterThan(0);
    expect(JSON.stringify(analytics)).not.toContain('confidential');
  });

  it('reports AI usage statistics', async () => {
    const user = await createTestUser({ email: 'aistats@example.com' });

    await prisma.aIRequest.create({
      data: {
        userId: user.id,
        provider: 'MOCK',
        model: 'ruya-local-synthesis',
        inputTokens: 100,
        outputTokens: 200,
        latencyMs: 42,
        status: 'SUCCESS',
        estimatedCostUsd: 0.001,
      },
    });

    const stats = await getAIStats(30);

    expect(stats.totals.requests).toBe(1);
    expect(stats.totals.inputTokens).toBe(100);
    expect(stats.totals.outputTokens).toBe(200);
    expect(stats.byProviderModel[0]?.averageLatencyMs).toBe(42);
  });

  it('lists users with counts and supports filtering', async () => {
    await createTestUser({ email: 'filter-free@example.com', tier: 'FREE' });
    await createTestUser({ email: 'filter-plus@example.com', tier: 'PLUS' });

    const plusOnly = await listUsers({ tier: 'PLUS' });
    expect(plusOnly.total).toBe(1);
    expect(plusOnly.users[0]?.email).toBe('filter-plus@example.com');

    const searched = await listUsers({ search: 'filter-free' });
    expect(searched.total).toBe(1);
  });

  it('returns a user detail view without exposing the password hash', async () => {
    const user = await createTestUser({ email: 'detail@example.com' });
    const detail = await getAdminUserDetail(user.id);

    expect(detail).not.toBeNull();
    expect(JSON.stringify(detail)).not.toContain('$2b$');
  });

  it('breaks subscriptions down by tier and status', async () => {
    await createTestUser({ email: 'sub-free@example.com', tier: 'FREE' });
    await createTestUser({ email: 'sub-plus@example.com', tier: 'PLUS' });

    const breakdown = await getSubscriptionBreakdown();
    const tiers = breakdown.byTier.map((row) => row.tier);

    expect(tiers).toContain('FREE');
    expect(tiers).toContain('PLUS');
  });

  it('reports system health', async () => {
    const health = await getSystemHealth();
    expect(health.counts.users).toBeGreaterThanOrEqual(0);
    expect(health.nodeVersion).toMatch(/^v/);
    expect(health.environment).toBe('test');
  });
});

describe('feature flags and settings', () => {
  it('toggles a flag and persists it', async () => {
    await setFeatureFlag('share_cards', false, 'Shareable dream card generation');

    const flags = await getFeatureFlags();
    expect(flags.find((flag) => flag.key === 'share_cards')?.enabled).toBe(false);

    await setFeatureFlag('share_cards', true);
    const restored = await getFeatureFlags();
    expect(restored.find((flag) => flag.key === 'share_cards')?.enabled).toBe(true);
  });

  it('returns documented defaults before anything is stored', async () => {
    expect(await getSetting('freeMonthlyInterpretations')).toBe(5);
    expect(await getSetting('maintenanceMode')).toBe(false);
    expect(await getSetting('registrationEnabled')).toBe(true);
  });
});

describe('account data controls', () => {
  it('exports only the requesting account', async () => {
    const user = await createTestUser({ email: 'export@example.com' });
    await createDreamWithEntities(user.id, { content: 'A dream I want to export.' });
    await prisma.journalEntry.create({
      data: { userId: user.id, title: 'Note', content: 'A private note.' },
    });

    const payload = await exportAccount(user.id);

    expect(payload).not.toBeNull();
    expect(payload?.dreams).toHaveLength(1);
    expect(payload?.journalEntries).toHaveLength(1);
    expect(JSON.stringify(payload)).not.toContain('passwordHash');
  });

  it('requires the exact confirmation phrase to delete an account', async () => {
    const user = await createTestUser({ email: 'delete@example.com' });
    await createDreamWithEntities(user.id, { content: 'A dream about to be deleted.' });

    expect((await deleteAccount(user.id, 'yes')).ok).toBe(false);
    expect((await deleteAccount(user.id, 'remove')).ok).toBe(false);
    expect((await deleteAccount(user.id, '')).ok).toBe(false);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);

    // The phrase is matched case-insensitively on purpose: it is a deliberate
    // confirmation, not a password.
    expect((await deleteAccount(user.id, 'delete')).ok).toBe(true);
  });

  it('deletes the account and everything it owns', async () => {
    const user = await createTestUser({ email: 'delete2@example.com' });
    const { dream } = await createDreamWithEntities(user.id, {
      content: 'A dream about water and a door.',
    });
    await prisma.journalEntry.create({
      data: { userId: user.id, title: 'Note', content: 'Private.' },
    });
    await prisma.prediction.create({
      data: {
        userId: user.id,
        statement: 'Something specific will happen.',
        category: 'general',
        confidence: 50,
        targetDate: new Date(Date.now() + 86_400_000),
      },
    });

    const result = await deleteAccount(user.id, 'DELETE');
    expect(result.ok).toBe(true);

    const [users, dreams, symbols, entries, predictions] = await Promise.all([
      prisma.user.count({ where: { id: user.id } }),
      prisma.dream.count({ where: { id: dream.id } }),
      prisma.dreamSymbol.count({ where: { dreamId: dream.id } }),
      prisma.journalEntry.count({ where: { userId: user.id } }),
      prisma.prediction.count({ where: { userId: user.id } }),
    ]);

    expect(users + dreams + symbols + entries + predictions).toBe(0);
  });

  it('anonymises analytics events when an account is deleted', async () => {
    const user = await createTestUser({ email: 'delete3@example.com' });
    await prisma.analyticsEvent.create({
      data: { name: 'dream_created', userId: user.id },
    });

    await deleteAccount(user.id, 'DELETE');

    const event = await prisma.analyticsEvent.findFirst({ where: { name: 'dream_created' } });
    expect(event).not.toBeNull();
    expect(event?.userId).toBeNull();
  });
});

describe('rate limiting', () => {
  it('allows up to the limit and then blocks within the window', async () => {
    const key = `test:${Math.random().toString(36).slice(2)}`;

    for (let index = 0; index < 3; index += 1) {
      const result = await checkRateLimit({ key, limit: 3, windowMs: 60_000 });
      expect(result.allowed).toBe(true);
    }

    const blocked = await checkRateLimit({ key, limit: 3, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it('starts a fresh window after expiry', async () => {
    const key = `test-expiry:${Math.random().toString(36).slice(2)}`;

    await checkRateLimit({ key, limit: 1, windowMs: 1 });
    await new Promise((resolve) => setTimeout(resolve, 10));

    const result = await checkRateLimit({ key, limit: 1, windowMs: 60_000 });
    expect(result.allowed).toBe(true);
  });

  it('prunes expired buckets', async () => {
    const admin = await createTestUser({ email: 'prune-admin@example.com', role: 'ADMIN' });
    signInAs(admin.id, 'ADMIN');

    await checkRateLimit({ key: 'prunable', limit: 5, windowMs: 1 });
    await new Promise((resolve) => setTimeout(resolve, 10));

    const result = await adminPruneSystemAction();
    expect(result.ok).toBe(true);
  });
});

describe('symbol administration', () => {
  it('merges duplicate symbols and moves their references', async () => {
    const admin = await createTestUser({ email: 'symbol-admin@example.com', role: 'ADMIN' });
    const owner = await createTestUser({ email: 'symbol-owner@example.com' });

    const source = await prisma.symbol.create({
      data: {
        slug: 'serpent-duplicate',
        canonicalName: 'Serpent duplicate',
        description: 'A duplicate entry.',
        category: 'ANIMALS',
      },
      select: { id: true },
    });

    const target = await prisma.symbol.create({
      data: {
        slug: 'snake-target',
        canonicalName: 'Snake target',
        description: 'The survivor.',
        category: 'ANIMALS',
      },
      select: { id: true },
    });

    const { dream } = await createDreamWithEntities(owner.id, {
      content: 'A snake in the garden.',
    });

    await prisma.dreamSymbol.updateMany({
      where: { dreamId: dream.id, symbolId: null },
      data: { symbolId: source.id },
    });

    signInAs(admin.id, 'ADMIN');
    const result = await adminMergeSymbolsAction(source.id, target.id);

    expect(result.ok).toBe(true);
    expect(await prisma.symbol.count({ where: { id: source.id } })).toBe(0);
    expect(await prisma.dreamSymbol.count({ where: { symbolId: target.id } })).toBeGreaterThan(0);
  });

  it('refuses a symbol merge from a normal user', async () => {
    const user = await createTestUser({ email: 'symbol-user@example.com' });
    signInAs(user.id, 'USER');

    const a = await prisma.symbol.create({
      data: { slug: 'a-sym', canonicalName: 'A', description: 'x', category: 'OTHER' },
      select: { id: true },
    });
    const b = await prisma.symbol.create({
      data: { slug: 'b-sym', canonicalName: 'B', description: 'y', category: 'OTHER' },
      select: { id: true },
    });

    expect((await adminMergeSymbolsAction(a.id, b.id)).ok).toBe(false);
    expect(await prisma.symbol.count()).toBe(2);
  });
});

describe('reference administration', () => {
  it('refuses to delete a reference as a normal user', async () => {
    const user = await createTestUser({ email: 'ref-user@example.com' });
    signInAs(user.id, 'USER');

    const document = await prisma.referenceDocument.create({
      data: {
        title: 'Test document',
        author: 'Tester',
        tradition: 'GENERAL',
        copyrightStatus: 'ORIGINAL_SUMMARY',
        description: 'Test.',
      },
      select: { id: true },
    });

    expect((await adminDeleteReferenceAction(document.id)).ok).toBe(false);
    expect(await prisma.referenceDocument.count({ where: { id: document.id } })).toBe(1);
  });
});

describe('password hashing in admin flows', () => {
  it('stores only a hash for administrator-created accounts', async () => {
    const hash = await hashPassword('a-strong-admin-password-7');
    const user = await prisma.user.create({
      data: { name: 'Admin', email: 'created-admin@example.com', passwordHash: hash, role: 'ADMIN' },
      select: { passwordHash: true },
    });

    expect(user.passwordHash).not.toContain('a-strong-admin-password-7');
  });
});

