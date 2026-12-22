/**
 * The Account page's decisions, off the routed page (`mc-account-route`): every `mc-account` press becomes one call on the
 * `AccountController` (or a change to what the player has typed), through one guard so a second press while an action is
 * out does nothing. It reads the controller on every draw (no controller: the page draws "unavailable"), never keeps account
 * data of its own, and leaves through the visit's `ScreenHost`, so a press after the player left goes nowhere.
 */
import type { AccountProfileTarget } from "../../components/account/mc-account-profile-links/mc-account-profile-links.types.js";
import type { AccountEventDetail } from "../../components/account/shared/account-events.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import {
  accountBusy,
  accountController,
  accountStatus,
  signInMethodsStatus,
  type AccountStore,
} from "../../shared/stores/account.store.js";
import { returnToApp } from "../../platform/app-links.js";
import { leavePendingMods } from "../../save-data/pending-mods.js";
import { isNativeShell } from "../../platform/platform.js";
import type { AccountController } from "../../shared/stores/account.store.types.js";
import { exportStatusOf } from "../../view/save-data-model.js";
import type { AccountPageModel } from "../../views/account/mc-account-page/mc-account-page.types.js";
import { SCENES } from "../keys.js";
import type { PastGamesSceneData } from "../past-games.js";
import type { PlayerStatsData } from "../player-stats-state.js";
import type { SaveDataSceneData } from "../save-data.js";
import type { SyncDataSceneData } from "../sync-data.js";
import { writeBackupFile } from "./backup-file.js";
import { AccountDataFlow, type ReplaceSaveData, type ReplaceWouldDelete } from "./data-flow.js";
import { forgetReturn } from "./kept-return.js";
import { AccountMethodsFlow } from "./methods-flow.js";
import { AccountMoveFlow, type AccountMoveFlowDeps } from "./move-flow.js";
import { buildAccountPage } from "./page-model.js";
import type { ReadAccountSpace } from "./space-model.js";

export interface AccountFlowDeps {
  readonly host: ScreenHost;
  readonly store: AccountStore;
  /** The screen that opened Account, which Back returns to (the Title when none said). */
  readonly from?: string;
  readonly backData?: object;
  /** Gets the real controller the first time the page opens (a dynamic import, never at app start); tests pass none. */
  readonly ensureController?: () => Promise<void>;
  /** "Replace my account's data" (imported when pressed); tests pass a fake. */
  readonly replaceSaveData?: ReplaceSaveData;
  /** "Cloud space used"; with none, no line is drawn. */
  readonly readSpace?: ReadAccountSpace;
  readonly replaceWouldDelete?: ReplaceWouldDelete;
  /** "Move to another account"; with none, nothing of it is drawn. */
  readonly move?: AccountMoveFlowDeps;
}

export class AccountFlow {
  readonly #deps: AccountFlowDeps;
  /** The action `st.busy` stands for. */
  #running: object | null = null;
  /** A sign-out of this device or an account deletion is in flight: nothing may navigate away under it. */
  #ending = false;
  readonly #data: AccountDataFlow;
  readonly #methods: AccountMethodsFlow;
  readonly #move: AccountMoveFlow;

  constructor(deps: AccountFlowDeps) {
    this.#deps = deps;
    this.#data = new AccountDataFlow(deps.store, deps);
    this.#methods = new AccountMethodsFlow(deps.store, deps.readSpace);
    this.#move = new AccountMoveFlow(deps.store, (action) => this.#end(action), deps.move);
  }

