/**
 * The Account page's "Ways to sign in" and cloud space decisions (issue #1159), off `AccountFlow`: what to ask for once
 * the page is signed in, where the focus goes after each step, and one controller call per press.
 */
import type { AccountEventDetail } from "../../components/account/shared/account-events.types.js";
import { accountController, signInMethodsStatus, type AccountStore } from "../../shared/stores/account.store.js";
import type { AccountStatus, SignInMethodsStatus } from "../../shared/stores/account.store.types.js";
import { methodTitle } from "./methods-model.js";
import type { ReadAccountSpace } from "./space-model.js";

export type MethodsEvent = Extract<AccountEventDetail, { type: `method${string}` }>;

/** The first of these that is drawn takes the focus on a new add step. */
const STEP_FOCUS = [
  "method-resend",
  "method-field",
  "method-confirm:google",
  "method-confirm:discord",
  "method-site",
  "method-again",
  "method-cancel",
] as const;
const LIST_FOCUS = ["method-add:google", "method-add:discord", "method-add:email", "methods-retry"] as const;

export class AccountMethodsFlow {
  readonly #store: AccountStore;
  readonly #readSpace: ReadAccountSpace | undefined;
  /** The space read whose answer counts. */
  #read = 0;

  constructor(store: AccountStore, readSpace?: ReadAccountSpace) {
    this.#store = store;
    this.#readSpace = readSpace;
  }

  get #st() {
    return this.#store.st.data.methods;
  }

  /** Called after every draw: asks once per sign-in, and moves the focus when the step changed. */
  follow(status: AccountStatus): void {
    const st = this.#st;
    // An error over the signed-in page (a refused rename) is still signed in.
    if (status.kind === "error") return;
    if (status.kind !== "signed-in") {
      this.#forget(null);
      return;
    }
    const { busy } = this.#store.st.data.move;
    // A move's add and removal change what the account's space holds, as an import does.
    const writing = this.#store.st.data.writing || busy === "deliver" || busy === "remove";
    // Another tab can swap the account in place, with the page signed in throughout.
    if (st.askedFor !== status.accountId) {
      this.#forget(status.accountId);
      void accountController()?.loadMethods?.();
      st.spaceDue = true;
    } else if (st.wrote && !writing) st.spaceDue = true;
    st.wrote = writing;
    if (typeof navigator !== "undefined" && navigator.onLine === false) st.spaceDue = true;
    else if (st.spaceDue) {
      st.spaceDue = false;
      this.#space();
    }
    this.#followStep(signInMethodsStatus());
  }

  /** Drops what belonged to the account before, and any space read still out for it. */
  #forget(account: string | null): void {
    const st = this.#st;
    st.askedFor = account;
    st.space = null;
    st.removeAsk = null;
    st.draft = "";
    st.step = "none";
    st.removing = null;
    this.#read++;
  }

  #followStep({ list, add }: SignInMethodsStatus): void {
    const st = this.#st;
    const removing = list.kind === "ready" ? (list.removing ?? null) : null;
    const mark =
      "codeExpired" in add && add.codeExpired ? ":expired" : "wrongCode" in add && add.wrongCode ? ":again" : "";
    const step = add.kind === "none" ? "none" : `${add.kind}:${add.adding}${mark}`;
    const removed = st.removing !== null && removing === null;
    st.removing = removing;
    if (step === st.step && !removed) return;
    if (step !== st.step) st.draft = "";
    st.step = step;
    this.#store.st.data.landing = { focus: step === "none" ? LIST_FOCUS : STEP_FOCUS, reveal: "methods" };
    this.#store.changed();
  }

  #space(): void {
    const read = ++this.#read;
    void this.#readSpace?.()
      .catch(() => null)
      .then((space) => {
        if (read !== this.#read) return;
        this.#st.space = space;
        this.#store.changed();
      });
  }

  /** B or Escape: an add step under way closes first. */
  stepBack(): boolean {
    if (signInMethodsStatus().add.kind === "none") return false;
    void accountController()?.cancelAddMethod?.();
    return true;
  }

  /** The answer to "Remove {method}?". */
  answerRemove(ok: boolean): void {
    const ask = this.#st.removeAsk;
    this.#st.removeAsk = null;
    this.#store.changed();
    if (ok && ask) void accountController()?.removeMethod?.(ask.id);
  }

  heard(detail: MethodsEvent): void {
    const controller = accountController();
    const st = this.#st;
    const { list, add } = signInMethodsStatus();
    switch (detail.type) {
      case "methods-retry":
        return void controller?.loadMethods?.();
      case "method-remove": {
        const method = list.kind === "ready" ? list.methods.find((one) => one.id === detail.id) : undefined;
        if (!method?.removable) return;
        st.removeAsk = { id: method.id, name: methodTitle(method) };
        return this.#store.changed();
      }
      case "method-add":
        return void controller?.addMethod?.(detail.kind);
      case "method-confirm-with":
        return void controller?.confirmWith?.(detail.provider);
      case "method-input":
        st.draft = detail.value;
        return this.#store.changed();
      case "method-submit": {
        const typed = st.draft.trim();
        if (!typed) return;
        if (add.kind === "confirm") return void controller?.confirmEmail?.(typed);
        if (add.kind === "confirm-code") return void controller?.confirmCode?.(typed);
        if (add.kind === "new-email") return void controller?.newEmail?.(typed);
        if (add.kind === "new-code") return void controller?.newEmailCode?.(typed);
        return;
      }
      case "method-new-code":
        if (add.kind === "confirm-code") return void controller?.confirmEmail?.(add.sentTo);
        if (add.kind === "new-code") return void controller?.newEmail?.(add.sentTo);
        return;
      case "method-cancel":
        return void controller?.cancelAddMethod?.();
      case "method-open-site":
        return void controller?.openAccountSite?.();
    }
  }
}
