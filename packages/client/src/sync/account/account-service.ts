/**
 * The account service (issue #1159, phase 3): what the Account page calls (`AccountController`,
 * `shared/stores/account.store.types.ts`). It signs a player in through Clerk, trades the Clerk session token for this
 * device's own session (`POST /auth/session`), keeps that session, and hands the account's space and data key to the sync
 * service as its link.
 *
 * Accounts are optional and never a gate (the owner's rule, 2026-12-10): nothing here runs, loads or fetches at
 * construction or at app start, and opening the Account page loads nothing either. Clerk's SDK is imported at the first
 * sign-in press (or to finish a provider's return, which opens the page), and only when the build has a publishable
 * key. A stored device session lets sync run on later starts without Clerk (`storedAccountCredentials`, wired into
 * `SyncService.start`). Signed out, offline, or with no key, the app plays, saves and syncs by recovery code as
 * before.
 *
 * An installed app (issue #1482, `AccountServiceDeps.app`) never loads Clerk: it opens the website's Account page in the
 * player's browser, the website (this same service, `#forApp`) signs the player in and gets a one-time code for the app,
 * and the app trades that code for its session. Everything after the trade is the same on both.
 *
 * A 401 from any account route means this device was signed out elsewhere: the session is cleared quietly, local saves
 * stay, and the status is `signed-out`. A 409 `deleting` means the account's deletion started and did not finish: the
 * session is kept (it is not a sign-out), the status is `deleting` and the page offers "Finish deleting".
 */
import type {
  AccountDevice as WireDevice,
  AccountSession,
  DeviceInfo,
  DevicePlatform,
} from "@mc/sync-worker/account-protocol";
import { isAppCode } from "@mc/sync-worker/account-protocol";
import { normalizeCodeInput } from "@mc/sync-worker/protocol";
import type {
  AccountController,
  AccountDevice,
  AccountErrorCode,
  AccountStatus,
  SignInMethod,
  SignInMethodsController,
  SignInMethodsStatus,
} from "../../shared/stores/account.store.types.js";
import { loadSyncCode, type CodeStorage, type SyncCredentials } from "../sync-credentials.js";
import type {
  AccountJoinQuestion,
  AccountLinkResult,
  AccountPreviewResult,
  JoinChoice,
  ServiceResult,
  SyncServiceFailure,
} from "../sync-service.js";
import { hasDeviceSaves } from "../join-preview.js";
import * as api from "./account-api.js";
import type { AccountApiDeps, AccountFailure, AccountResult } from "./account-api.js";
import {
  accountCredentials,
  clearAccountSession,
  loadAccountSession,
  saveAccountSession,
  storedSessionOf,
  type StoredAccountSession,
} from "./account-session.js";
import { appCodeLinkOf, forgetAppCodeTaken, noteAppCodeTaken } from "../../platform/app-links.js";
import { beginAppSignIn, endAppSignIn, pendingAppVerifier } from "./app-sign-in.js";
import {
  appChallengeOfUrl,
  appCodeOfHash,
  appSignInUrl,
  CALLBACK_MARKER,
  isAddMethodReturn,
  isClerkCallbackUrl,
  withCallbackMarker,
  withoutAppChallenge,
  withoutAppCode,
  withoutCallbackMarker,
} from "./callback-url.js";
import { ClerkLeftover, withinClerkWait } from "./clerk-leftover.js";
import type { ClerkLoader, ClerkPort } from "./clerk-port.js";
import { SignInMethods } from "./sign-in-methods.js";

/** What the service needs of device sync (`SyncService` implements it). */
export interface AccountSyncLink {
  /** Whether this device is linked by a recovery code, which an account link would replace. */
  hasRecoveryLink(): boolean;
  /** The recovery code of that link (ungrouped), or null. */
  recoveryCode(): string | null;
  /**
   * Replaces whatever link there is with the account's, and starts syncing. Links only the session stored now (a newer
   * sign-in's replaces it), and only over `expectedCode` (the recovery code the player agreed to replace, or null), and
   * drops the code a `pendingReplace` session replaces. Answers whether it linked.
   */
  linkAccount(credentials: SyncCredentials, expectedCode?: string | null): Promise<AccountLinkResult>;
  /** What linking the account would mix with this device's saves; reads only (`SyncService.accountJoinPreview`). */
  accountJoinPreview(credentials: SyncCredentials): Promise<AccountPreviewResult>;
  /** Links the account with its saves in place of this device's, storing `session` itself (`SyncService`). */
  replaceWithAccount(
    session: StoredAccountSession,
    credentials: SyncCredentials,
    expectedCode: string | null,
    asked: Pick<AccountJoinQuestion, "space" | "saves">,
  ): Promise<ServiceResult>;
  /**
   * Stops syncing `token`'s session on this device. Local saves stay. `restoreCode`: the recovery code a cancelled
   * sign-in replaced, linked again unless another link was stored since.
   */
  unlinkAccount(token?: string, restoreCode?: string | null): Promise<void>;
  /** Before the player's sign-out ends the session (`SyncService`). */
  syncBeforeLeaving?(): Promise<void>;
  /** The player's sign-out, its session just accepted by the server, before the unlink (`SyncService`). */
  noteLeftAccount?(): Promise<void>;
  /** A session ended any other way: what was noted about an account left is dropped. */
  dropLeftAccountNote?(): Promise<void>;
  /** Before the player's account deletion is asked for; false when a move couldn't be told, and nothing is deleted. */
  accountDeleting?(spaceId: string): Promise<boolean>;
  /** The player's account of `spaceId` is deleted. */
  accountDeleted?(spaceId: string): Promise<void>;
}

export interface AccountServiceDeps {
  readonly storage: CodeStorage;
  readonly sync: AccountSyncLink;
  /** The Worker's address (`syncServiceUrl()`), read when a request is made. */
  readonly baseUrl: () => string | null;
  readonly fetch: typeof fetch;
  /** `VITE_CLERK_PUBLISHABLE_KEY`; unset means accounts are not offered in this build. */
  readonly publishableKey: string | undefined;
  /** Dynamically imports the SDK; called by the first sign-in press, or by `open()` finishing a provider's return. */
  readonly loadClerk: ClerkLoader;
  readonly isOnline: () => boolean;
  readonly device: () => DeviceInfo;
  /** The page URL (for the provider-return marker) and a way to drop the marker from it. */
  readonly currentUrl: () => string;
  readonly replaceUrl: (url: string) => void;
  /** Sends the browser to a provider's sign-in page. */
  readonly goTo: (url: string) => void;
  /** Where a provider sends the player back to; defaults to the current page. */
  readonly returnUrl?: () => string;
  /**
   * Set in an installed app (issue #1482): it signs in on the website, in the player's browser, and never loads Clerk,
   * so its builds need no publishable key.
   */
  readonly app?: AppSignInDeps;
  /** Clears this device's saves when a sign-out says not to keep them (`signOut(false)`). */
  readonly clearLocalData?: () => Promise<void>;
  /** This tab's storage (`sessionStorage`), for an add-a-method wish across a provider's redirect. */
  readonly tabStorage?: CodeStorage;
  /** The clock for that wish's ten minutes; defaults to `Date.now`. */
  readonly now?: () => number;
}

/** What an installed app's sign-in needs of its shell. */
export interface AppSignInDeps {
  /** The website whose Account page signs the player in. */
  readonly site: string;
  /** Opens the player's browser; false when the shell refused. */
  readonly openBrowser: (url: string) => Promise<boolean>;
  readonly now: () => number;
}

export { CALLBACK_MARKER, isClerkCallbackUrl };

/**
 * What proves who the player is: a Clerk session (the website) or the website's one-time code (an installed app). The
 * exchange for a device session, and everything after it, is the same for both.
 */
