/**
 * The account's sign-in methods (issue #1159): listing, removing and adding them. `AccountService` holds one and hands
 * it what it needs; nothing here touches the device session, sync or saves (the one exception is a 401 or `deleting`
 * from the Worker, handled as the device list's are).
 *
 * Listing and removing are the Worker's (`/auth/methods`): a method is never removed through Clerk's own API, which
 * would not keep a way in. Adding is Clerk's, and its session was dropped after our sign-in, so the player first
 * confirms with a way they already use; the Worker says that sign-in is this account's (`/auth/methods/check`) before
 * anything is added, and Clerk's session is dropped again however it ends. A confirm never signs up and never makes a
 * device session.
 *
 * A provider confirm and a provider add each reload the page, so the wish and its step are kept in this tab's
 * `sessionStorage` for ten minutes. Only a return marked `mc-account=add` continues it: a normal sign-in's return and
 * an installed app's page never do, and a wish found any other way is dropped with Clerk's session.
 */
import { isMethodId } from "@mc/sync-worker/account-protocol";
import type {
  AddMethodFailure,
  AddMethodStatus,
  SignInMethod,
  SignInMethodsList,
  SignInMethodsProblem,
  SignInMethodsStatus,
} from "../../shared/stores/account.store.types.js";
import type { CodeStorage } from "../sync-credentials.js";
import * as api from "./account-api.js";
import type { AccountApiDeps, MethodsFailure } from "./account-api.js";
import { withinClerkWait, type ClerkLeftover } from "./clerk-leftover.js";
import {
  accountReturnUrl,
  isAddMethodReturn,
  isClerkCallbackUrl,
  withCallbackMarker,
  withoutCallbackMarker,
} from "./callback-url.js";
import type { ClerkConfirmResult, ClerkMethodsPort, ClerkNewEmail, ClerkPort, OAuthStrategy } from "./clerk-port.js";

export const ADD_METHOD_STORAGE_KEY = "mcsync.add-method";
/** Clerk asks for a sign-in within the last ten minutes. */
export const ADD_METHOD_WAIT_MS = 10 * 60 * 1000;

interface Wish {
  readonly adding: SignInMethod;
  /** Where a return from a provider picks up. */
  readonly step: "confirm" | "add";
  readonly accountId: string;
  readonly at: number;
  /** Set for `add`: the Clerk user the Worker accepted, and the provider account being added to it. */
  readonly userId?: string;
  readonly externalId?: string;
}

export interface SignInMethodsHost {
  /** The device session this service acts on. */
  session(): { readonly token: string; readonly accountId: string } | null;
  api(): AccountApiDeps;
  /** True on the website page an installed app opened. */
  forApp(): boolean;
  isOnline(): boolean;
  /** Clerk, loading it if this build has it; null when it can't be had. Touches no status. */
  clerk(): Promise<ClerkPort | null>;
  /** Clerk only if something already loaded it. */
  loadedClerk(): ClerkPort | null;
  /** The mark that outlives this page while Clerk may hold a session. */
  readonly leftover: ClerkLeftover;
  /** The session-ending answers, handled as the device list's are. */
  sessionFailure(token: string, kind: "unauthorized" | "deleting"): Promise<void>;
  changed(): void;
  currentUrl(): string;
  replaceUrl(url: string): void;
  returnUrl(): string | undefined;
  goTo(url: string): void;
  /** Set in an installed app: the website, and the player's browser. */
  readonly app: { readonly site: string; openBrowser(url: string): Promise<boolean> } | undefined;
  /** This tab's storage (`sessionStorage`). */
  readonly tabStorage: CodeStorage;
  now(): number;
}

