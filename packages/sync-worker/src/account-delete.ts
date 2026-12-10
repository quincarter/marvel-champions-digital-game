/**
 * The middle of deleting an account (GitHub issues #1159, #1426), shared by `DELETE /auth/account`, a Clerk sign-in that
 * finds its account half-deleted, and the Account object's alarm: remove the account's sync space, delete its Clerk
 * users, then drop the identity mappings. Every step is safe to repeat. The caller then clears the account object
 * itself (the last step), so a failure here leaves the account `deleting` and retryable.
 */

import type { DeletePlan } from "./account.js";
import type { DurableObjectNamespaceLike, Env } from "./env.js";

export type RemoveResult = "ok" | "upstream" | "server";

const stubFor = (namespace: DurableObjectNamespaceLike, name: string) => namespace.get(namespace.idFromName(name));

/** Deleting needs Clerk's Backend API key: without it the route refuses before it starts. */
export const clerkSecretOf = (env: Env): string => (env.CLERK_SECRET_KEY ?? "").trim();

export async function removeAccountData(
  env: Env,
  fetchFn: typeof fetch,
  plan: DeletePlan,
  now: number,
): Promise<RemoveResult> {
  try {
    // A space that never existed or is already gone answers 404, which is as good as wiped. A sync that was already
    // in flight can still recreate an empty space after this wipe; nothing points at it any more, so its idle TTL
    // removes it.
    const wiped = await stubFor(env.SYNC_SPACE, plan.spaceId).fetch(
      new Request("https://space/wipe", {
        method: "POST",
        headers: { Authorization: `Bearer ${plan.spaceToken}`, "X-Now": String(now) },
      }),
    );
    if (!wiped.ok && wiped.status !== 404) return "server";

    const secret = clerkSecretOf(env);
    // Without the secret the Clerk user cannot be deleted, so the account must not finish deleting (the player could
    // sign in again and find nothing behind it): stay `deleting` until the secret is set.
    if (!secret) return "upstream";
    for (const identity of plan.identities) {
      // Only `clerk:<user id>` identities have a Clerk user to delete.
      const userId = /^clerk:([A-Za-z0-9_-]{1,128})$/.exec(identity)?.[1];
      if (!userId) continue;
      let status: number;
      try {
        const answer = await fetchFn(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${secret}` },
        });
        status = answer.status;
        await answer.body?.cancel();
      } catch {
        return "upstream";
      }
      // 404: Clerk no longer knows the user (an earlier try got that far, or the player deleted it themselves).
      if (!(status >= 200 && status < 300) && status !== 404) return "upstream";
    }

    for (const identity of plan.identities) {
      const forgotten = await stubFor(env.ACCOUNT_DIRECTORY!, identity).fetch(
        new Request("https://directory/forget", { method: "POST", headers: { "X-Account-Id": plan.accountId } }),
      );
      if (!forgotten.ok) return "server";
    }
    return "ok";
  } catch {
    return "server";
  }
}