interface SignInProof {
  /** Trades the proof for a device session, unless `cancelled` by then; null when there was nothing to trade. Throws only what Clerk throws. */
  trade(cancelled: () => boolean): Promise<AccountResult<{ readonly session: AccountSession }> | null>;
  /** The proof is done with: kept nowhere, so the next sign-in starts clean. */
  drop(): void;
  /** What a 401 to the trade means to the player. */
  readonly refused: AccountStatus;
  /** Which of the Worker's limits a 429 to the trade is. */
  readonly limit: AccountErrorCode;
  /** The trade ended without using the proof up (no answer, a limit): it may still be good, so Try again can use it. */
  readonly unused?: () => void;
}

/** A sign-in the Worker has accepted, held in memory only until it is linked: nothing of it is on this device yet. */
interface MadeSignIn {
  readonly proof: SignInProof;
  readonly session: AccountSession;
  readonly stored: StoredAccountSession;
  readonly credentials: SyncCredentials;
  /** The recovery code the player agreed to replace (null: there was none to ask about). */
  readonly replacing: string | null;
}

/** `MadeSignIn` while the `existing-saves` question is up, with what the question showed. */
type AskedSignIn = MadeSignIn & { readonly question: AccountJoinQuestion };

const messageOf = (error: unknown): string => {
  const first = (error as { errors?: { longMessage?: string; message?: string }[] } | null)?.errors?.[0];
  return first?.longMessage ?? first?.message ?? (error instanceof Error ? error.message : String(error));
};

/** How long sign-out waits for the Worker's answer to the session DELETE before it goes on without it. */
export const SIGN_OUT_WAIT_MS = 3000;
/** How long it waits, before that, for the last sync a pending move asks for. */
export const LEAVE_SYNC_WAIT_MS = 10_000;

const within = async (work: Promise<unknown>, ms: number): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([work, new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)))]);
  clearTimeout(timer);
};

const failureMessage = (failure: AccountFailure): string => {
  switch (failure.kind) {
    case "unavailable":
      return "The account service can't be reached right now.";
    case "disabled":
      return "Accounts are turned off on this service.";
    case "rate-limited":
      return "Too many requests. Try again later.";
    case "deleting":
      return "The account is being deleted. Finish deleting it, or try again later.";
    case "delete-unavailable":
      return "Deleting accounts isn't available right now.";
    case "error":
      return failure.message;
    default:
      return "Signed out.";
  }
};

/**
 * A failure as the page's `error` status. A 429 says which Worker limit refused it, so the page can say what to do:
 * the sign-in route's daily limit per network, or the device routes' hourly one.
 */
const errorOf = (failure: AccountFailure, limit: AccountErrorCode): AccountStatus => {
  switch (failure.kind) {
    case "rate-limited":
      return {
        kind: "error",
        code: limit,
        message:
          limit === "sign-in-limit"
            ? "Too many sign-ins from this network today. Try again tomorrow."
            : failureMessage(failure),
      };
    case "unavailable":
      return { kind: "error", code: "unreachable", message: failureMessage(failure) };
    case "disabled":
      return { kind: "error", code: "service-off", message: failureMessage(failure) };
    default:
      return { kind: "error", message: failureMessage(failure) };
  }
};

const failed = (code: AccountErrorCode, message: string): AccountStatus => ({ kind: "error", code, message });

type Listener = () => void;

