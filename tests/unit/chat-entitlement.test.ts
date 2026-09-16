import { describe, expect, it } from 'vitest';

import { checkChatEntitlement } from '@/services/usage/service';

/**
 * The conversation gate.
 *
 * Chat is planned as a paid capability behind a single entitlement check. Until
 * billing exists the check allows everyone so the experience can be built and
 * tested, and these tests pin the shape of the seam rather than the outcome:
 * when payments land, the assertions that matter are that the gate is still one
 * function returning an explicit reason, and that nothing else decides.
 */
describe('chat entitlement', () => {
  it('answers with an explicit allow and a reason', async () => {
    const entitlement = await checkChatEntitlement('user_test');

    expect(entitlement.allowed).toBe(true);
    expect(['development', 'entitled', 'not_entitled']).toContain(entitlement.reason);
  });

  it('is currently permissive so the conversation can be tested end to end', async () => {
    const entitlement = await checkChatEntitlement('user_test');
    expect(entitlement.reason).toBe('development');
  });

  it('does not decide from the subscription tier', async () => {
    // Inferring a paid state from `tier` before billing exists would be a fake
    // gate. The signature takes only an id, so a tier cannot leak into it.
    expect(checkChatEntitlement).toHaveLength(1);
  });
});