const codeOf = (error: unknown): string | undefined =>
  (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code;

/** What a failed code check leaves to do: type it again, or (too old, or too many tries) ask for a new one. */
const codeProblem = (error: unknown): { wrongCode: true } | { codeExpired: true } | null => {
  const code = codeOf(error);
  if (code === "form_code_incorrect") return { wrongCode: true };
  return code === "verification_expired" || code === "verification_failed" ? { codeExpired: true } : null;
};

/**
 * Clerk's codes as the page's reasons. Its docs list none of these for these calls: they are constants found in the
 * installed `@clerk/clerk-js` and `@clerk/shared`, and anything else is `general`.
 */
const reasonOfClerk = (code: string | null | undefined): AddMethodFailure => {
  switch (code) {
    case "session_reverification_required":
      return "reconfirm";
    case "external_account_exists":
    case "form_identifier_exists":
      return "already-used";
    case "oauth_access_denied":
      return "declined";
    case "form_identifier_not_found":
    case "external_account_not_found":
      return "other-account";
    case "too_many_requests":
      return "rate-limited";
    default:
      return "general";
  }
};

/**
 * A provider confirm that left no session. Clerk does not throw for a refusal: it is on the attempt. With no word of
 * one, the provider account is nobody's (no sign-up is made), or the sign-in was not finished.
 */
const reasonOfConfirm = (outcome: ClerkConfirmResult | null): AddMethodFailure =>
  !outcome?.error || outcome.status === "transferable" ? "other-account" : reasonOfClerk(outcome.error);

const reasonOfWorker = (failure: MethodsFailure): AddMethodFailure =>
  failure === "other-account" || failure === "rate-limited" ? failure : "general";

const strategyOf = (provider: "google" | "discord"): OAuthStrategy =>
  provider === "google" ? "oauth_google" : "oauth_discord";

export class SignInMethods {
  readonly #h: SignInMethodsHost;
  #list: SignInMethodsList = { kind: "idle" };
  #add: AddMethodStatus = { kind: "none" };
  #removing: string | null = null;
  /** A list read was asked for while a removal was out, and left for it. */
  #readWanted = false;
  /** The list request whose answer counts: a newer read or a removal replaces it. */
  #read = 0;
  /** The add attempt: a cancel or an end moves it on, and work still out for an older one stops. */
  #attempt = 0;
  #newEmail: ClerkNewEmail | null = null;
  /** Clerk's sign-out after the last attempt: the next one waits, so a late sign-out can't end its session. */
  #cleanup: Promise<void> = Promise.resolve();
  #resuming: Promise<void> | null = null;

  constructor(host: SignInMethodsHost) {
    this.#h = host;
  }

  status(): SignInMethodsStatus {
    const list = this.#list;
    return {
      list: list.kind === "ready" && this.#removing !== null ? { ...list, removing: this.#removing } : list,
      add: this.#add,
    };
  }

  // ---- the list ----------------------------------------------------------------------------------------------------

  async load(): Promise<void> {
    const session = this.#h.session();
    if (!session || this.#h.forApp()) return this.#setList({ kind: "idle" });
    // A removal's own answer is the newest list there is: a read beside it would replace it, or its reason.
    if (this.#removing !== null) return void (this.#readWanted = true);
    if (!this.#h.isOnline()) return this.#listProblem("offline");
    const read = ++this.#read;
    if (this.#list.kind !== "ready") this.#setList({ kind: "loading" });
    const got = await api.listMethods(this.#h.api(), session.token);
    if (read !== this.#read || !this.#holds(session.token)) return;
    if (got.ok) return this.#setList({ kind: "ready", methods: got.list.methods });
    await this.#listFailure(session.token, got.failure);
  }

  async remove(id: string): Promise<void> {
    const session = this.#h.session();
    if (!session || this.#removing !== null || this.#list.kind !== "ready" || !isMethodId(id)) return;
    if (!this.#h.isOnline()) return this.#listProblem("offline");
    const read = ++this.#read;
    this.#removing = id;
    this.#readWanted = false;
    this.#setList({ kind: "ready", methods: this.#list.methods });
    const got = await api.removeMethod(this.#h.api(), session.token, id);
    // A reset (another session) has taken the list since.
    if (read !== this.#read || !this.#holds(session.token)) return;
    if (got.ok) {
      this.#removing = null;
      return this.#setList({ kind: "ready", methods: got.list.methods });
    }
    if (got.failure === "gone") {
      this.#removing = null;
      return this.load();
    }
    // Refused on a list that is out of date, or an outcome nobody knows: read it again, keeping what was said.
    const reread =
      got.failure === "last-method" || got.failure === "linked-email" || got.failure === "unreachable"
        ? got.failure
        : this.#readWanted
          ? got.failure
          : null;
    if (reread === null || reread === "unauthorized" || reread === "deleting" || reread === "absent") {
      this.#removing = null;
      return this.#listFailure(session.token, got.failure);
    }
    await this.#listFailure(session.token, got.failure);
    const fresh = await api.listMethods(this.#h.api(), session.token);
    if (read !== this.#read || !this.#holds(session.token)) return;
    this.#removing = null;
    const problem = this.#list.kind === "ready" ? this.#list.problem : undefined;
    if (fresh.ok && problem) return this.#setList({ kind: "ready", methods: fresh.list.methods, problem });
    this.#h.changed();
  }

  async #listFailure(token: string, failure: MethodsFailure): Promise<void> {
    if (failure === "unauthorized" || failure === "deleting") {
      this.#setList({ kind: "idle" });
      return this.#h.sessionFailure(token, failure);
    }
    if (failure === "absent") return this.#setList({ kind: "unavailable" });
    const said = ["linked-email", "last-method", "method-refused", "rate-limited"] as const;
    this.#listProblem(said.find((problem) => problem === failure) ?? "unreachable");
  }

  #listProblem(problem: SignInMethodsProblem): void {
    const list = this.#list;
    if (list.kind === "ready") return this.#setList({ kind: "ready", methods: list.methods, problem });
    if (problem === "last-method" || problem === "linked-email" || problem === "method-refused") return;
    this.#setList({ kind: "failed", reason: problem });
  }

  // ---- adding ------------------------------------------------------------------------------------------------------

  async add(kind: SignInMethod): Promise<void> {
    // Try again after coming back from the provider offline: that return is finished, not started over.
    if (this.#wish()?.adding === kind && isAddMethodReturn(this.#h.currentUrl())) {
      const resumed = this.resume();
      if (resumed) return resumed;
    }
    const session = this.#h.session();
    if (!session || this.#h.forApp() || this.#add.kind === "working") return;
    if (this.#h.app) {
      return this.#setAdd({ kind: "in-app", adding: kind, url: new URL("/account", this.#h.app.site).toString() });
    }
    this.#stripReturn();
    if (this.#add.kind !== "none") {
      await this.#end({ kind: "none" }, { reread: false });
      // The clean-up takes a while: another press or another account may have come meanwhile.
      if (this.status().add.kind !== "none" || !this.#holds(session.token)) return;
    }
    if (!this.#write({ adding: kind, step: "confirm", accountId: session.accountId, at: this.#h.now() })) {
      return this.#setAdd({ kind: "failed", adding: kind, reason: "general" });
    }
    this.#setAdd({ kind: "confirm", adding: kind });
  }

  async confirmWith(provider: "google" | "discord"): Promise<void> {
    await this.#step(["confirm", "confirm-code"], async ({ clerk, adding, current }) => {
      if (!(await this.#freshStart(clerk, adding, current))) return;
      const back = this.#returnUrl();
      const address = await clerk.startOAuth(strategyOf(provider), back);
      if (!current()) return;
      this.#write({ adding, step: "confirm", accountId: this.#accountId(), at: this.#h.now() });
      this.#h.goTo(address);
    });
  }

  async confirmEmail(address: string): Promise<void> {
    const to = address.trim();
    await this.#step(["confirm", "confirm-code"], async ({ clerk, methods, adding, current }) => {
      if (!(await this.#freshStart(clerk, adding, current))) return;
      await methods.emailConfirmStart(to);
      if (current()) this.#setAdd({ kind: "confirm-code", adding, sentTo: to });
    });
  }

  /** Ends any session Clerk holds and marks that a new one may be left behind; false when this confirm must stop. */
  async #freshStart(clerk: ClerkPort, adding: SignInMethod, current: () => boolean): Promise<boolean> {
    const ended = await this.#h.leftover.signOut(clerk);
    if (!current()) return false;
    if (ended && this.#h.leftover.mark()) return true;
    await this.#fail(adding, "general");
    return false;
  }

  /** A confirm that finished after it was given up: the session it made must not stay in this browser. */
  async #dropLate(clerk: ClerkPort): Promise<void> {
    // A newer attempt's mark stands as it is; the sign-out below clears it only once Clerk says nothing is left.
    if (!this.#h.leftover.marked()) this.#h.leftover.mark();
    await this.#h.leftover.signOut(clerk);
  }

  async confirmCode(code: string): Promise<void> {
    const shown = this.#add;
    if (shown.kind !== "confirm-code") return;
    await this.#step(["confirm-code"], async ({ clerk, methods, adding, current }) => {
      // Again, just before the session appears: another tab's sign-out may have cleared the mark while the code was typed.
      if (!this.#h.leftover.mark()) return this.#fail(adding, "general");
      try {
        await clerk.emailVerify(code.trim());
      } catch (error) {
        const problem = codeProblem(error);
        if (!current() || !problem) throw error;
        return this.#setAdd({ kind: "confirm-code", adding, sentTo: shown.sentTo, ...problem });
      }
      // And after it: a sign-out that read the earlier mark while the code was checked now leaves this one.
      this.#h.leftover.mark();
      // Cancelled while the code was checked.
      if (!current()) return this.#dropLate(clerk);
      await this.#confirmed(clerk, methods, adding, current);
    });
  }

  async newEmail(address: string): Promise<void> {
    const to = address.trim();
    await this.#step(["new-email", "new-code"], async ({ methods, adding, current }) => {
      if (!this.#sameUser(methods)) return this.#fail(adding, "general");
      await this.#dropNewEmail();
      if (!current()) return;
      // Another tab may have signed Clerk in as someone else while the old address was taken back.
      if (!this.#sameUser(methods)) return this.#fail(adding, "general");
      const added = await methods.addEmail(to);
      if (!current()) return void (await added.remove().catch(() => undefined));
      this.#newEmail = added;
      this.#setAdd({ kind: "new-code", adding: "email", sentTo: to });
    });
  }

  async newEmailCode(code: string): Promise<void> {
    const shown = this.#add;
    if (shown.kind !== "new-code") return;
    await this.#step(["new-code"], async ({ methods, adding, current }) => {
      const added = this.#newEmail;
      if (!added || !this.#sameUser(methods)) return this.#fail(adding, "general");
      // Out of a cancel's reach while the code is checked: the address may be a way in by the time it answers.
      this.#newEmail = null;
      try {
        await added.verify(code.trim());
      } catch (error) {
        if (!current()) return void (await added.remove().catch(() => undefined));
        this.#newEmail = added;
        const problem = codeProblem(error);
        if (!problem) throw error;
        return this.#setAdd({ kind: "new-code", adding: "email", sentTo: shown.sentTo, ...problem });
      }
      if (current()) await this.#end({ kind: "added", adding });
    });
  }

  async cancel(): Promise<void> {
    // A provider's return given up must not be picked up later, under whatever add is then under way.
    this.#stripReturn();
    const { kind } = this.#add;
    if (kind === "none") return;
    if (kind === "added" || kind === "failed" || kind === "in-app") {
      // A failure kept for Try again (offline on the way back) is given up with it.
      this.#forget();
      return this.#setAdd({ kind: "none" });
    }
    await this.#end({ kind: "none" });
  }

  async openSite(): Promise<void> {
    if (this.#add.kind === "in-app") await this.#h.app?.openBrowser(this.#add.url);
  }

  /** The device session ended or changed: nothing read for it, and no add under way for it, is kept. */
  reset(): void {
    this.#read++;
    this.#removing = null;
    this.#readWanted = false;
    this.#list = { kind: "idle" };
    if (this.#add.kind !== "none" || this.#wish()) void this.#end({ kind: "none" }, { reread: false });
    else this.#h.changed();
  }

  /** An add is under way, here or waiting on a provider's return: Clerk's session is its, not a leftover. */
  live(): boolean {
    return this.#wish() !== null || !["none", "added", "failed", "in-app"].includes(this.#add.kind);
  }

  /**
   * Called each time the Account page opens: continues an add the page left for a provider, or clears up one that was
   * abandoned. Null when there is nothing to do, so a plain visit loads nothing.
   */
  resume(): Promise<void> | null {
    if (this.#h.app) return null;
    if (this.#resuming) return this.#resuming;
    const url = this.#h.currentUrl();
    const returned = isAddMethodReturn(url);
    // An add under way on this very page is not abandoned by another visit.
    if (!returned && (!this.#wish() || (this.#add.kind !== "none" && this.#add.kind !== "failed"))) return null;
    const resuming = this.#resume(url, returned).finally(() => {
      if (this.#resuming === resuming) this.#resuming = null;
    });
    this.#resuming = resuming;
    return resuming;
  }

  async #resume(url: string, returned: boolean): Promise<void> {
    const wish = this.#wish();
    // From the address as it is now: the player may have left the page while this waited.
    const strip = (): void => {
      if (returned) this.#stripReturn();
    };
    // A sign-in's own return, or an app's page with no return of ours: only the wish goes here (a session left behind
    // is ended by the mark, which the service checks before trading anything).
    if (!returned && (this.#h.forApp() || isClerkCallbackUrl(url))) {
      strip();
      return this.#forget();
    }
    // Kept, with the address, for Try again.
    if (!this.#h.isOnline()) {
      if (returned && wish) this.#setAdd({ kind: "failed", adding: wish.adding, reason: "offline" });
      return;
    }
    const session = this.#h.session();
    const fresh = wish !== null && this.#h.now() - wish.at < ADD_METHOD_WAIT_MS;
    if (!returned || !wish || !fresh || !session || this.#h.forApp() || session.accountId !== wish.accountId) {
      strip();
      const expired = returned && wish && !fresh;
      // Clerk's session from the page before is still in this browser, so it is loaded to be ended.
      return this.#end(expired ? { kind: "failed", adding: wish.adding, reason: "expired" } : { kind: "none" }, {
        reread: false,
        load: true,
      });
    }
    const attempt = ++this.#attempt;
    const current = () => attempt === this.#attempt;
    this.#setAdd({ kind: "working", adding: wish.adding });
    const clerk = await this.#h.clerk();
    if (!current()) return;
    const methods = clerk?.methods;
    // The marker and the wish stay: the SDK could not be had, so Try again can finish.
    if (!clerk || !methods) return this.#setAdd({ kind: "failed", adding: wish.adding, reason: "offline" });
    try {
      if (wish.step === "confirm") {
        let outcome: ClerkConfirmResult | null = null;
        if (!this.#h.leftover.mark()) return await this.#fail(wish.adding, "general");
        try {
          outcome = await methods.finishConfirm();
        } catch (error) {
          // Loading the SDK may have finished it already; the Worker's check judges the session either way.
          if (codeOf(error) !== "session_exists" || !clerk.session) throw error;
        } finally {
          if (!current()) await this.#dropLate(clerk);
        }
        strip();
        if (!current()) return;
        // The return made a session: remembered again, should another tab's sign-out have cleared the mark.
        if (clerk.session) this.#h.leftover.mark();
        else return await this.#fail(wish.adding, reasonOfConfirm(outcome));
        await this.#confirmed(clerk, methods, wish.adding, current);
      } else {
        strip();
        if (!wish.userId || !wish.externalId || methods.userId !== wish.userId) {
          return await this.#fail(wish.adding, "general");
        }
        const result = await methods.externalResult(wish.externalId);
        if (!current()) return;
        await this.#end(
          result.added
            ? { kind: "added", adding: wish.adding }
            : { kind: "failed", adding: wish.adding, reason: reasonOfClerk(result.code) },
        );
      }
    } catch (error) {
      strip();
      if (current()) await this.#fail(wish.adding, reasonOfClerk(codeOf(error)));
    }
  }

  /** The player confirmed: the Worker says whether that was this account, and only then is anything added. */
  async #confirmed(
    clerk: ClerkPort,
    methods: ClerkMethodsPort,
    adding: SignInMethod,
    current: () => boolean,
  ): Promise<void> {
    const session = this.#h.session();
    const userId = methods.userId;
    const clerkToken = await clerk.session?.getToken();
    if (!current()) return;
    if (!session || !userId || !clerkToken) return this.#fail(adding, "general");
    const checked = await api.checkMethodSignIn(this.#h.api(), session.token, clerkToken);
    if (!current() || !this.#holds(session.token)) return;
    if (!checked.ok) {
      if (checked.failure === "deleting") {
        await this.#end({ kind: "none" }, { reread: false });
        return this.#h.sessionFailure(session.token, "deleting");
      }
      // A 401 here may be Clerk's token rather than our session, so it signs nothing out: the list read that follows
      // says whether the session still stands.
      return this.#fail(adding, reasonOfWorker(checked.failure));
    }
    // Another tab may have signed Clerk in as someone else meanwhile.
    if (methods.userId !== userId) return this.#fail(adding, "general");
    const at = this.#h.now();
    const wish: Wish = { adding, step: "add", accountId: session.accountId, at, userId };
    if (adding === "email") {
      this.#write(wish);
      return this.#setAdd({ kind: "new-email", adding });
    }
    this.#setAdd({ kind: "working", adding });
    const started = await methods.addExternal(strategyOf(adding), this.#returnUrl());
    if (!current()) return;
    if (!this.#write({ ...wish, externalId: started.id })) return this.#fail(adding, "general");
    this.#h.goTo(started.url);
  }

  /**
   * One press of an add: only from the states in `from`, within the ten minutes, with Clerk loaded and `working` shown.
   * Clerk's refusals thrown by `run` end the attempt.
   */
  async #step(
    from: readonly AddMethodStatus["kind"][],
    run: (context: {
      clerk: ClerkPort;
      methods: ClerkMethodsPort;
      adding: SignInMethod;
      current: () => boolean;
    }) => Promise<void>,
  ): Promise<void> {
    const shown = this.#add;
    if (shown.kind === "none" || !from.includes(shown.kind)) return;
    const { adding } = shown;
    const wish = this.#wish();
    if (!wish || this.#h.now() - wish.at >= ADD_METHOD_WAIT_MS) return this.#fail(adding, "expired");
    if (!this.#h.isOnline()) return this.#fail(adding, "offline");
    const attempt = ++this.#attempt;
    const current = () => attempt === this.#attempt;
    this.#setAdd({ kind: "working", adding });
    await this.#cleanup;
    const clerk = await this.#h.clerk();
    if (!current()) return;
    const methods = clerk?.methods;
    if (!clerk || !methods) return this.#fail(adding, "general");
    try {
      await run({ clerk, methods, adding, current });
    } catch (error) {
      if (current()) await this.#fail(adding, reasonOfClerk(codeOf(error)));
    }
  }

  #fail(adding: SignInMethod, reason: AddMethodFailure): Promise<void> {
    return this.#end({ kind: "failed", adding, reason });
  }

  /**
   * The one way an add ends: the wish forgotten, an unverified address taken back, Clerk signed out and, unless
   * `reread` is false, the list read again. The status is set at once; the rest follows. `load`: fetch Clerk to sign it
   * out even though this page never used it.
   */
  async #end(add: AddMethodStatus, { reread = true, load = false } = {}): Promise<void> {
    this.#attempt++;
    this.#forget();
    const email = this.#newEmail;
    this.#newEmail = null;
    this.#setAdd(add);
    const clean = async (): Promise<void> => {
      await email?.remove().catch(() => undefined);
      // Marked: a session may be in this browser though this page never loaded Clerk.
      const wanted = load || this.#h.leftover.marked();
      const clerk = this.#h.loadedClerk() ?? (wanted && this.#h.isOnline() ? await this.#h.clerk() : null);
      if (clerk) await this.#h.leftover.signOut(clerk);
    };
    this.#cleanup = this.#cleanup.then(() => withinClerkWait(clean(), undefined));
    await this.#cleanup;
    if (reread) await this.load();
  }

  async #dropNewEmail(): Promise<void> {
    const email = this.#newEmail;
    this.#newEmail = null;
    await email?.remove().catch(() => undefined);
  }

  #sameUser(methods: ClerkMethodsPort): boolean {
    const userId = this.#wish()?.userId;
    return userId !== undefined && methods.userId === userId;
  }

  // ---- internals ---------------------------------------------------------------------------------------------------

  #stripReturn(): void {
    const url = this.#h.currentUrl();
    if (isAddMethodReturn(url)) this.#h.replaceUrl(withoutCallbackMarker(url));
  }

  #returnUrl(): string {
    return withCallbackMarker(this.#h.returnUrl() ?? accountReturnUrl(this.#h.currentUrl()), "add");
  }

  #accountId(): string {
    return this.#h.session()?.accountId ?? "";
  }

  #holds(token: string): boolean {
    return this.#h.session()?.token === token;
  }

  #wish(): Wish | null {
    try {
      const value = JSON.parse(this.#h.tabStorage.getItem(ADD_METHOD_STORAGE_KEY) ?? "null") as Partial<Wish> | null;
      if (!value || typeof value.at !== "number" || typeof value.accountId !== "string") return null;
      if (value.step !== "confirm" && value.step !== "add") return null;
      if (value.adding !== "google" && value.adding !== "discord" && value.adding !== "email") return null;
      return value as Wish;
    } catch {
      return null;
    }
  }

  #write(wish: Wish): boolean {
    try {
      this.#h.tabStorage.setItem(ADD_METHOD_STORAGE_KEY, JSON.stringify(wish));
      return true;
    } catch {
      return false;
    }
  }

  #forget(): void {
    try {
      this.#h.tabStorage.removeItem(ADD_METHOD_STORAGE_KEY);
    } catch {
      // It runs out on its own.
    }
  }

  #setList(list: SignInMethodsList): void {
    this.#list = list;
    this.#h.changed();
  }

  #setAdd(add: AddMethodStatus): void {
    this.#add = add;
    this.#h.changed();
  }
}
