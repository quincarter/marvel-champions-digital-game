/**
 * One sign-in from an installed app (GitHub issue #1482), over the plain storage interface so tests back it with a Map.
 *
 * The apps never sign in with Clerk themselves: a provider refuses embedded web views, and a token minted for a web
 * address is not the app's. Instead the app makes a random `verifier`, opens the game's website with its SHA-256 (the
 * `challenge`), the player signs in there, and the website trades the Clerk token for a short code bound to that
 * challenge. The app redeems the code together with the verifier, which never left it. So:
 *  - the code alone (read over a shoulder, or a `marvelchampions://` link another app caught) opens nothing;
 *  - the verifier alone opens nothing either, so a sign-in link sent to someone else gains its sender nothing unless
 *    the other player also tells them the code, which the website says never to do.
 *
 * The object is named by the challenge and holds one row, `grant`. It is gone once redeemed (unless the Worker then fails
 * to open the session and gives it back, `restore`), after
 * APP_GRANT_TTL_MS, or after MAX_WRONG_GRANT_CODES wrong codes.
 */

import type { KeyValueStorage } from "./env.js";
import { constantTimeEqual, hashProof } from "./room.js";

/** How long a player has to get from the website back to the app. */
export const APP_GRANT_TTL_MS = 10 * 60 * 1000;
export const MAX_WRONG_GRANT_CODES = 5;

interface GrantRow {
  /** The sign-in identity the Worker verified (`clerk:<user id>`). */
  readonly identity: string;
  /** SHA-256 of the code, never the code. */
  readonly codeHash: string;
  readonly expiresAt: number;
  readonly wrong: number;
}

export class AppGrantLogic {
  constructor(private readonly storage: KeyValueStorage) {}

  /** Stores the grant; a second sign-in for the same challenge replaces the first, whose code then stops working. */
  async issue(identity: string, code: string, now: number): Promise<{ expiresAt: number }> {
    const codeHash = await hashProof(code);
    const expiresAt = now + APP_GRANT_TTL_MS;
    const row: GrantRow = { identity, codeHash, expiresAt, wrong: 0 };
    await this.storage.put("grant", row);
    await this.storage.setAlarm(expiresAt);
    return { expiresAt };
  }

  /**
   * Gives a redeemed code back, for what is left of its time, when the Worker then failed to open the session: the app's
   * Try again must not meet a code its own player never got to use. A newer sign-in's grant is left alone.
   */
  async restore(identity: string, code: string, expiresAt: number, now: number): Promise<void> {
    const codeHash = await hashProof(code);
    if (now >= expiresAt || (await this.storage.get<GrantRow>("grant"))) return;
    const row: GrantRow = { identity, codeHash, expiresAt, wrong: 0 };
    await this.storage.put("grant", row);
    await this.storage.setAlarm(expiresAt);
  }

  /** The identity the code stands for (and when it would have ended), once; null for a wrong, used or expired code (the caller never says which). */
  async redeem(code: string, now: number): Promise<{ identity: string; expiresAt: number } | null> {
    // Hashed first: from the read below to the write there are only storage awaits, which a Durable Object never
    // interleaves with another request, so two redeems of one code can't both win.
    const codeHash = await hashProof(code);
    const row = await this.storage.get<GrantRow>("grant");
    if (!row) return null;
    if (now >= row.expiresAt) {
      await this.storage.deleteAll();
      return null;
    }
    if (!constantTimeEqual(codeHash, row.codeHash)) {
      if (row.wrong + 1 >= MAX_WRONG_GRANT_CODES) await this.storage.deleteAll();
      else await this.storage.put("grant", { ...row, wrong: row.wrong + 1 });
      return null;
    }
    await this.storage.deleteAll();
    return { identity: row.identity, expiresAt: row.expiresAt };
  }

  /** The alarm: an expired grant goes; one issued again since gets its own alarm. */
  async sweep(now: number): Promise<void> {
    const row = await this.storage.get<GrantRow>("grant");
    if (row && now < row.expiresAt) return this.storage.setAlarm(row.expiresAt);
    await this.storage.deleteAll();
  }
}
