/**
 * Settings ▸ Save data: export everything this device has saved (games, decks, campaigns, unlocks) to a file, or
 * import such a file back. Launched over Settings (`scenes/settings.ts`); Back or Escape stops only this overlay.
 *
 * Importing replaces what's on the device, so a good file first lands on a confirm step inside this overlay
 * (wording from `view/save-data-model.ts`). "Replace" puts the file away and reloads (`save-data/restore-request.ts`), and
 * the new page replaces everything before it opens a store. The I/O lives in `save-data/`; this scene only hands the page
 * its model and calls it.
 *
 * An import that failed, or whose file lists mods this device lacks (issue #1424 §2), leaves that for the app that starts
 * after it (`save-data/pending-mods.ts`): Title opens this overlay again, with the reason, or on the missing-mods step
 * (`save-data/missing-mods.ts`), with Reinstall missing mods (the Mod Store's own install, from its catalog) and Done,
 * which closes it.
 *
 * Send to / Receive from another device (issue #276) move the same file through the sync Worker with a short code:
 * Send shows the code, a QR code of the receive link and a countdown; Receive takes a typed code (or one filled in
 * from a `#receive=` link, `save-data/receive-link.ts`) and lands on the same replace confirm as Import. Wording
 * and the countdown are in `view/save-transfer-model.ts`.
 *
 * **The screen is one custom element**, `mc-save-data-page` (`views/save-data/`), composing the sections in
 * `components/save-data/` (the seven action rows, the replace confirm, Send, Receive, the status line) under an
 * `mc-top-bar`. The scene keeps the press shield, the entrance and exit motion, the focus route, the steps and the I/O.
 */
import Phaser from "phaser";
import "@mc/ui";
import type { TransferCode } from "@mc/sync-worker/protocol";
import "../views/save-data/mc-save-data-page/mc-save-data-page.js";
import type {
  SaveDataActionId,
  SaveDataEventDetail,
  SaveDataPageModel,
  SaveDataStepInput,
} from "../components/save-data/save-data.types.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { SceneRender } from "../dom/scene-render.js";
import { sceneOpen } from "../dom/scene-open.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { hintGlyphOf } from "../dom/hint-glyph.js";
import { t } from "../i18n/translate.js";
import { addPressShield } from "../ui/press-shield.js";
import { OverlayMotion } from "../ui/transitions.js";
import { deliverSaveFile, pickSaveFile } from "../save-data/file-transfer.js";
import { exportSaveData } from "../save-data/save-data.js";
import { listedMods } from "../save-data/synced-mods.js";
import { clearPendingMods, pendingMods, takeRestoreFailure } from "../save-data/pending-mods.js";
import { canReloadPage, requestRestore, RestoreRefused } from "../save-data/restore-request.js";
import { openGamePages } from "../save-data/open-tabs.js";
import { NoTabLocks, OtherSessionsOpen, sessionGate } from "../save-data/session-gate.js";
import { clearStagedMark, dropStagedFile, setStagedMark, stageFile } from "../save-data/staged-restore.js";
import type { SaveFile } from "../save-data/save-file.js";
import { receiveSaveFile, sendSaveFile } from "../save-data/transfer-client.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import {
  badFileStatusOf,
  exportStatusOf,
  modListStatusOf,
  importFailedStatusOf,
  allModsBack,
  modsToInstall,
  NO_STATUS,
  restoreFailedStatusOf,
  type SaveDataStatus,
  type SaveDataStep,
} from "../view/save-data-model.js";
import {
  codeTextOf,
  COPIED_STATUS,
  COPY_FAILED_STATUS,
  countdownOf,
  transferFailureStatusOf,
  sendFailedStatusOf,
  typedCodeOf,
} from "../view/save-transfer-model.js";
import { formFactorFor } from "../view/layout.js";
import { syncService } from "../sync/sync-wiring.js";
import type { SyncLinkAddress } from "../sync/sync-link.js";
import { finishedIdsOf, readConsent, turnOffGlobalStats, turnOnGlobalStats } from "../global-stats/global-consent.js";
import { globalRowFailed } from "../view/global-stats-ui.js";
import { appSession } from "../session.js";
import { isNativeShell, openExternal } from "../platform/platform.js";
import { PRIVACY_URL } from "../site/site-urls.js";
import type { SyncDataSceneData } from "./sync-data.js";
import { bindTextFieldEscape } from "./text-field-escape.js";
import { FocusRoute } from "./focus-route.js";
import { missingModsStepOf, reinstallMissing } from "./save-data/missing-mods.js";
import { composeStep, statusInputOf } from "./save-data/save-data-compose.js";
import { SCENES } from "./keys.js";