/** Clerk's "You're already signed in" (`session_exists`). */
const sessionExists = (error: unknown): boolean =>
  (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code === "session_exists";

/** The same, with the session it means in hand. */
const alreadySignedIn = (error: unknown, clerk: ClerkPort): boolean => sessionExists(error) && !!clerk.session;

const memoryStorage = (): CodeStorage => {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
};

export class AccountService implements AccountController, SignInMethodsController {
  readonly #d: AccountServiceDeps;
  readonly #methods: SignInMethods;
  /** Set while Clerk may hold a session from adding a sign-in method; no sign-in trades one while it is. */
  readonly #leftover: ClerkLeftover;
  #status: AccountStatus;
  #session: StoredAccountSession | null;
  #currentDeviceId: string | null = null;
  #clerk: ClerkPort | null = null;
  #clerkLoading: Promise<ClerkPort> | null = null;
  #opening: Promise<void> | null = null;
  #awaitingRecoveryChoice = false;
  /** The sign-in the `recovery-link` question holds up. */
  #askedProof: SignInProof | null = null;
  /** The sign-in the `existing-saves` question holds up: its session is stored nowhere until the answer. */
  #askedSaves: AskedSignIn | null = null;
  /** The player answered that question and the answer is being carried out: Cancel no longer applies. */
  #answering = false;
  /** The installed app this page of the website was opened for (its challenge), or null: see `leavePage`. */
  #forApp: string | null;
  /** An installed app's code the service has not used up (no connection, a limit): Try again redeems it. */
  #unsentCode: string | null = null;
  /** A provider press has not sent the browser away yet, so leaving the page ends it. */
  #providerLoading = false;
  /** The recovery code the `recovery-link` question was about: the one "Use my account" agrees to replace. */
  #askedCode: string | null = null;
  /**
   * The sign-in attempt: a press starts one and Cancel ends it, so work still in flight from a cancelled attempt (an
   * email send, a session trade) sees it is stale after its next await and stops without showing or keeping anything.
   */
  #attempt = 0;
  /** The last device list shown, so an error over a signed-in page can go back to it without a request. */
  #devicesShown: AccountDevice[] = [];
  /**
   * Link and unlink calls to sync run one after another, so a cancelled attempt's late `linkAccount` can't land after a
   * newer attempt's link and leave sync on the cancelled attempt's (revoked) session.
   */
  #syncQueue: Promise<void> = Promise.resolve();
  /**
   * The sync link the current sign-in started, and the undo of it if that sign-in is cancelled. Cancel lets go of the
   * sign-in at once, but while this is out it holds the busy fence (`#running`) until it settles, so nothing else that
   * touches the link (a profile link, sign-out, a new sign-in) runs beside it.
   */
  #signInLink: Promise<unknown> | null = null;
  readonly #listeners = new Set<Listener>();
  /**
   * The operations in flight (sign-in, exchange, sign-out, deletion, a device change), kept here and not on a page so a
   * page opened again while one runs still sees it. A second one is refused while any runs (`#solo`); a sign-in is
   * `signin` so Cancel can let go of it at once (its late answers are already ignored by the attempt check), unless it
   * has started a sync link: then Cancel holds the fence until that link and its undo settle (`#signInLink`).
   */
  readonly #running = new Map<object, "signin" | "other">();

  /** Reads local storage only: no Clerk, no network. */
  constructor(deps: AccountServiceDeps) {
    this.#d = deps;
    this.#session = loadAccountSession(deps.storage);
    this.#forApp = deps.app ? null : appChallengeOfUrl(deps.currentUrl());
    this.#status = this.#restingStatus();
    this.#leftover = new ClerkLeftover(deps.storage);
    this.#methods = new SignInMethods({
      leftover: this.#leftover,
      session: () => this.#session,
      api: () => this.#api(),
      forApp: () => this.#forApp !== null,
      isOnline: () => deps.isOnline(),
      clerk: () => this.#loadClerk().catch(() => null),
      loadedClerk: () => this.#clerk,
      sessionFailure: (token, kind) => this.#sessionFailure(token, { kind }),
      changed: () => this.#changed(),
      currentUrl: () => deps.currentUrl(),
      replaceUrl: (url) => deps.replaceUrl(url),
      returnUrl: () => deps.returnUrl?.(),
      goTo: (url) => deps.goTo(url),
      app: deps.app,
      tabStorage: deps.tabStorage ?? memoryStorage(),
      now: () => (deps.now ?? Date.now)(),
    });
  }

  signInMethods(): SignInMethodsStatus {
    return this.#methods.status();
  }

  loadMethods(): Promise<void> {
    this.#followForMethods();
    return this.#methods.load();
  }

  removeMethod(id: string): Promise<void> {
    this.#followForMethods();
    return this.#methods.remove(id);
  }

  addMethod(kind: SignInMethod): Promise<void> {
    // The press was made on the other account's page: the redrawn one asks again.
    if (this.#followForMethods()) return Promise.resolve();
    return this.#methods.add(kind);
  }

  /**
   * Takes up another tab's sign-in as `open` does, and reads its devices, which `open` would have: the status carries
   * the new `accountId` and no devices until then. True when the account changed.
   */
  #followForMethods(): boolean {
    const before = this.#session?.token;
    this.#followStoredSession();
    if (this.#session?.token === before) return false;
    if (this.#session && this.#d.isOnline()) void this.refreshDevices();
    return true;
  }

  confirmWith(provider: "google" | "discord"): Promise<void> {
    return this.#methods.confirmWith(provider);
  }

  confirmEmail(address: string): Promise<void> {
    return this.#methods.confirmEmail(address);
  }

  confirmCode(code: string): Promise<void> {
    return this.#methods.confirmCode(code);
  }

  newEmail(address: string): Promise<void> {
    return this.#methods.newEmail(address);
  }

  newEmailCode(code: string): Promise<void> {
    return this.#methods.newEmailCode(code);
  }

  cancelAddMethod(): Promise<void> {
    return this.#methods.cancel();
  }

  openAccountSite(): Promise<void> {
    return this.#methods.openSite();
  }

  status(): AccountStatus {
    return this.#status;
  }

  /** The page store redraws when this fires (the controller's `status()` is a plain read). */
  onChange(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** True while an operation runs: the page draws its actions inert, and the service refuses another. */
  busy(): boolean {
    return this.#running.size > 0;
  }

  /**
   * Runs `work` only when nothing else runs; a conflicting call resolves at once and changes nothing. `force`: runs it
   * anyway (sync's own sign-out), still counted as busy while it runs.
   */
  async #solo(kind: "signin" | "other", work: () => Promise<void>, force = false): Promise<void> {
    if (!force && this.#running.size > 0) return;
    const token = {};
    this.#running.set(token, kind);
    this.#changed();
    try {
      await work();
    } finally {
      if (this.#running.delete(token)) this.#changed();
    }
  }

  #changed(): void {
    for (const listener of [...this.#listeners]) listener();
  }

  open(): Promise<void> {
    this.#followStoredSession();
    const url = this.#d.currentUrl();
    // A sign-in's own return is dealt with by `#open`, before it trades anything.
    const returning = !this.#session && isClerkCallbackUrl(url) && !isAddMethodReturn(url);
    // An add-a-method return is picked up first; `#open` leaves its address alone.
    const adding = this.#methods.resume();
    // Not waited for: the page never waits on Clerk to draw.
    void Promise.resolve(adding).then(() => {
      if (!returning && !this.#methods.live()) void this.#endLeftover();
    });
    const opening = this.#openOnce();
    return adding ? Promise.all([adding, opening]).then(() => undefined) : opening;
  }

  #openOnce(): Promise<void> {
    if (this.#opening) return this.#opening;
    // Finishing a sign-in (a provider's return, the website's code) is one Cancel can let go of; a refresh is not.
    const opening = this.#solo(this.#session && this.#forApp === null ? "other" : "signin", () => this.#open()).finally(
      () => {
        if (this.#opening === opening) this.#opening = null;
      },
    );
    this.#opening = opening;
    return opening;
  }

  /** Lets go of the sign-in under way: what it still waits for changes nothing, and a new one need not wait for it. */
  #endAttempt(): void {
    this.#attempt++;
    this.#opening = null;
    this.#unsentCode = null;
    this.#providerLoading = false;
    for (const [token, kind] of this.#running) if (kind === "signin") this.#running.delete(token);
  }

  /**
   * Ends a Clerk session left from adding a sign-in method; true when none is left. Loads the SDK only when the mark is
   * set, and answers false (the mark kept) when that or the sign-out can't be done now.
   */
  async #endLeftover(): Promise<boolean> {
    if (!this.#leftover.marked()) return true;
    if (this.#d.app || !this.#d.isOnline()) return false;
    const clerk = await withinClerkWait(
      this.#loadClerk().catch(() => null),
      null,
    );
    return clerk ? this.#leftover.signOut(clerk) : false;
  }

  /** A sign-in left while Clerk was still answering: the session it made meanwhile must not stay in this browser. */
  #dropStale(clerk: ClerkPort): void {
    void clerk.signOut().catch(() => undefined);
  }

  signInWith(method: "google" | "discord"): Promise<void> {
    return this.#solo("signin", () => this.#signInWith(method));
  }

  async #signInWith(method: "google" | "discord"): Promise<void> {
    const attempt = ++this.#attempt;
    this.#providerLoading = true;
    const clerk = await this.#ready();
    if (attempt !== this.#attempt) return;
    if (!clerk) return void (this.#providerLoading = false);
    const ended = await this.#endLeftover();
    if (attempt !== this.#attempt) return;
    if (!ended) {
      this.#providerLoading = false;
      return this.#set(leftoverStands());
    }
    this.#set({ kind: "signing-in", method });
    try {
      const base = this.#d.returnUrl?.() ?? this.#d.currentUrl();
      const provider = await this.#startFresh(clerk, attempt, () =>
        clerk.startOAuth(method === "google" ? "oauth_google" : "oauth_discord", withCallbackMarker(base)),
      );
      if (attempt !== this.#attempt) return;
      this.#providerLoading = false;
      if (provider !== null) this.#d.goTo(provider);
    } catch (error) {
      if (attempt !== this.#attempt) return;
      this.#providerLoading = false;
      this.#fail(error);
    }
  }

  /**
   * Starts a provider or email sign-in. A session Clerk already holds was not proved in this attempt (someone here
   * before, or a sign-in cut short before our server), so it is never traded: it is ended and the same sign-in started
   * once more. Null when it couldn't be ended (the status says so) or the attempt was let go of meanwhile.
   */
  async #startFresh<T>(clerk: ClerkPort, attempt: number, start: () => Promise<T>): Promise<T | null> {
    try {
      return await start();
    } catch (error) {
      // The code alone: Clerk's server may hold a session this tab's copy never saw, and `signOut` asks the server.
      if (attempt !== this.#attempt || !sessionExists(error)) throw error;
    }
    const ended = await this.#leftover.signOut(clerk);
    if (attempt !== this.#attempt) return null;
    if (ended) return start();
    this.#set(leftoverStands());
    return null;
  }

  emailStart(address: string): Promise<void> {
    return this.#solo("signin", () => this.#emailStart(address));
  }

  async #emailStart(address: string): Promise<void> {
    const attempt = ++this.#attempt;
    const clerk = await this.#ready();
    if (!clerk || attempt !== this.#attempt) return;
    const ended = await this.#endLeftover();
    if (attempt !== this.#attempt) return;
    if (!ended) return this.#set(leftoverStands());
    const to = address.trim();
    this.#set({ kind: "signing-in", method: "email" });
    try {
      const sent = await this.#startFresh(clerk, attempt, () => clerk.emailStart(to).then(() => true));
      if (sent && attempt === this.#attempt) this.#set({ kind: "signing-in", method: "email", emailSentTo: to });
    } catch (error) {
      if (attempt === this.#attempt) this.#fail(error);
    }
  }

  emailVerify(code: string): Promise<void> {
    return this.#solo("signin", () => this.#emailVerify(code));
  }

  async #emailVerify(code: string): Promise<void> {
    const clerk = this.#clerk;
    if (!clerk) return;
    const attempt = this.#attempt;
    try {
      await clerk.emailVerify(code.trim());
    } catch (error) {
      if (attempt === this.#attempt) this.#fail(error);
      return;
    }
    if (attempt !== this.#attempt) return this.#dropStale(clerk);
    await this.#complete(clerk, attempt);
  }

  recoveryCode(): string | null {
    // While asking, the code asked about: read from storage, which this tab's sync may not have caught up with yet.
    if (this.#awaitingRecoveryChoice && this.#askedCode !== null) return this.#askedCode;
    return this.#d.sync.recoveryCode();
  }

  inApp(): boolean {
    return this.#d.app !== undefined;
  }

  forApp(): boolean {
    return this.#forApp !== null;
  }

  signInInBrowser(): Promise<void> {
    return this.#solo("signin", () => this.#signInInBrowser());
  }

  async #signInInBrowser(): Promise<void> {
    const app = this.#d.app;
    if (!app || this.#session) return;
    if (!this.#d.isOnline()) return this.#set({ kind: "offline" });
    const attempt = ++this.#attempt;
    this.#unsentCode = null;
    this.#set({ kind: "app-waiting" });
    // A press while one is already waiting starts over: the page opened before can no longer sign this app in.
    const challenge = await beginAppSignIn(this.#d.storage, app.now());
    if (attempt !== this.#attempt) return;
    if (challenge === null) return this.#set(this.#storageBlocked());
    const opened = await app.openBrowser(appSignInUrl(app.site, challenge));
    if (opened || attempt !== this.#attempt) return;
    endAppSignIn(this.#d.storage);
    this.#set(failed("browser-blocked", "The browser could not be opened."));
  }

  redeemAppCode(code: string): Promise<void> {
    return this.#solo("signin", () => this.#redeemAppCode(code));
  }

  async #redeemAppCode(typed: string): Promise<void> {
    const app = this.#d.app;
    if (!app || this.#session) return;
    const verifier = pendingAppVerifier(this.#d.storage, app.now());
    const code = normalizeCodeInput(typed);
    const refused = failed("app-code-refused", "That code didn't work. Open the sign-in page again for a new one.");
    // No sign-in of this app's is waiting, or no code can look like this: nothing to ask the service.
    if (verifier === null || !isAppCode(code)) return this.#set(refused);
    const unused = (): void => {
      this.#unsentCode = code;
      // The website's link may be pressed again for it, too.
      forgetAppCodeTaken();
    };
    if (!this.#d.isOnline()) {
      unused();
      return this.#set({ kind: "offline" });
    }
    this.#set({ kind: "app-waiting" });
    await this.#prove(
      {
        trade: () => api.redeemAppGrant(this.#api(), verifier, code, this.#d.device()),
        drop: () => endAppSignIn(this.#d.storage),
        refused,
        limit: "request-limit",
        unused,
      },
      ++this.#attempt,
    );
  }

  leavePage(): void {
    void this.#methods.cancel();
    if (this.#forApp === null) {
      if (!this.#providerLoading) return;
      this.#endAttempt();
      return this.#set(this.#restingStatus());
    }
    this.#forApp = null;
    this.#d.replaceUrl(withoutAppChallenge(withoutCallbackMarker(this.#d.currentUrl())));
    this.#endAttempt();
    void this.#clerk?.signOut().catch(() => undefined);
    this.#set(this.#restingStatus());
  }

  cancelSignIn(): void {
    // The player chose what happens to this device's saves, and it is happening: a cancel half-way would leave the two
    // histories half mixed.
    if (this.#answering) return;
    // `recovery-link` stays shown while "Use my account" trades the session, and Cancel ends that too.
    const { kind } = this.#status;
    const asking = kind === "recovery-link" || kind === "existing-saves" || this.#awaitingRecoveryChoice;
    if (kind !== "signing-in" && kind !== "app-waiting" && !asking) return;
    this.#awaitingRecoveryChoice = false;
    this.#dropAsked();
    // The attempt is over: its pending answer changes nothing, so a new sign-in need not wait for it, unless it is
    // changing the sync link. That holds the fence until the link and its undo settle; a network wait alone does not.
    this.#endAttempt();
    const linking = this.#signInLink;
    if (linking) {
      const hold = {};
      this.#running.set(hold, "other");
      void linking
        .catch(() => undefined)
        .finally(() => {
          if (this.#running.delete(hold)) this.#changed();
        });
    }
    void this.#clerk?.signOut().catch(() => undefined);
    if (this.#d.app) endAppSignIn(this.#d.storage);
    this.#askedProof = null;
    this.#set(this.#signedOutStatus());
  }

  /**
   * The answer to the `recovery-link` status: `true` replaces this device's recovery-code link with the account (the code
   * is forgotten here, the saves stay), `false` keeps the recovery code and drops the sign-in.
   */
  async resolveRecoveryLink(replace: boolean): Promise<void> {
    if (!this.#awaitingRecoveryChoice) return;
    const proof = this.#askedProof;
    if (!replace || !proof) return this.cancelSignIn();
    await this.#solo("signin", () => this.#exchange(proof, this.#attempt, this.#askedCode));
  }

  /**
   * The answer to the `existing-saves` status (issue #1159). The sign-in is stored and linked only now, over the link the
   * question was asked about: one another tab made meanwhile stands, and this sign-in is dropped (`#notLinked`).
   */
  async resolveExistingSaves(choice: JoinChoice): Promise<void> {
    const asked = this.#askedSaves;
    if (!asked || this.#answering || this.busy()) return;
    if (choice === "cancel") return this.cancelSignIn();
    if (choice === "merge" && asked.question.mustReplace) return;
    this.#askedSaves = null;
    this.#answering = true;
    try {
      await this.#solo("other", () => (choice === "replace" ? this.#replaceSaves(asked) : this.#keep(asked)));
    } finally {
      this.#answering = false;
    }
  }

  /** The question is no longer up: its session, kept nowhere, is ended on the Worker. */
  #dropAsked(): void {
    const asked = this.#askedSaves;
    if (!asked) return;
    this.#askedSaves = null;
    void api.deleteSession(this.#api(), asked.stored.token);
  }

  /** "Use the account's saves": sync stores the session itself, once this device's saves are safely set aside. */
  async #replaceSaves(asked: AskedSignIn): Promise<void> {
    const { proof, session, stored, credentials, replacing, question } = asked;
    let result: ServiceResult;
    try {
      result = await this.#linked(() => this.#d.sync.replaceWithAccount(stored, credentials, replacing, question));
    } catch (error) {
      result = { ok: false, failure: { kind: "error", message: messageOf(error) } };
    }
    if (result.ok) {
      this.#session = stored;
      proof.drop();
      return this.#set(this.#signedIn(session.devices, session.currentDeviceId));
    }
    const { kind } = result.failure;
    if (kind === "link-changed") return this.#notLinked(proof, stored, "superseded");
    if (kind === "no-locks") return this.#notLinked(proof, stored, "no-locks");
    if (kind === "recovery-pending") return this.#notLinked(proof, stored, "recovery-pending");
    proof.drop();
    await within(api.deleteSession(this.#api(), stored.token), SIGN_OUT_WAIT_MS);
    if (kind === "storage") return this.#set(this.#storageBlocked());
    if (kind === "move-unproven") return this.#set(moveUnproven());
    if (kind === "saves-changed") {
      return this.#set(failed("existing-changed", "This device's saves changed meanwhile; nothing was replaced."));
    }
    this.#set(
      kind === "replace-needs-update"
        ? failed("existing-needs-update", "The account's saves need a newer version of the game.")
        : failed("existing-not-replaced", "The account's saves could not be brought in; this device kept its own."),
    );
  }

  /**
   * `token`: the session to end, when sync has already cleared it from storage (`SyncService`'s unlink or join): it is
   * revoked even if this service never held it (built after the clear), and this device's own session is left only
   * when it is that one. That sign-out is sync's, not the player's, so it is never refused while another operation
   * runs (its token would stay open on the Worker); it still counts as busy while it runs.
   */
  signOut(keepLocal: boolean, token?: string): Promise<void> {
    return this.#solo("other", () => this.#signOut(keepLocal, token), token !== undefined);
  }

  async #signOut(keepLocal: boolean, token?: string): Promise<void> {
    const own = this.#session?.token;
    const ending = token ?? own;
    // Told to the Worker first, but never waited on for long or required: offline, the device still signs out here.
    let accepted = false;
    // Offline it can't run, and signing out never waits on it.
    if (token === undefined && own !== undefined && this.#d.isOnline()) {
      const last = this.#d.sync.syncBeforeLeaving?.().catch(() => undefined);
      if (last) await within(last, LEAVE_SYNC_WAIT_MS);
    }
    if (ending) {
      const told = api.deleteSession(this.#api(), ending).then((done) => void (accepted = done.ok));
      await within(told, SIGN_OUT_WAIT_MS);
    }
    // Only the player's own press proves anything; sync's sign-out has forgotten the state already.
    if (token === undefined && own !== undefined) {
      if (accepted) await this.#d.sync.noteLeftAccount?.();
      else await this.#d.sync.dropLeftAccountNote?.();
    }
    // `#leave` ends only `own`: a session this tab took up meanwhile (another tab's sign-in) is not this sign-out's.
    if (token === undefined || token === own) await this.#leave(own);
    if (!keepLocal) {
      try {
        await this.#d.clearLocalData?.();
      } catch (error) {
        this.#fail(error);
      }
    }
  }

  renameDevice(id: string, name: string): Promise<void> {
    return this.#solo("other", () => this.#devices((token) => api.renameDevice(this.#api(), token, id, name)));
  }

  signOutDevice(id: string): Promise<void> {
    return this.#solo("other", async () => {
      if (id === this.#currentDeviceId) return this.#signOut(true);
      const token = this.#session?.token;
      if (!token) return;
      const done = await api.signOutDevice(this.#api(), token, id);
      if (!this.#holds(token)) return;
      if (!done.ok) return this.#sessionFailure(token, done.failure);
      await this.#refreshDevices();
    });
  }

  signOutOthers(): Promise<void> {
    return this.#solo("other", () => this.#devices((token) => api.signOutOthers(this.#api(), token)));
  }

  refreshDevices(): Promise<void> {
    return this.#solo("other", () => this.#refreshDevices());
  }

  #refreshDevices(): Promise<void> {
    return this.#devices((token) => api.listDevices(this.#api(), token));
  }

  deleteAccount(): Promise<void> {
    return this.#solo("other", () => this.#deleteAccount());
  }

  async #deleteAccount(): Promise<void> {
    const token = this.#session?.token;
    if (!token) return this.#set(this.#signedOutStatus());
    if (!this.#d.isOnline()) return this.#set(failed("delete-offline", "Deleting the account needs a connection."));
    const spaceId = this.#session!.spaceId;
    // Told first: once the account is gone, a move must not take its delivery there for done.
    if (this.#d.sync.accountDeleting && !(await this.#d.sync.accountDeleting(spaceId))) {
      return this.#set(failed("sync-busy", "Your saves are busy, so the account was not deleted."));
    }
    if (!this.#holds(token)) return;
    const done = await api.deleteAccount(this.#api(), token);
    // Answered for a session this service no longer holds (another tab's sign-in taken up): dropped.
    if (!this.#holds(token)) return;
    if (done.ok) {
      await this.#leave(token, { kind: "signed-out", deleted: true });
      return this.#d.sync.accountDeleted?.(spaceId);
    }
    const { failure } = done;
    // Finishing a delete that the hourly retry or another device's sign-in already finished: the account is gone.
    if (failure.kind === "unauthorized") {
      const finished = this.#status.kind === "deleting";
      // What was noted about an account left was dropped before the deletion was asked for.
      await this.#leave(token, finished ? { kind: "signed-out", deleted: true } : undefined);
      return finished ? this.#d.sync.accountDeleted?.(spaceId) : undefined;
    }
    if (failure.kind === "deleting") return this.#set(this.#deletingStatus());
    if (failure.kind === "delete-unavailable") {
      return this.#set(
        failed("delete-unavailable", "Deleting accounts isn't available right now. Nothing was changed."),
      );
    }
    if (failure.kind === "unavailable") {
      // A 502 or 500 comes after the deletion started: cloud saves may already be gone, so it must be finished.
      return this.#set(
        this.#d.isOnline()
          ? failed("delete-failed", "The account deletion started but did not finish. Try again to finish it.")
          : failed("delete-offline", "Deleting the account needs a connection."),
      );
    }
    this.#set(failure.kind === "error" ? failed("delete-failed", failure.message) : errorOf(failure, "request-limit"));
  }

  // ---- internals ---------------------------------------------------------------------------------------------------

  #api(): AccountApiDeps {
    return { baseUrl: this.#d.baseUrl(), fetch: (...args) => this.#d.fetch(...args) };
  }

  #signedOutStatus(): AccountStatus {
    if (!this.#d.publishableKey && !this.#d.app) return { kind: "unavailable" };
    return { kind: "signed-out" };
  }

  /** With nothing under way: this device's session, else signed out. A page opened for an app is always the app's. */
  #restingStatus(): AccountStatus {
    return this.#session && this.#forApp === null ? this.#signedInStatus() : this.#signedOutStatus();
  }

  #storageBlocked(): AccountStatus {
    return failed("storage-blocked", "This browser can't keep the sign-in (storage is blocked).");
  }

  #deletingStatus(): AccountStatus {
    return { kind: "deleting", accountId: this.#session?.accountId ?? "" };
  }

  #set(status: AccountStatus): void {
    this.#status = status;
    for (const listener of [...this.#listeners]) listener();
  }

  #fail(error: unknown): void {
    this.#set({ kind: "error", message: messageOf(error) });
  }

  async #open(): Promise<void> {
    if (this.#d.app) return this.#openInApp();
    // An app's code opened on the website by mistake is nothing here; left on the address, every reload would come back
    // to this page.
    if (appCodeOfHash(new URL(this.#d.currentUrl()).hash) !== null)
      this.#d.replaceUrl(withoutAppCode(this.#d.currentUrl()));
    // A return from adding a sign-in method is never a sign-in, signed in or not (`SignInMethods.resume`).
    const url = this.#d.currentUrl();
    const callback = isClerkCallbackUrl(url) && !isAddMethodReturn(url);
    if (this.#session && this.#forApp === null) {
      // Signed in on an earlier start: no Clerk, and a leftover return marker has nothing left to finish.
      if (callback) this.#stripCallback();
      // An error over the page (a refused request) goes back to the list.
      if (this.#status.kind === "error") this.#set(this.#signedInStatus());
      // A deletion that did not finish stays on its page; the refresh below says whether it still stands.
      // Offline keeps the last known state.
      if (this.#d.isOnline()) await this.#refreshDevices();
      return;
    }
    if (!this.#d.publishableKey) {
      if (callback) this.#stripCallback();
      return this.#set({ kind: "unavailable" });
    }
    // A question waiting for its answer stays up, offline too: its sign-in can't be made again from here.
    if (!callback && this.#askedSaves) return;
    // Offline keeps the marker and Clerk's parameters in the address: Try again finishes the return once back online.
    if (!this.#d.isOnline()) return this.#set({ kind: "offline" });
    if (!callback) {
      // Opening the page, or Try again after a failure, goes back to the ways in. The SDK waits for a sign-in press.
      return this.#clearNotice();
    }
    // The player came back from a provider: finish the redirect, then trade the session. The marker stays until the
    // redirect is processed (an SDK that failed to load leaves it, so Try again can finish it) and goes on success or on
    // a definitive answer from Clerk, so a stale marker can't loop.
    // The attempt starts before the SDK loads: a page opened for an app and left meanwhile (`leavePage`) must not go on
    // to sign this browser in. Loading the SDK may have finished the return by itself, so its session goes too.
    const attempt = ++this.#attempt;
    const clerk = await this.#ready();
    if (!clerk) return;
    if (attempt !== this.#attempt) return this.#dropStale(clerk);
    // A sign-in press ends a leftover before it leaves for the provider, so a return that finds the mark still set
    // can't say whose session this is.
    if (this.#leftover.marked()) {
      const ended = await this.#endLeftover();
      this.#stripCallback();
      if (attempt !== this.#attempt) return;
      return this.#set(ended ? failed("sign-in-incomplete", "Sign-in did not finish.") : leftoverStands());
    }
    try {
      await clerk.finishRedirect();
    } catch (error) {
      if (attempt !== this.#attempt) return this.#dropStale(clerk);
      // Loading the SDK on the return page can already finish the redirect, and then Clerk answers that the player is
      // signed in: that session is the one to trade.
      if (alreadySignedIn(error, clerk)) {
        this.#stripCallback();
        return this.#complete(clerk, attempt);
      }
      // Clerk's own refusal carries `errors`: final. Anything else (a dropped connection) can be retried.
      if (Array.isArray((error as { errors?: unknown } | null)?.errors)) this.#stripCallback();
      return this.#fail(error);
    }
    this.#stripCallback();
    if (attempt !== this.#attempt) return this.#dropStale(clerk);
    await this.#complete(clerk, attempt);
  }

  /** Puts a page that shows a failure (or the one-time "deleted" notice) back to the ways in. */
  #clearNotice(): void {
    const { kind } = this.#status;
    const deleted = this.#status.kind === "signed-out" && this.#status.deleted;
    if (deleted || kind === "error" || kind === "offline" || kind === "unavailable") this.#set(this.#signedOutStatus());
  }

  /**
   * The page in an installed app: the website's link back carries the code on the address, read once; without one, a
   * sign-in still under way (the app was closed meanwhile) goes on waiting for the player to type it.
   */
  async #openInApp(): Promise<void> {
    const url = this.#d.currentUrl();
    const linked = appCodeOfHash(new URL(url).hash);
    const code = linked ?? this.#unsentCode;
    const take = (): void => {
      this.#unsentCode = null;
      if (linked === null) return;
      noteAppCodeTaken(linked);
      this.#d.replaceUrl(withoutAppCode(url));
    };
    if (this.#session) {
      take();
      if (this.#status.kind === "error") this.#set(this.#signedInStatus());
      if (this.#d.isOnline()) await this.#refreshDevices();
      return;
    }
    const waiting = pendingAppVerifier(this.#d.storage, this.#d.app!.now()) !== null;
    take();
    // A link nobody here asked for (or asked too long ago) signs nothing in, and says so. Offline keeps the code for
    // Try again, off the address: a reload of a game played meanwhile must open the game.
    if (code !== null) return this.#redeemAppCode(code);
    // Kept up offline too: the code is spent, so its sign-in can't be made again from here.
    if (this.#status.kind === "existing-saves") return;
    if (!this.#d.isOnline()) return this.#set({ kind: "offline" });
    if (this.#status.kind === "recovery-link") return;
    if (waiting) return this.#set({ kind: "app-waiting" });
    this.#clearNotice();
  }

  /**
   * Takes up the session stored now, when another tab signed in, out or again since this one read it: this tab acts on
   * (refreshes, signs out) the stored session, never an old one. A sign-in in progress here is left to finish.
   */
  #followStoredSession(): void {
    // An operation in flight here (a cancelled sign-in's link and undo among them) settles the session itself.
    if (this.busy()) return;
    // A page opened for an app shows that app's sign-in, whatever this browser's own session does.
    if (this.#forApp !== null) return;
    const stored = loadAccountSession(this.#d.storage);
    if (stored?.token === this.#session?.token) return;
    const { kind } = this.#status;
    if (kind === "signing-in" || kind === "app-waiting" || kind === "recovery-link" || kind === "existing-saves")
      return;
    if (this.#awaitingRecoveryChoice) return;
    this.#session = stored;
    this.#currentDeviceId = null;
    this.#devicesShown = [];
    this.#methods.reset();
    this.#set(this.#restingStatus());
  }

  #stripCallback(): void {
    this.#d.replaceUrl(withoutCallbackMarker(this.#d.currentUrl()));
  }

  /** The SDK, loaded once; null in a build with no key. Throws when it can't be fetched, and a later call retries. */
  async #loadClerk(): Promise<ClerkPort | null> {
    if (this.#clerk || !this.#d.publishableKey) return this.#clerk;
    try {
      this.#clerkLoading ??= this.#d.loadClerk(this.#d.publishableKey);
      return (this.#clerk = await this.#clerkLoading);
    } catch (error) {
      this.#clerkLoading = null;
      throw error;
    }
  }

  /** The loaded SDK, or null with the status set (`unavailable` without a key, `offline`, or `error`). */
  async #ready(): Promise<ClerkPort | null> {
    if (this.#clerk) return this.#clerk;
    if (!this.#d.publishableKey) {
      this.#set({ kind: "unavailable" });
      return null;
    }
    if (!this.#d.isOnline()) {
      this.#set({ kind: "offline" });
      return null;
    }
    try {
      await this.#loadClerk();
      if (this.#status.kind === "offline") this.#set(this.#signedOutStatus());
      return this.#clerk;
    } catch {
      // The SDK is fetched on demand: a failed load (no network after all) is the same as offline.
      this.#set({ kind: "offline" });
      return null;
    }
  }

  /** A completed Clerk sign-in: this browser's own, or the installed app's that opened the page. */
  async #complete(clerk: ClerkPort, attempt: number): Promise<void> {
    if (!clerk.session) return this.#set(failed("sign-in-incomplete", "Sign-in did not finish."));
    // Never traded: see the mark.
    if (this.#leftover.marked()) {
      void this.#endLeftover();
      return this.#set(leftoverStands());
    }
    if (this.#forApp !== null) return this.#grantApp(clerk, attempt, this.#forApp);
    await this.#prove(
      {
        trade: async (cancelled) => {
          const token = await clerk.session?.getToken();
          return token && !cancelled() ? api.createSession(this.#api(), token, this.#d.device()) : null;
        },
        drop: () => void clerk.signOut().catch(() => undefined),
        refused: errorOf({ kind: "unauthorized" }, "sign-in-limit"),
        limit: "sign-in-limit",
      },
      attempt,
    );
  }

  /**
   * Signed in for an installed app: the Worker gives the code that app signs in with. This browser's own session, sync
   * and saves are left exactly as they were, and Clerk's session is dropped, so nothing stays signed in here.
   */
  async #grantApp(clerk: ClerkPort, attempt: number, challenge: string): Promise<void> {
    const cancelled = () => attempt !== this.#attempt;
    let token: string | null | undefined;
    try {
      token = await clerk.session?.getToken();
    } catch (error) {
      if (!cancelled()) this.#fail(error);
      return;
    }
    if (cancelled()) return;
    if (!token) return this.#set(failed("sign-in-incomplete", "Sign-in did not finish."));
    const made = await api.issueAppGrant(this.#api(), token, challenge);
    void clerk.signOut().catch(() => undefined);
    if (cancelled()) return;
    if (!made.ok) return this.#set(this.#tradeFailure(made.failure, "sign-in-limit"));
    const { code } = made.grant;
    this.#set({ kind: "app-code", code, link: appCodeLinkOf(code) });
  }

  #tradeFailure(failure: AccountFailure, limit: AccountErrorCode): AccountStatus {
    if (failure.kind === "unavailable" && !this.#d.isOnline()) return { kind: "offline" };
    return failure.kind === "disabled" ? { kind: "unavailable" } : errorOf(failure, limit);
  }

  /**
   * A proven sign-in becomes a device session, unless a recovery-code link needs the player's say first. The
   * link asked about is the stored one, not this tab's sync's view of it: a code another tab joined that this tab has
   * not caught up with yet is still asked about, rather than replaced unasked (and refused by `linkAccount`).
   */
  async #prove(proof: SignInProof, attempt: number): Promise<void> {
    // A new sign-in (an app's link pressed again) takes the place of one whose question was never answered.
    this.#dropAsked();
    const code = loadSyncCode(this.#d.storage);
    if (code !== null) {
      this.#awaitingRecoveryChoice = true;
      this.#askedProof = proof;
      this.#askedCode = code;
      return this.#set({ kind: "recovery-link" });
    }
    await this.#exchange(proof, attempt, null);
  }

  /** `replacing`: the recovery code the player agreed to replace (null: there was none to ask about). */
  async #exchange(proof: SignInProof, attempt: number, replacing: string | null): Promise<void> {
    this.#awaitingRecoveryChoice = false;
    this.#askedProof = null;
    const cancelled = () => attempt !== this.#attempt;
    let made: Awaited<ReturnType<SignInProof["trade"]>>;
    try {
      made = await proof.trade(cancelled);
    } catch (error) {
      if (!cancelled()) this.#fail(error);
      return;
    }
    if (cancelled()) {
      // Cancelled while the Worker made the session: it is not kept here, so it is not left open there either.
      if (made?.ok) await api.deleteSession(this.#api(), made.session.sessionToken);
      return;
    }
    if (!made) return this.#set(failed("sign-in-incomplete", "Sign-in did not finish."));
    if (!made.ok) {
      if (made.failure.kind === "unauthorized") return this.#set(proof.refused);
      // 410: sign-in finished a deletion that was pending for this identity, so the account is gone.
      if (made.failure.kind === "deleted") {
        proof.drop();
        return this.#set({ kind: "signed-out", deleted: true });
      }
      if (made.failure.kind === "deleting") {
        proof.drop();
        return this.#set(failed("sign-in-deleting", "This account's deletion is still finishing. Try again later."));
      }
      // No answer, or a refusal from before the proof was looked at.
      if (["unavailable", "rate-limited", "disabled"].includes(made.failure.kind)) proof.unused?.();
      return this.#set(this.#tradeFailure(made.failure, proof.limit));
    }
    const stored = storedSessionOf(made.session);
    let credentials: SyncCredentials;
    try {
      credentials = await accountCredentials(stored);
    } catch (error) {
      await api.deleteSession(this.#api(), stored.token);
      if (!cancelled()) this.#set(failed("key-damaged", messageOf(error)));
      return;
    }
    const signIn: MadeSignIn = { proof, session: made.session, stored, credentials, replacing };
    // Asked before anything is stored: a stored session is a link, which another tab or the next start would sync.
    const looked = await this.#d.sync.accountJoinPreview(credentials);
    if (cancelled()) {
      await api.deleteSession(this.#api(), stored.token);
      return;
    }
    if (!looked.ok) {
      proof.drop();
      void api.deleteSession(this.#api(), stored.token);
      return this.#set(this.#previewFailure(looked.failure));
    }
    // A move to another account is under way (issue #1159): with nothing here to lose, the account's saves stand in
    // for this device's unasked; else it is asked once, with no "add" (only the parcel may reach this account).
    if (looked.question?.mustReplace && !hasDeviceSaves(looked.question.preview.device)) {
      this.#answering = true;
      try {
        await this.#replaceSaves({ ...signIn, question: looked.question });
      } finally {
        this.#answering = false;
      }
      return;
    }
    if (looked.question) {
      this.#askedSaves = { ...signIn, question: looked.question };
      // Traded already: a restart with the question up must not wait for a code that is spent.
      proof.drop();
      const { preview, accountEmpty, mustReplace } = looked.question;
      return this.#set({
        kind: "existing-saves",
        preview,
        ...(accountEmpty ? { accountEmpty } : {}),
        ...(mustReplace ? { move: true as const } : {}),
      });
    }
    await this.#keep(signIn, attempt);
  }

  #previewFailure(failure: SyncServiceFailure): AccountStatus {
    if (failure.kind === "move-unproven") return moveUnproven();
    if (failure.kind === "error") return { kind: "error", message: failure.message };
    if (failure.kind === "recovery-pending") return savesNotRestored();
    if (failure.kind === "no-locks") return noTabLocks();
    return failed("unreachable", "The account service can't be reached right now.");
  }

  /**
   * Keeps a sign-in: stored here, and sync linked to the account's space, whose first run adds this device's saves to
   * the account's. `attempt`: the sign-in Cancel can still let go of; none once the player answered `existing-saves`.
   */
  async #keep(signIn: MadeSignIn, attempt?: number): Promise<void> {
    const { proof, session, credentials, replacing: replaced } = signIn;
    const cancelled = () => attempt !== undefined && attempt !== this.#attempt;
    // Another tab linked this device while the question was up: its link is the player's later choice.
    if (loadSyncCode(this.#d.storage) !== replaced || loadAccountSession(this.#d.storage) !== null) {
      return this.#notLinked(proof, signIn.stored, "superseded");
    }
    // Stored marked while a recovery-code link is being replaced, and unmarked once `linkAccount` has dropped the code:
    // a crash between the two is finished at the next start (`reconcileAccountTransition`), only while the code it
    // names is still the stored one. The code is the one the player agreed to replace, put back if the sign-in is
    // cancelled after the link (`#undoCancelled`).
    const stored: StoredAccountSession =
      replaced !== null ? { ...signIn.stored, pendingReplace: true, replacesCode: replaced } : signIn.stored;
    if (!saveAccountSession(this.#d.storage, stored)) {
      // Storage refused it: the sign-in could not be kept, so it is not left open on the server either.
      await api.deleteSession(this.#api(), stored.token);
      return this.#set(this.#storageBlocked());
    }
    this.#session = stored;
    this.#currentDeviceId = session.currentDeviceId;
    const linking = (async () => {
      const result = await this.#linked(() => this.#d.sync.linkAccount(credentials, replaced));
      if (cancelled()) await this.#undoCancelled(stored, replaced);
      return result;
    })();
    this.#signInLink = linking;
    let linked: AccountLinkResult;
    try {
      linked = await linking;
    } finally {
      if (this.#signInLink === linking) this.#signInLink = null;
    }
    if (cancelled()) {
      // The link is settled, so the fence is already let go: only the server is told, which may take a while.
      await within(api.deleteSession(this.#api(), stored.token), SIGN_OUT_WAIT_MS);
      return;
    }
    if (linked !== "linked") return this.#notLinked(proof, stored, linked);
    if (replaced !== null) {
      const { pendingReplace: _pending, replacesCode: _code, ...settled } = stored;
      // Sync has dropped the mark with the code; written again only while the stored session is still this one.
      if (loadAccountSession(this.#d.storage)?.token === stored.token) saveAccountSession(this.#d.storage, settled);
      this.#session = settled;
    }
    // Our own session is what the device keeps.
    proof.drop();
    this.#set(this.#signedIn(session.devices, session.currentDeviceId));
  }

  /** Runs a sync link or unlink after the ones before it. */
  #linked<T>(run: () => Promise<T>): Promise<T> {
    const next = this.#syncQueue.then(run);
    this.#syncQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  /**
   * Sync did not link the session (`linkAccount`): it is not kept here and not left open on the Worker, and the page
   * does not say signed in. The tabs' lock refused: nothing changed, the player can try again (`sync-busy`), unless the
   * browser has no Web Locks at all (`no-tab-locks`). Another link stored meanwhile: another tab's account session
   * stands and is shown as this page's own; anything else (another tab's join or unlink) is said (`sync-changed`), so
   * the player can sign in again over the link as it is now.
   */
  async #notLinked(
    proof: SignInProof,
    stored: StoredAccountSession,
    result: Exclude<AccountLinkResult, "linked">,
  ): Promise<void> {
    if (loadAccountSession(this.#d.storage)?.token === stored.token) clearAccountSession(this.#d.storage);
    if (this.#session?.token === stored.token) {
      this.#session = null;
      this.#currentDeviceId = null;
      this.#devicesShown = [];
    }
    proof.drop();
    await within(api.deleteSession(this.#api(), stored.token), SIGN_OUT_WAIT_MS);
    if (result === "unavailable") {
      return this.#set(failed("sync-busy", "Device sync is busy in another tab, so the sign-in wasn't kept."));
    }
    if (result === "no-locks") {
      return this.#set(noTabLocks());
    }
    if (result === "recovery-pending") return this.#set(savesNotRestored());
    const other = loadAccountSession(this.#d.storage);
    if (other) {
      // Another tab's sign-in: taken up as `#followStoredSession` would.
      this.#session = other;
      this.#currentDeviceId = null;
      this.#devicesShown = [];
      return this.#set(this.#signedInStatus());
    }
    this.#set(failed("sync-changed", "Sync changed in another tab. Try again."));
  }

  /**
   * Cancelled while sync linked: the attempt's session was already kept. The local session and sync link are undone
   * only while they are still this attempt's: a newer sign-in that has since stored its own session is left alone
   * (never `signOut`, which acts on whatever session is current). A recovery-code link the attempt replaced
   * (`replaced`) is linked again, unless another link has been stored since. The caller revokes the attempt's own token
   * afterwards, once the busy fence is let go. A cancel that lands right after the link may come after sync's first
   * run, which can already have sent this device's saves to the account's space: they stay there, and the recovery
   * code's space syncs them again once it is linked back.
   */
  async #undoCancelled(stored: StoredAccountSession, replaced: string | null): Promise<void> {
    if (this.#session?.token === stored.token) {
      if (loadAccountSession(this.#d.storage)?.token === stored.token) clearAccountSession(this.#d.storage);
      this.#session = null;
      this.#currentDeviceId = null;
      this.#devicesShown = [];
      await this.#linked(() => this.#d.sync.unlinkAccount(stored.token, replaced));
    }
  }

  #signedIn(devices: readonly WireDevice[], currentDeviceId: string): AccountStatus {
    this.#currentDeviceId = currentDeviceId;
    const listed: AccountDevice[] = devices.map((device) => ({
      id: device.id,
      name: device.name,
      platform: device.platform as DevicePlatform,
      createdAt: device.createdAt,
      lastSeen: device.lastSeen,
      current: device.id === currentDeviceId,
    }));
    this.#devicesShown = listed;
    return this.#signedInStatus();
  }

  #signedInStatus(): AccountStatus {
    return { kind: "signed-in", accountId: this.#session?.accountId ?? "", devices: this.#devicesShown };
  }

  async #devices(
    run: (
      token: string,
    ) => Promise<
      | { ok: true; list: { devices: readonly WireDevice[]; currentDeviceId: string } }
      | { ok: false; failure: AccountFailure }
    >,
  ): Promise<void> {
    const token = this.#session?.token;
    if (!token) return;
    const got = await run(token);
    // Answered for a session this service no longer holds (another tab's sign-in taken up, a new sign-in): dropped.
    if (!this.#holds(token)) return;
    if (!got.ok) return this.#sessionFailure(token, got.failure);
    if (this.#forApp === null) this.#set(this.#signedIn(got.list.devices, got.list.currentDeviceId));
  }

  /**
   * Whether `token` is still the session this service acts on. Every account call captures its session's token and
   * checks it after each await: a late answer for an older session (a 401, a device list) never touches a newer one.
   */
  #holds(token: string): boolean {
    return this.#session?.token === token;
  }

  /**
   * `token`'s request failed: a 401 is this device signed out elsewhere (quietly); a 409 `deleting` keeps the session;
   * any other failure is shown.
   */
  async #sessionFailure(token: string, failure: AccountFailure): Promise<void> {
    if (!this.#holds(token)) return;
    if (failure.kind === "unauthorized") {
      await this.#d.sync.dropLeftAccountNote?.();
      return this.#leave(token);
    }
    // The deletion started and did not finish: the session stands (this is no sign-out), the page offers to finish it.
    if (failure.kind === "deleting") return this.#set(this.#deletingStatus());
    // Offline with a stored session: the last known state stands, nothing to show.
    if (failure.kind === "unavailable" && !this.#d.isOnline()) return;
    this.#set(errorOf(failure, "request-limit"));
  }

  /**
   * Forgets this service's device session and unlinks sync; local saves stay. Only `token`'s, and only while this
   * service still holds it: a session taken up or stored since (another tab's sign-in, a new one) is left alone.
   * `after` is the status to land on.
   */
  async #leave(token: string | undefined, after?: AccountStatus): Promise<void> {
    if (this.#session?.token !== token) return;
    if (token !== undefined && loadAccountSession(this.#d.storage)?.token === token) {
      clearAccountSession(this.#d.storage);
    }
    this.#session = null;
    this.#currentDeviceId = null;
    this.#devicesShown = [];
    this.#methods.reset();
    const attempt = this.#attempt;
    if (token !== undefined) await this.#linked(() => this.#d.sync.unlinkAccount(token));
    // A session taken up or a sign-in started during the unlink is the page's now: leave its state alone.
    if (this.#session !== null || this.#attempt !== attempt) return;
    // This browser's own session ending says nothing about the app's sign-in the page is up for.
    if (this.#forApp !== null) return;
    // Not waited for: signing out of this device never waits on Clerk.
    if (this.#leftover.marked()) void this.#endLeftover();
    else void this.#clerk?.signOut().catch(() => undefined);
    this.#set(after ?? this.#signedOutStatus());
  }
}

const leftoverStands = (): AccountStatus =>
  failed("sign-in-incomplete", "An earlier sign-in couldn't be ended. Check the connection and try again.");

const moveUnproven = (): AccountStatus =>
  failed("move-unproven", "Nothing changed: not every save here is confirmed to be in the account used last.");

const noTabLocks = (): AccountStatus =>
  failed("no-tab-locks", "This browser can't keep sync safe across tabs; update it to use an account.");

const savesNotRestored = (): AccountStatus =>
  failed("saves-not-restored", "This device's saves aren't all back yet: the next start restores them.");

/** A short device name from the user agent ("Chrome on Windows"), at most 60 characters. */
export function defaultDeviceInfo(
  userAgent: string = globalThis.navigator?.userAgent ?? "",
  shell: "web" | "capacitor" | "tauri" = "web",
): DeviceInfo {
  const os = /Windows/i.test(userAgent)
    ? "windows"
    : /Android/i.test(userAgent)
      ? "android"
      : /iPhone|iPad|iPod/i.test(userAgent)
        ? "ios"
        : /Mac OS X|Macintosh/i.test(userAgent)
          ? "macos"
          : /Linux|X11/i.test(userAgent)
            ? "linux"
            : "other";
  const label: Record<string, string> = {
    windows: "Windows",
    android: "Android",
    ios: "iOS",
    macos: "Mac",
    linux: "Linux",
    other: "Device",
  };
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Firefox\//.test(userAgent)
      ? "Firefox"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "";
  const app = shell === "web" ? browser : "App";
  const name = (app ? `${app} on ${label[os]}` : label[os]!).slice(0, 60);
  const native = shell !== "web";
  return { platform: (native ? os : "web") as DevicePlatform, name };
}
