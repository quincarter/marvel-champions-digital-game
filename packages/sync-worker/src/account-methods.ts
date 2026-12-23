/**
 * An account's sign-in methods (GitHub issue #1159): Clerk owns them, we hold `clerk:<user id>` identities, and these
 * functions read and remove them through Clerk's Backend API with CLERK_SECRET_KEY. Shapes follow Clerk's published
 * Backend API OpenAPI (GET /v1/users/{id}, DELETE /v1/users/{id}/external_accounts/{id}, DELETE
 * /v1/email_addresses/{id}) and are parsed defensively: what is not understood is left out, or counted against a
 * removal. Nothing here logs.
 *
 * Removing must leave at least one other verified method that works on its own. Clerk does not document what happens
 * to an email linked to a Google or Discord account when that account is removed, so such an email is not removable
 * and does not count as another way in for the account it is linked to. Passkeys, passwords and phone numbers are not
 * read, so they never make a removal allowed.
 *
 * A removal Clerk may or may not have carried out (a timeout, a dropped connection, a 5xx) can still land later, so
 * the Account object remembers the method for a few minutes (and after a removal that did happen, in case a read is
 * stale): a remembered method is not another way in. Removing it again stays allowed.
 */

import { isMethodId, type AccountMethod, type AccountMethodKind } from "./account-protocol.js";

/** A hung Clerk call must not hold an account's removal queue for long. */
const CLERK_TIMEOUT_MS = 10_000;

interface Method {
  readonly id: string;
  readonly kind: AccountMethodKind;
  readonly label: string;
  readonly verified: boolean;
  /** A second id Clerk's delete may take instead of `id` (an external account's plain `id`). */
  readonly otherId?: string;
  /** Email only: the ids of the external accounts on the user that it is linked to. */
  readonly linkedTo: readonly string[];
}

interface ClerkUser {
  readonly userId: string;
  readonly methods: readonly Method[];
}

const objectOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const objectsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.map(objectOf).filter((item) => item !== null) : [];

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

const isVerified = (item: Record<string, unknown>): boolean => objectOf(item.verification)?.status === "verified";

const providerKind = (provider: string): AccountMethodKind => {
  const name = provider.replace(/^oauth_/, "");
  return name === "google" || name === "discord" ? name : "other";
};

function parseUser(userId: string, body: Record<string, unknown>): ClerkUser {
  const externals = objectsOf(body.external_accounts).flatMap((item) => {
    // `external_account_id` (`eac_...`) is the one Clerk's delete takes when it is there.
    const id = isMethodId(item.external_account_id) ? item.external_account_id : item.id;
    if (!isMethodId(id)) return [];
    const provider = textOf(item.provider);
    const otherId = isMethodId(item.id) && item.id !== id ? item.id : undefined;
    const method: Method = {
      id,
      ...(otherId ? { otherId } : {}),
      kind: providerKind(provider),
      label: textOf(item.email_address) || textOf(item.username),
      verified: isVerified(item),
      linkedTo: [],
    };
    // `linked_to` may name any of the three ids.
    return [
      {
        method,
        names: [id, textOf(item.id), textOf(item.identification_id)].filter(Boolean),
        provider: provider.replace(/^oauth_/, ""),
      },
    ];
  });
  const everyExternal = externals.map((external) => external.method.id);

  const linksOf = (raw: unknown): string[] => {
    if (raw === undefined || raw === null) return [];
    // A shape we don't know: count the email as tied to every external account.
    if (!Array.isArray(raw) || raw.some((link) => objectOf(link) === null)) return everyExternal;
    return objectsOf(raw).flatMap((link) => {
      const named = externals.filter((external) => external.names.includes(textOf(link.id)));
      // An id that matches no external account: fall back to the provider in `type`.
      const provider = textOf(link.type).replace(/^oauth_/, "");
      const matched = named.length > 0 ? named : externals.filter((external) => external.provider === provider);
      return matched.map((external) => external.method.id);
    });
  };

  const emails = objectsOf(body.email_addresses).flatMap((item): Method[] => {
    if (!isMethodId(item.id)) return [];
    return [
      {
        id: item.id,
        kind: "email",
        label: textOf(item.email_address),
        verified: isVerified(item),
        linkedTo: linksOf(item.linked_to),
      },
    ];
  });
  return { userId, methods: [...externals.map((external) => external.method), ...emails] };
}

/** `pending`: methods that may be gone at any moment; neither they nor an email linked to one is a way in. */
function hasAnotherWayIn(user: ClerkUser, method: Method, pending: ReadonlySet<string>): boolean {
  return user.methods.some(
    (other) =>
      other !== method &&
      other.verified &&
      // Only the ways in the game offers: another provider may be switched off for sign-in.
      other.kind !== "other" &&
      !pending.has(other.id) &&
      !other.linkedTo.some((id) => id === method.id || pending.has(id)),
  );
}

const removable = (user: ClerkUser, method: Method, pending: ReadonlySet<string>): boolean =>
  method.linkedTo.length === 0 && hasAnotherWayIn(user, method, pending);

const listed = (users: readonly ClerkUser[], pending: ReadonlySet<string>): AccountMethod[] =>
  users.flatMap((user) =>
    user.methods
      .filter((method) => method.verified)
      .map((method) => ({
        id: method.id,
        kind: method.kind,
        label: method.label,
        removable: removable(user, method, pending),
      })),
  );