  get #st() {
    return this.#deps.store.st;
  }

  /** Whether a question is up: sign out, delete, remove a sign-in method or remove the moved games. */
  get confirming(): boolean {
    const { methods, move } = this.#st.data;
    const moveAsk = move.confirmRemove || move.confirmDrop !== null;
    return this.#st.confirmSignOut || this.#st.confirmDelete || methods.removeAsk !== null || moveAsk;
  }

  /** Called after each draw: asks for what the signed-in page shows, and lands the focus on a new step. */
  follow(): void {
    this.#methods.follow(accountStatus());
    this.#move.follow(accountStatus());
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
    // The code the website gave is typed only while the app waits for it.
    if (status.kind !== "app-waiting") st.appCode = "";
    // The recovery code shows only while the question that asked for it is up (never kept past it).
    if (status.kind !== "recovery-link") st.recoveryCode = null;
    // The existing-saves question's own state goes with it. `backingUp` stays until the export settles.
    if (status.kind !== "existing-saves") {
      st.existingAnswer = null;
      st.backupStatus = null;
    }
    // An import belongs to the signed-in page (an error keeps it for Try again).
    if (status.kind !== "signed-in" && status.kind !== "error") {
      st.data.importing = null;
      st.data.held = null;
      st.data.status = null;
      st.data.missingMods = [];
    }
    // An error over the device list (a refused rename) keeps the typed name: Try again goes back to the list with it.
    if (status.kind !== "signed-in" && status.kind !== "error") {
      st.renaming = null;
      st.confirmSignOut = false;
      st.confirmDelete = false;
    }
    return buildAccountPage({
      status,
      // Busy follows the account operation (the service's, which outlives this visit) or this visit's own load.
      state: { ...st, busy: this.#busy() },
      size,
      backGlyph: glyphs.glyph("back", ["cancel"], "ink", 44),
      // No controller yet: an installed app must not flash Google and Discord before it loads.
      inApp: accountController()?.inApp() ?? isNativeShell(),
      forApp: accountController()?.forApp() ?? false,
      methods: signInMethodsStatus(),
      online: typeof navigator === "undefined" || navigator.onLine !== false,
    });
  }

  /** Where the focus should go on the step just drawn, once. */
  takeLanding(): AccountStore["st"]["data"]["landing"] {
    const { landing } = this.#st.data;
    this.#st.data.landing = null;
    return landing;
  }

  /** Loads what the page needs the first time it opens; a page with no controller has nothing to load. */
  open(): void {
    void this.#run(async () => {
      await this.#deps.ensureController?.();
      await accountController()?.open();
    });
  }

  back(): void {
    // On "This device already has saves", Back (and its B or Escape) answers Cancel and stays on the page.
    if (accountStatus().kind === "existing-saves") return this.#answerExisting("cancel");
    // The checklist, then the preview, close before the page is left.
    if (accountStatus().kind === "signed-in" && this.#data.stepBack()) return;
    if (this.#move.stepBack()) return;
    accountController()?.leavePage();
    forgetReturn();
    this.#deps.host.leave(this.#deps.from ?? SCENES.title, this.#deps.backData ?? {});
  }

  /** B or Escape: the question, a rename, or the email step closes first, then the page is left. */
  cancel(): void {
    const st = this.#st;
    const kind = accountStatus().kind;
    if (kind === "existing-saves" || (kind === "signed-in" && st.data.importing)) return this.back();
    if (this.confirming) {
      this.#clearQuestions();
    } else if (kind === "signed-in" && this.#methods.stepBack()) return;
    else if (kind === "app-waiting") this.#cancelSignIn();
    else if (st.renaming) st.renaming = null;
    else if (st.emailOpen && accountStatus().kind === "signed-out") st.emailOpen = false;
    else return this.back();
    this.#deps.store.changed();
  }

  /** One question at a time: opening one closes whatever else was asked. */
  #clearQuestions(): void {
    const st = this.#st;
    st.confirmSignOut = false;
    st.confirmDelete = false;
    st.data.methods.removeAsk = null;
    st.data.move.confirmRemove = false;
    st.data.move.confirmDrop = null;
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
      case "app-code-input":
        st.appCode = detail.value;
        return changed();
      case "app-return": {
        // Straight from the press (a phone's browser only follows a link a tap made), so before any guard or await.
        const status = accountStatus();
        if (status.kind === "app-code") returnToApp(status.link);
        return;
      }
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
      case "cancel": {
        // Leaves the sign-in under way, or the address step before one began.
        const kind = accountStatus().kind;
        if (kind === "signing-in" || kind === "app-waiting") this.#cancelSignIn();
        st.emailOpen = false;
        st.code = "";
        st.appCode = "";
        return changed();
      }
      case "recovery-show":
        st.recoveryCode = controller?.recoveryCode() ?? null;
        return changed();
      case "sign-out-this":
        this.#clearQuestions();
        st.confirmSignOut = true;
        return changed();
      case "delete-account":
        this.#clearQuestions();
        st.confirmDelete = true;
        return changed();
      case "delete-finish":
        return controller ? void this.#end(() => controller.deleteAccount()) : undefined;
      case "existing-saves":
        return this.#answerExisting(detail.choice);
      case "existing-backup":
        return void this.#backup();
      case "data-mods":
      case "data-export":
      case "data-import":
      case "import-choice":
      case "pick-toggle":
      case "pick-all":
      case "pick-add":
      case "pick-cancel":
      case "replace-backup":
      case "replace-confirm":
      case "replace-cancel":
        return this.#heardData(detail);
      case "methods-retry":
      case "method-remove":
      case "method-add":
      case "method-confirm-with":
      case "method-input":
      case "method-submit":
      case "method-new-code":
      case "method-cancel":
      case "method-open-site":
        // Not gated on `#busy`: these sit beside the controller's operations (`open()` still loading, say), and every
        // button drawn must work.
        if (accountStatus().kind !== "signed-in") return;
        // These two can leave for a provider, which would cut a sign-out or an account deletion short.
        if (this.#ending && (detail.type === "method-confirm-with" || detail.type === "method-submit")) return;
        if (detail.type === "method-remove") this.#clearQuestions();
        return this.#methods.heard(detail);
      case "move":
      case "move-toggle":
      case "move-filter":
      case "move-older":
      case "move-day":
        // Leaving a step and cancelling the move always land.
        if (detail.type === "move" && (detail.action === "back" || detail.action === "cancel")) {
          if (detail.action === "cancel") this.#clearQuestions();
          return this.#move.heard(detail);
        }
        if (detail.type === "move" && detail.action === "remove") this.#clearQuestions();
        return this.#busy() || this.#data.locked ? undefined : this.#move.heard(detail);
      case "profile-link":
        // Never while an account action runs: a link mid sign-in or deletion would leave it half done.
        return this.#busy() || this.#data.locked ? undefined : this.#openProfile(detail.target);
      case "confirm": {
        // In the order the page shows them (`page-model.ts`), so the answer is to the question on screen.
        if (!st.confirmSignOut && !st.confirmDelete) {
          if (st.data.methods.removeAsk) return this.#methods.answerRemove(detail.answer === "ok");
          if (st.data.move.confirmRemove) return this.#move.answerRemove(detail.answer === "ok");
          if (st.data.move.confirmDrop) return this.#move.answerDrop(detail.answer === "ok");
          return;
        }
        const deleting = st.confirmDelete;
        st.confirmSignOut = false;
        st.confirmDelete = false;
        changed();
        if (detail.answer !== "ok" || !controller) return;
        if (deleting) return void this.#end(() => controller.deleteAccount());
        // Signing out of this device always keeps its saves.
        return void this.#end(() => controller.signOut(true));
      }
    }
    if (!controller || this.#busy()) return;
    this.#heardWithController(detail, controller);
  }

  /** "Your data": only on the signed-in page, and never while an account action runs. */
  #heardData(detail: AccountEventDetail): void {
    if (this.#busy() || accountStatus().kind !== "signed-in") return;
    switch (detail.type) {
      case "data-mods":
        return this.#offerMods();
      case "data-export":
        return void this.#data.export();
      case "data-import":
        return void this.#data.pick();
      case "import-choice":
        return this.#data.choose(detail.choice);
      case "pick-toggle":
        return this.#data.toggle(detail.id);
      case "pick-all":
        return this.#data.pickAll(detail.all);
      case "pick-add":
        return this.#data.addPicked();
      case "replace-backup":
        return void this.#data.export();
      case "replace-confirm":
        return void this.#data.replace();
      case "pick-cancel":
      case "replace-cancel":
        return void this.#data.stepBack();
    }
  }

  /** The reinstall step Settings > Save data shows after its own import, for the mods this file lists. */
  #offerMods(): void {
    const { missingMods, busy } = this.#st.data;
    const { host } = this.#deps;
    if (busy || missingMods.length === 0 || host.isActive(SCENES.saveData)) return;
    leavePendingMods(missingMods);
    host.launch(SCENES.saveData, { offerMods: true } satisfies SaveDataSceneData);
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
      case "app-browser":
        return void this.#run(() => controller.signInInBrowser());
      case "app-code-submit": {
        const code = st.appCode.trim();
        if (code) void this.#run(() => controller.redeemAppCode(code));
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

  /** Ignored while an answer or the backup is out: once answered, the question can't be cancelled. */
  #answerExisting(choice: "replace" | "merge" | "cancel"): void {
    const controller = accountController();
    const st = this.#st;
    if (!controller || this.#busy() || st.backingUp || accountStatus().kind !== "existing-saves") return;
    st.existingAnswer = choice;
    st.backupStatus = null;
    void this.#run(() => controller.resolveExistingSaves(choice));
  }

  /** The same export as Settings > Save data. The question stays up; one at a time. */
  async #backup(): Promise<void> {
    const st = this.#st;
    if (st.backingUp || this.#busy() || accountStatus().kind !== "existing-saves") return;
    st.backingUp = true;
    st.backupStatus = null;
    this.#deps.store.changed();
    const { file, error } = await writeBackupFile();
    st.backingUp = false;
    if (accountStatus().kind === "existing-saves") st.backupStatus = exportStatusOf(error, file);
    this.#deps.store.changed();
  }

  /**
   * The profile hub's links. Cloud sync and Save data open as overlays over this page (their Back closes them and the
   * page is as it was); Your stats and Past games take Back to this page, which takes Back to where Account was
   * opened; the Trophy Room has no way to name a return, so its Back goes to the Title. Never gated on an account.
   */
  #openProfile(target: AccountProfileTarget): void {
    const { host, from, backData } = this.#deps;
    const controller = accountController();
    // What the next screen's Back hands to this page, so this page's own Back still returns to where it was opened.
    const here = { ...(from ? { from } : {}), ...(backData ? { backData } : {}) };
    switch (target) {
      case "cloud-sync":
        if (!host.isActive(SCENES.syncData)) host.launch(SCENES.syncData, {} satisfies SyncDataSceneData);
        return;
      case "save-data":
        if (!host.isActive(SCENES.saveData)) host.launch(SCENES.saveData, {} satisfies SaveDataSceneData);
        return;
      case "stats":
        controller?.leavePage();
        return host.leave(SCENES.playerStats, { from: SCENES.account, backData: here } satisfies PlayerStatsData);
      case "past-games":
        controller?.leavePage();
        return host.leave(SCENES.pastGames, { from: SCENES.account, backData: here } satisfies PastGamesSceneData);
      case "trophies":
        controller?.leavePage();
        forgetReturn();
        return host.leave(SCENES.trophyRoom, {});
    }
  }

  #busy(): boolean {
    return this.#st.busy || accountBusy();
  }

  #devices() {
    const status = accountStatus();
    return status.kind === "signed-in" ? status.devices : [];
  }

  /** The service lets go of the sign-in at once, so this page does too: its other buttons work again straight away. */
  #cancelSignIn(): void {
    accountController()?.cancelSignIn();
    this.#running = null;
    this.#st.busy = false;
  }

  /** `#run` for what ends the account's session here. */
  async #end(action: () => Promise<void>): Promise<void> {
    if (this.#st.busy) return;
    this.#ending = true;
    try {
      await this.#run(action);
    } finally {
      this.#ending = false;
    }
  }

  /** One action at a time: its buttons are inert until it answers (a failure lands in the controller's status). */
  async #run(action: () => Promise<void>): Promise<void> {
    const st = this.#st;
    if (st.busy) return;
    const run = {};
    this.#running = run;
    st.busy = true;
    this.#deps.store.changed();
    try {
      await action();
    } finally {
      // Not for an action Cancel let go of: another one may be running by now.
      if (this.#running === run) {
        this.#running = null;
        st.busy = false;
        this.#deps.store.changed();
      }
    }
  }
}