export interface SaveDataSceneData {
  /** Opened from a `#receive=` link: land on Receive with this code typed in (the player presses Receive). */
  readonly receive?: TransferCode;
  /** Opened from a `#link=` link: land on Sync across devices asking to join with it (device sync, #276). */
  readonly syncLink?: SyncLinkAddress;
  /** Opened from a Settings search result: the action row to put the ring on. */
  readonly row?: string;
  /** Opened by Title only to offer the mods an import left: with none missing after all, it closes again. */
  readonly offerMods?: boolean;
  /** Opened to install the mods the player's other synced devices have and this one lacks; with none, it closes again. */
  readonly syncedMods?: boolean;
}

export class SaveDataOverlay extends Phaser.Scene {
  readonly #render = new SceneRender(() => sceneOpen(this));
  #route: FocusRoute | null = null;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-save-data-page"]> | null = null;
  #glyphs!: ControlGlyphs;
  #motion = new OverlayMotion();
  #anchor!: Phaser.GameObjects.Graphics;
  #step: SaveDataStep = { kind: "menu" };
  #status: SaveDataStatus = NO_STATUS;
  /** One more each time `#set` sets a status (the page scrolls a new one into view). */
  #statusEvent = 0;
  /** Once a second while a code is showing: the screen is drawn again for the countdown, until the code runs out. */
  #ticker: Phaser.Time.TimerEvent | null = null;
  /** The stop Start presses on the step now showing, or null (the menu and the replace confirm have none). */
  #primary: (() => void) | null = null;
  /** The missing-mods step is being made: nothing is written, so Back leaves. */
  #offering = false;
  /** The mods step lists what other synced devices have, so an import's own list is left alone. */
  #syncedMods = false;
  /** One more each time the overlay opens: a step made for an earlier opening is not shown on this one. */
  #visit = 0;
  /** The caret is in the code field: the route stands aside. */
  #typing = false;
  /** The code field takes the caret when the Receive step is drawn next (a keyboard or mouse player types at once). */
  #focusCode = false;
  #stamp = 0;
  #qr: { readonly link: string; readonly rows: readonly string[] } | null = null;

  constructor() {
    super(SCENES.saveData);
  }