const userIdsOf = (identities: readonly string[]): string[] =>
  identities.flatMap((identity) => /^clerk:([A-Za-z0-9_-]{1,128})$/.exec(identity)?.[1] ?? []);

async function clerkFetch(fetchFn: typeof fetch, secret: string, method: string, path: string): Promise<Response> {
  return await fetchFn(`https://api.clerk.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(CLERK_TIMEOUT_MS),
  });
}

/** The user's methods; no methods for a user Clerk no longer knows; null when Clerk cannot be read. */
async function readUser(fetchFn: typeof fetch, secret: string, userId: string): Promise<ClerkUser | null> {
  try {
    const answer = await clerkFetch(fetchFn, secret, "GET", `/users/${encodeURIComponent(userId)}`);
    if (!answer.ok) {
      await answer.body?.cancel();
      return answer.status === 404 ? { userId, methods: [] } : null;
    }
    const body = objectOf(await answer.json());
    return body ? parseUser(userId, body) : null;
  } catch {
    return null;
  }
}

async function readUsers(
  fetchFn: typeof fetch,
  secret: string,
  identities: readonly string[],
): Promise<ClerkUser[] | null> {
  const users: ClerkUser[] = [];
  for (const userId of userIdsOf(identities)) {
    const user = await readUser(fetchFn, secret, userId);
    if (!user) return null;
    users.push(user);
  }
  return users;
}

/** The verified methods of the account's Clerk users; null when Clerk cannot be read. */
export async function listMethods(
  fetchFn: typeof fetch,
  secret: string,
  identities: readonly string[],
  pending: ReadonlySet<string>,
): Promise<AccountMethod[] | null> {
  const users = await readUsers(fetchFn, secret, identities);
  return users ? listed(users, pending) : null;
}

export type RemoveMethodResult =
  | { readonly ok: true; readonly methods: AccountMethod[] }
  | {
      readonly ok: false;
      readonly reason: "not-found" | "linked-email" | "last-method" | "method-refused" | "upstream";
    };

/** The Account object's memory of removals that may still be landing at Clerk. */
export interface PendingRemovals {
  readonly ids: ReadonlySet<string>;
  /** Called before the delete is sent, so it survives a restart part-way. */
  remember(id: string): Promise<void>;
  /** Clerk certainly did not remove it. */
  forget(id: string): Promise<void>;
}

/**
 * Removes one method, judged on what Clerk says now. The caller runs one of these at a time per account (see the
 * Account object), or two removals could each count the other's method as the one left over.
 */
export async function removeMethod(
  fetchFn: typeof fetch,
  secret: string,
  identities: readonly string[],
  methodId: string,
  pending: PendingRemovals,
): Promise<RemoveMethodResult> {
  const users = await readUsers(fetchFn, secret, identities);
  if (!users) return { ok: false, reason: "upstream" };
  const user = users.find((u) => u.methods.some((m) => m.id === methodId && m.verified));
  const method = user?.methods.find((m) => m.id === methodId && m.verified);
  if (!user || !method) return { ok: false, reason: "not-found" };
  if (method.linkedTo.length > 0) return { ok: false, reason: "linked-email" };
  if (!hasAnotherWayIn(user, method, pending.ids)) return { ok: false, reason: "last-method" };

  // An earlier try of this one may still be landing: then a refusal now says nothing about that one.
  const already = pending.ids.has(methodId);
  await pending.remember(methodId);
  const notRemoved = async (reason: "method-refused" | "upstream"): Promise<RemoveMethodResult> => {
    if (!already) await pending.forget(methodId);
    return { ok: false, reason };
  };

  const paths =
    method.kind === "email"
      ? [`/email_addresses/${encodeURIComponent(method.id)}`]
      : [method.id, ...(method.otherId ? [method.otherId] : [])].map(
          (id) => `/users/${encodeURIComponent(user.userId)}/external_accounts/${encodeURIComponent(id)}`,
        );
  let status = 404;
  for (const path of paths) {
    try {
      const answer = await clerkFetch(fetchFn, secret, "DELETE", path);
      status = answer.status;
      await answer.body?.cancel();
    } catch {
      return { ok: false, reason: "upstream" };
    }
    if (status !== 404) break;
  }
  const done = status >= 200 && status < 300;
  if (!done && status !== 404) {
    // A 5xx may have removed it all the same.
    if (status < 400 || status >= 500) return { ok: false, reason: "upstream" };
    // 401 and 429 are about our key and our rate, not about this method.
    return await notRemoved(status === 401 || status === 429 ? "upstream" : "method-refused");
  }

  const fresh = await readUsers(fetchFn, secret, identities);
  if (!done) {
    // 404 alone proves nothing (a wrong id looks the same): only a read without the method does.
    if (!fresh) return { ok: false, reason: "upstream" };
    if (fresh.some((u) => u.methods.some((m) => m.id === methodId))) return await notRemoved("method-refused");
  }
  // Removed. A read that fails or is behind must not bring it back.
  const after = (fresh ?? users).map((u) => ({ ...u, methods: u.methods.filter((m) => m.id !== methodId) }));
  return { ok: true, methods: listed(after, new Set([...pending.ids, methodId])) };
}
