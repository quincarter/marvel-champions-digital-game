/**
 * The Account page's decisions, off the routed page (`mc-account-route`): every `mc-account` press becomes one call on the
 * `AccountController` (or a change to what the player has typed), through one guard so a second press while an action is
 * out does nothing. It reads the controller on every draw (no controller: the page draws "unavailable"), never keeps account
 * data of its own, and leaves through the visit's `ScreenHost`, so a press after the player left goes nowhere.
 */
import type { AccountEventDetail } from "../../components/account/shared/account-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { accountController, accountStatus, type AccountStore } from "../../shared/stores/account.store.js";
import { isNativeShell } from "../../platform/platform.js";
import type { AccountController } from "../../shared/stores/account.store.types.js";
import type { AccountPageModel } from "../../views/account/mc-account-page/mc-account-page.types.js";
import { SCENES } from "../keys.js";
import { buildAccountPage } from "./page-model.js";

export interface AccountFlowDeps {
  readonly host: ScreenHost;
  readonly store: AccountStore;
  /** The screen that opened Account, which Back returns to (the Title when none said). */
  readonly from?: string;
  readonly backData?: object;
  /** Gets the real controller the first time the page opens (a dynamic import, never at app start); tests pass none. */
  readonly ensureController?: () => Promise<void>;
}

export class AccountFlow {
  readonly #deps: AccountFlowDeps;

  constructor(deps: AccountFlowDeps) {
    this.#deps = deps;
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** Whether the "Sign out of this device?" or the "Delete your account?" question is up. */
  get confirming(): boolean {
    return this.#st.confirmSignOut || this.#st.confirmDelete;
  }

  build(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): AccountPageModel {
    const status = accountStatus();
    const st = this.#st;
    // A typed draft belongs to the step that asked for it: leaving the step drops it.
    if (status.kind !== "signed-out" && status.kind !== "signing-in") {
      st.emailOpen = false;
      st.email = "";
    }
    if (status.kind !== "signing-in") st.code = "";
    // The recovery code shows only while the question that asked for it is up (never kept past it).
    if (status.kind !== "recovery-link") st.recoveryCode = null;
    // An error over the device list (a refused rename) keeps the typed name: Try again goes back to the list with it.
    if (status.kind !== "signed-in" && status.kind !== "error") {
      st.renaming = null;
      st.confirmSignOut = false;
      st.confirmDelete = false;
    }
    return buildAccountPage({
      status,
      state: st,
      size,
      backGlyph: glyphs.glyph("back", ["cancel"], "ink", 44),
      providers: !isNativeShell(),
    });
  }

  /** Loads what the page needs the first time it opens; a page with no controller has nothing to load. */
  open(): void {
    void this.#run(async () => {
      await this.#deps.ensureController?.();
      await accountController()?.open();
    });
  }

  back(): void {
    this.#deps.host.leave(this.#deps.from ?? SCENES.title, this.#deps.backData ?? {});
  }

  /** B or Escape: the question, a rename, or the email step closes first, then the page is left. */
  cancel(): void {
    const st = this.#st;
    if (st.confirmSignOut || st.confirmDelete) {
      st.confirmSignOut = false;
      st.confirmDelete = false;
    } else if (st.renaming) st.renaming = null;
    else if (st.emailOpen && accountStatus().kind === "signed-out") st.emailOpen = false;
    else return this.back();
    this.#deps.store.changed();
  }

  heard(detail: AccountEventDetail): void {
    const st = this.#st;
    const controller = accountController();
    const changed = (): void => this.#deps.store.changed();
    switch (detail.type) {
      case "back":
        return this.back();
      case "retry":
        return controller ? void this.#run(() => controller.open()) : undefined;
      case "email-open":
        st.emailOpen = true;
        return changed();
      case "email-input":
        st.email = detail.value;
        return changed();
      case "code-input":
        st.code = detail.value;
        return changed();
      case "rename-input":
        if (st.renaming) st.renaming = { ...st.renaming, name: detail.value };
        return changed();
      case "rename-start": {
        const device = this.#devices().find((one) => one.id === detail.id);
        if (!device) return;
        st.renaming = { id: device.id, name: device.name };
        return changed();
      }
      case "rename-cancel":
        st.renaming = null;
        return changed();
      case "cancel":
        // Leaves the sign-in under way, or the address step before one began.
        if (accountStatus().kind === "signing-in") controller?.cancelSignIn();
        st.emailOpen = false;
        st.code = "";
        return changed();
      case "recovery-show":
        st.recoveryCode = controller?.recoveryCode() ?? null;
        return changed();
      case "sign-out-this":
        st.confirmSignOut = true;
        return changed();
      case "delete-account":
        st.confirmDelete = true;
        return changed();
      case "delete-finish":
        return controller ? void this.#run(() => controller.deleteAccount()) : undefined;
      case "confirm": {
        const deleting = st.confirmDelete;
        st.confirmSignOut = false;
        st.confirmDelete = false;
        changed();
        if (detail.answer !== "ok" || !controller) return;
        if (deleting) return void this.#run(() => controller.deleteAccount());
        // Signing out of this device always keeps its saves.
        return void this.#run(() => controller.signOut(true));
      }
    }
    if (!controller || st.busy) return;
    this.#heardWithController(detail, controller);
  }

  #heardWithController(detail: AccountEventDetail, controller: AccountController): void {
    const st = this.#st;
    switch (detail.type) {
      case "recovery":
        return void this.#run(() => controller.resolveRecoveryLink(detail.replace));
      case "sign-in":
        return void this.#run(() => controller.signInWith(detail.method));
      case "email-send": {
        const address = st.email.trim();
        if (address) void this.#run(() => controller.emailStart(address));
        return;
      }
      case "code-verify": {
        const code = st.code.trim();
        if (code) void this.#run(() => controller.emailVerify(code));
        return;
      }
      case "rename-save": {
        const renaming = st.renaming;
        const name = renaming?.name.trim();
        if (!renaming || !name) return;
        return void this.#run(async () => {
          await controller.renameDevice(renaming.id, name);
          // Kept on a failure (the status is then an error), so the name is not typed again.
          if (accountStatus().kind === "signed-in") st.renaming = null;
        });
      }
      case "device-sign-out":
        return void this.#run(() => controller.signOutDevice(detail.id));
      case "sign-out-others":
        return void this.#run(() => controller.signOutOthers());
    }
  }

  #devices() {
    const status = accountStatus();
    return status.kind === "signed-in" ? status.devices : [];
  }

  /** One action at a time: its buttons are inert until it answers (a failure lands in the controller's status). */
  async #run(action: () => Promise<void>): Promise<void> {
    const st = this.#st;
    if (st.busy) return;
    st.busy = true;
    this.#deps.store.changed();
    try {
      await action();
    } finally {
      st.busy = false;
      this.#deps.store.changed();
    }
  }
}
