import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/services/auth/session';
import { exportAccount } from '@/services/users/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Data export endpoint.
 * The user is resolved from the session, so this can only ever export the
 * caller's own account.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const data = await exportAccount(user.id);
  if (!data) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const filename = `ruya-export-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'private, no-store',
    },
  });
}