  create(data: SaveDataSceneData = {}): void {
    this.#render.reopen();
    // Phaser hands a later launch with no data this same object again: take the code once.
    this.sys.settings.data = {};
    this.#motion = new OverlayMotion();
    // What an import left for the app after it, shown once; a link's own step goes first and leaves it for the next visit.
    this.#syncedMods = data.syncedMods === true;
    const mods = data.receive || data.syncLink ? null : this.#syncedMods ? listedMods() : pendingMods();
    this.#step = data.receive
      ? { kind: "receive", phase: "typing", input: codeTextOf(data.receive) }
      : { kind: mods === null ? "menu" : "busy" };
    this.#offering = mods !== null;
    this.#visit += 1;
    const failed = data.receive || data.syncLink ? null : takeRestoreFailure();
    this.#status = failed ? restoreFailedStatusOf(failed) : NO_STATUS;
    this.#typing = false;
    this.#focusCode = false;
    const { width, height } = this.scale.gameSize;
    // Swallows presses that land on no control, so none reach Settings underneath.
    addPressShield(this, { x: 0, y: 0, width, height });
    // Nothing drawn: the entrance and exit tween this, and the panel rises and fades with it (`DomRegion.follow`).
    this.#anchor = this.add.graphics();
    const mounted = mountElement(this, "mc-save-data-page", { x: 0, y: 0, width, height });
    this.#mounted = mounted;
    mounted.region.follow(this.#anchor);
    mounted.element.addEventListener("mc-save-data", (event) => this.#heard(event.detail));
    mounted.element.addEventListener("mc-field-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    mounted.element.addEventListener("mc-input", (event) => {
      // Kept in the step so the field can be set again with what was typed; no redraw per key.
      const step = this.#step;
      if (step.kind === "receive" && step.phase === "typing") this.#step = { ...step, input: event.detail.value };
    });
    const unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    // Before the route: A, B or Start takes the caret out of the code field (the route is held while it has one).
    bindTextFieldEscape(
      this,
      () => {
        const field = this.#mounted?.element.codeField;
        return field ? { focused: field.isFocused, blur: () => field.blurInput() } : null;
      },
      () => this.scene.isActive(SCENES.syncData),
    );
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#typing || this.scene.isActive(SCENES.syncData),
      onCancel: () => this.#cancel(),
      // Start is "forward": Receive on the code step, Copy code / New code on the Send step.
      onPause: () => this.#primary?.(),
    });
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    // The Sync row's status line follows the scheduler; a redraw only while this menu is what shows.
    let subscribed = false;
    const unsubscribe = syncService().status.subscribe(() => {
      // Not while the sync overlay is over this one: it shows the status itself, and a redraw here would be wasted.
      if (subscribed && this.sys.isActive() && this.#step.kind === "menu" && !this.scene.isActive(SCENES.syncData)) {
        this.#draw();
      }
    });
    subscribed = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#render.close();
      unsubscribe();
      unbind();
      this.#glyphs.dispose();
      this.scale.off("resize", onResize, this);
      this.#clearTicker();
      this.#mounted = null;
    });
    this.#focusCode = this.#step.kind === "receive" && !this.sys.game.device.input.touch && this.#step.input === "";
    this.#draw(() => {
      if (data.row !== undefined) this.#route?.focusKey(`row:${data.row}`);
      // Said again now that the page is laid out: it scrolls to a new status, which sits under all the rows.
      if (failed) this.#set(this.#step, this.#status);
    });
    // Asked now, so that what answers is fetched and ready by the time an import needs it: without it there is none.
    void openGamePages();
    if (data.syncLink) this.#openSync(data.syncLink);
    if (mods !== null) void this.#offerMods(mods, data.offerMods === true || this.#syncedMods);
  }

  #heard(detail: SaveDataEventDetail): void {
    if (this.#motion.leaving) return;
    switch (detail.type) {
      case "back":
        // Nothing is pressed while a file is being written, uploaded or fetched.
        return this.#held ? undefined : this.#close();
      case "reinstall":
        return void this.#reinstall();
      case "done":
        if (this.#step.kind === "mods" && !this.#working) this.#close();
        return;
      case "action":
        if (this.#working) return;
        return this.#act(detail.id);
      case "menu":
        return this.#set({ kind: "menu" }, NO_STATUS);
      case "replace":
        if (this.#step.kind === "confirm") void this.#replace(this.#step.file);
        return;
      case "copy":
        if (this.#step.kind === "send" && this.#step.phase.kind === "showing") this.#copy(this.#step.phase.code);
        return;
      case "new-code":
        return void this.#send();
      case "receive":
        return void this.#receive();
      case "status-export":
        return void this.#export();
    }
  }

  #act(id: SaveDataActionId): void {
    if (id === "export") void this.#export();
    else if (id === "import") void this.#import();
    else if (id === "send") void this.#send();
    else if (id === "receive") {
      this.#focusCode = !this.sys.game.device.input.touch;
      this.#set({ kind: "receive", phase: "typing", input: "" }, NO_STATUS);
    } else if (id === "sync") this.#openSync();
    else if (id === "privacy") openExternal(PRIVACY_URL);
    else void this.#toggleGlobal();
  }

  /** Sync across devices is its own overlay, over this one. */
  #openSync(link?: SyncLinkAddress): void {
    if (this.scene.isActive(SCENES.syncData) || this.#working) return;
    this.input.enabled = false;
    this.scene.launch(SCENES.syncData, (link ? { link } : {}) satisfies SyncDataSceneData);
    this.scene.get(SCENES.syncData).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.enabled = true;
      if (this.sys.isActive()) this.#draw();
    });
  }

  /**
   * Share anonymous game results (global win rates): on or off, on this device only, with no network. Turning it on
   * hands the finished games so far to `turnOnGlobalStats`, which marks them sent so none of them ever is.
   */
  async #toggleGlobal(): Promise<void> {
    if (this.#step.kind !== "menu" || this.#working) return;
    let saved: boolean;
    if (readConsent() === "on") saved = turnOffGlobalStats();
    else {
      try {
        saved = turnOnGlobalStats(finishedIdsOf(await appSession().store.listSaves()));
      } catch {
        saved = false;
      }
    }
    if (!this.sys.isActive() || this.#step.kind !== "menu") return;
    this.#set({ kind: "menu" }, saved ? NO_STATUS : { tone: "error", text: globalRowFailed() });
  }

  #close(): void {
    if (this.#step.kind === "mods") this.#dropPending();
    this.#motion.exit(this, () => this.scene.stop());
  }

  /** Escape: backs out of the confirm, Send or Receive first, then closes; ignored while something is in flight. */
  #cancel(): void {
    if (this.#held) return;
    if (this.#step.kind === "menu" || this.#step.kind === "mods" || this.#offering) this.#close();
    else this.#set({ kind: "menu" }, NO_STATUS);
  }

  /** A file is being written, uploaded or fetched: nothing can be pressed until it answers. */
  get #working(): boolean {
    const step = this.#step;
    return (
      step.kind === "busy" ||
      (step.kind === "mods" && step.running) ||
      (step.kind === "send" && step.phase.kind === "uploading") ||
      (step.kind === "receive" && step.phase === "fetching")
    );
  }

  /** `#working`, and leaving would walk away from it: everything but the missing-mods step still being made. */
  get #held(): boolean {
    return this.#working && !this.#offering;
  }

  #set(step: SaveDataStep, status: SaveDataStatus): void {
    this.#step = step;
    this.#status = status;
    this.#statusEvent += 1;
    this.#draw();
  }

  async #export(): Promise<void> {
    if (this.#working) return;
    this.#set({ kind: "busy" }, NO_STATUS);
    let error: unknown;
    let file: SaveFile | null = null;
    try {
      file = await exportSaveData();
      await deliverSaveFile(file);
    } catch (caught) {
      error = caught ?? new Error("unknown error");
    }
    if (this.sys.isActive()) this.#set({ kind: "menu" }, exportStatusOf(error, file));
  }

  async #import(): Promise<void> {
    if (this.#step.kind !== "menu") return;
    const picked = await pickSaveFile();
    if (!this.sys.isActive() || picked === null) return;
    if (!picked.ok) this.#set({ kind: "menu" }, badFileStatusOf(picked.error));
    else this.#set({ kind: "confirm", file: picked.file }, NO_STATUS);
  }

  /** Uploads the save and shows its code. Also "New code" once a code has run out. */
  async #send(): Promise<void> {
    // A new code is asked for from the menu, or from a Send screen whose code has run out; never mid-request.
    const from = this.#step;
    if (
      from.kind === "send" ? from.phase.kind !== "showing" || Date.now() < from.phase.expiresAt : from.kind !== "menu"
    )
      return;
    // No service configured: say so without trying, and point at Export.
    if (syncServiceUrl() === null) {
      this.#set({ kind: "menu" }, transferFailureStatusOf({ kind: "unavailable" }));
      return;
    }
    this.#set({ kind: "send", phase: { kind: "uploading" } }, NO_STATUS);
    let sent: Awaited<ReturnType<typeof sendSaveFile>>;
    let mods = NO_STATUS;
    try {
      const file = await exportSaveData();
      mods = modListStatusOf(file);
      sent = await sendSaveFile(file);
    } catch (error) {
      if (this.sys.isActive()) this.#set({ kind: "menu" }, sendFailedStatusOf(error));
      return;
    }
    if (!this.sys.isActive()) return;
    if (sent.ok) {
      this.#set({ kind: "send", phase: { kind: "showing", code: sent.code, expiresAt: sent.expiresAt } }, mods);
    } else this.#set({ kind: "menu" }, transferFailureStatusOf(sent.failure));
  }

  #copy(code: TransferCode): void {
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    const done = (status: SaveDataStatus): void => {
      if (this.sys.isActive() && this.#step.kind === "send") this.#set(this.#step, status);
    };
    if (!clipboard?.writeText) {
      done(COPY_FAILED_STATUS);
      return;
    }
    clipboard.writeText(codeTextOf(code)).then(
      () => done(COPIED_STATUS),
      () => done(COPY_FAILED_STATUS),
    );
  }

  /** Receive's button (and Enter in the field): check the typed code, ask the service, go to the replace confirm. */
  async #receive(): Promise<void> {
    const step = this.#step;
    if (step.kind !== "receive" || step.phase !== "typing") return;
    const typed = typedCodeOf(step.input);
    if ("status" in typed) {
      this.#set(step, typed.status);
      return;
    }
    if (syncServiceUrl() === null) {
      this.#set(step, transferFailureStatusOf({ kind: "unavailable" }));
      return;
    }
    this.#set({ kind: "receive", phase: "fetching", input: step.input }, NO_STATUS);
    let got: Awaited<ReturnType<typeof receiveSaveFile>>;
    try {
      got = await receiveSaveFile(typed.code);
    } catch {
      got = { ok: false, failure: { kind: "unavailable" } };
    }
    if (!this.sys.isActive()) return;
    if (got.ok) this.#set({ kind: "confirm", file: got.file }, NO_STATUS);
    else this.#set({ kind: "receive", phase: "typing", input: step.input }, transferFailureStatusOf(got.failure));
  }

  async #replace(file: SaveFile): Promise<void> {
    this.#set({ kind: "busy" }, NO_STATUS);
    try {
      // Reloads and never comes back here: the new page does the rest, and Title opens this again with what came of it.
      await requestRestore(file, {
        canReload: () => canReloadPage(isNativeShell(), location.href),
        askOthers: () => sessionGate.askOthers(),
        stage: stageFile,
        mark: setStagedMark,
        unmark: clearStagedMark,
        drop: dropStagedFile,
        onLeaving: (leaving) => {
          window.addEventListener("pagehide", leaving);
          return () => window.removeEventListener("pagehide", leaving);
        },
        flush: () => sessionGate.flushed(),
        reload: () => location.reload(),
      });
    } catch (error) {
      if (!this.sys.isActive()) return;
      const reason =
        error instanceof OtherSessionsOpen
          ? "other-tabs"
          : error instanceof NoTabLocks
            ? "no-locks"
            : error instanceof RestoreRefused
              ? error.reason
              : null;
      this.#set({ kind: "menu" }, reason ? restoreFailedStatusOf(reason) : importFailedStatusOf(error));
    }
  }

  /**
   * The list an import left, as the missing-mods step. With nothing on it missing: the menu, or `only`
   * here for it, closed again. The list is kept until the player leaves the step or every mod on it is back, those only
   * the player can add included, so a reload before that offers what is still missing another time.
   */
  async #offerMods(left: unknown, only: boolean): Promise<void> {
    const visit = this.#visit;
    const step = await missingModsStepOf(left).catch(() => null);
    if (visit !== this.#visit || !this.sys.isActive() || this.#motion.leaving) return;
    this.#offering = false;
    if (!step) this.#dropPending();
    if (!step && only && this.#status === NO_STATUS) return this.#close();
    // A failed import's reason, where an earlier one's list was still to be shown.
    this.#set(step ? { ...step, synced: this.#syncedMods } : { kind: "menu" }, this.#status);
  }

  #dropPending(): void {
    if (!this.#syncedMods) clearPendingMods();
  }

  /**
   * Reinstall missing mods (or Try again for the ones that failed): their Mod Store plans, through the store's install,
   * then a load of the active packs so a mod counts as installed only once it loads. Nothing is removed.
   */
  async #reinstall(): Promise<void> {
    const step = this.#step;
    if (step.kind !== "mods" || step.running || modsToInstall(step).length === 0) return;
    this.#set({ ...step, running: true, progress: null }, NO_STATUS);
    const next = await reinstallMissing(step, (done, total) => {
      const now = this.#step;
      if (this.sys.isActive() && now.kind === "mods") this.#set({ ...now, progress: { done, total } }, NO_STATUS);
    }).catch(() => step);
    if (allModsBack(next)) this.#dropPending();
    if (this.sys.isActive()) this.#set(next, NO_STATUS);
  }

  #clearTicker(): void {
    this.#ticker?.remove(false);
    this.#ticker = null;
  }

  /** The once-a-second tick: the countdown line, or a redraw into the expired state. */
  #tick(): void {
    const step = this.#step;
    if (step.kind !== "send" || step.phase.kind !== "showing") return;
    if (countdownOf(step.phase.expiresAt, Date.now()).expired) this.#status = NO_STATUS;
    this.#draw();
  }

  #stepInput(): { readonly input: SaveDataStepInput; readonly order: string[] } {
    this.#clearTicker();
    this.#primary = null;
    const composed = composeStep(this.#step, {
      cancelGlyph: hintGlyphOf(this.#glyphs.glyph("cancel", ["cancel"], "ink", 44)),
      short: this.scale.gameSize.height < 520,
      qr: this.#qr,
    });
    this.#qr = composed.qr;
    const step = this.#step;
    if (step.kind === "send" && step.phase.kind === "showing") {
      const phase = step.phase;
      const expired = countdownOf(phase.expiresAt, Date.now()).expired;
      if (!expired) this.#ticker = this.time.addEvent({ delay: 1000, loop: true, callback: () => this.#tick() });
      this.#primary = expired ? () => void this.#send() : () => this.#copy(phase.code);
    } else if (step.kind === "receive" && step.phase === "typing") this.#primary = () => void this.#receive();
    return composed;
  }

  #draw(after?: () => void): void {
    const mounted = this.#mounted;
    if (this.#motion.leaving || !mounted) return;
    if (after) this.#render.next(after);
    const { region, element } = mounted;
    const { width, height } = this.scale.gameSize;
    const stamp = ++this.#stamp;
    const form = formFactorFor(width, height);
    const phone = form === "phone" || form === "phoneLandscape";
    this.#glyphs.reset();
    const { input, order } = this.#stepInput();
    const status = statusInputOf(this.#status, this.#working);
    const backGlyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
    this.#glyphs.settled();
    const model: SaveDataPageModel = {
      phone,
      bar: {
        title: t("settings.saveData.title"),
        backLabel: phone ? "◂" : "◂ " + t("guide.back"),
        backGlyph: this.#held ? null : hintGlyphOf(backGlyph),
      },
      step: input,
      status,
      statusEvent: this.#statusEvent,
    };
    region.setRect({ x: 0, y: 0, width, height });
    element.model = model;
    // Not drawn anew as `enter` expects: from where it ends, or a draw mid-entrance would end it half way, unseen.
    this.tweens.killTweensOf(this.#anchor);
    this.#anchor.setAlpha(1).setY(0);
    this.#motion.enter(this, { scrim: [], panels: [this.#anchor] });
    void this.#render.render(element, () => {
      if (stamp !== this.#stamp || !this.#mounted) return;
      const stops = focusStopsOf(element, (target) => region.rectOf(target));
      const keys = ["back", ...order, ...(status?.exportLabel ? ["status-export"] : [])];
      this.#route?.set(
        keys.filter((key) => stops.has(key)),
        stops,
      );
      // The code field takes the caret on entering the Receive step, once.
      if (this.#focusCode && element.codeField) {
        this.#focusCode = false;
        element.codeField.focusInput();
      }
    });
  }
}
