import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/services/auth/session';
import { unifiedSearch } from '@/services/search/service';
import { checkRateLimit } from '@/services/security/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Unified search endpoint.
 *
 * Dreams are scoped to the authenticated session's user id — the query string
 * carries only the search term, never an owner identifier.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = url.searchParams.get('q') ?? '';

  const limit = await checkRateLimit({
    key: `search:${user.id}`,
    limit: 120,
    windowMs: 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const results = await unifiedSearch(user.id, query);

  return NextResponse.json(results, {
    headers: { 'cache-control': 'private, no-store' },
  });
}
