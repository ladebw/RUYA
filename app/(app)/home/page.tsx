import { redirect } from 'next/navigation';

import { requireUser } from '@/services/auth/session';

/**
 * Home is retired.
 *
 * The input is RUYA's front door now, so the discovery screen that used to live
 * here is no longer part of the product. The route is kept as a permanent
 * redirect rather than deleted so that bookmarks, installed-PWA start URLs and
 * anything already shared continue to land somewhere real instead of on a 404.
 *
 * Nothing links here any more; `requireUser` is called first so that a signed
 * out visitor is sent to sign in and then on to the right place, rather than
 * being bounced straight through.
 */
export default async function RetiredHomePage() {
  await requireUser('/interpret');
  redirect('/interpret');
}
