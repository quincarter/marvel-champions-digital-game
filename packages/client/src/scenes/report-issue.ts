/**
 * "Report an issue" (#176): opened by the Report button in the top bar (`scenes/report-button.ts`), over
 * whatever screen or overlay is up, in a game or not.
 *
 * Three steps, in the order a report needs them: snap a screenshot (this device's shortcut, and a button that hides
 * the panel for a few seconds so the picture shows the problem rather than this panel), save the log (copy it, or
 * download it as a file), then open a prefilled new-issue page on GitHub to paste or attach both. What the log holds
 * is `view/issue-report.ts`.
 *
 * While it is up, every other scene's input is off (and back on when it closes, once no pad button is held, for the
 * scenes it turned off), the same rule every pop-up follows (`scenes/overlay/silenced-input.ts`).
 */
import { shownLines } from "../view/log-words.js";
import { cardLanguage } from "../art/card-language.js";
import { artLanguageNow } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { copyText, downloadText } from "../ui/report-export.js";
import { debugSnapshot } from "../ui/debug-dump.js";
import { formFactorFor } from "../view/layout.js";
import { appVersionText, buildCommit } from "../view/app-version.js";
import { reportReplayLink, withinTime } from "../replay/report-replay.js";
import { knownSteamInstall } from "../platform/steam-install.js";
import {
  DECK_REQUEST_URL,
  DISCORD_INVITE_URL,
  FEATURE_REQUEST_URL,
  issueReportFileName,
  issueReportText,
  newIssueUrl,
  networkLinesOf,
  handOrderLineOf,
  playAreaOrderLineOf,
  playLineOf,
  screenshotDeviceOf,
  screenshotTipOf,
  type ReportEnvironment,
  type ReportInput,
} from "../view/issue-report.js";
import { CLIENT_VERSION } from "../version.js";
import { detectPlatform, openExternal } from "../platform/platform.js";
import { appSession } from "../session.js";
import { REPORT_ORDER, reportIssueModelOf } from "../view/report-issue-model.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { displayLineOf } from "../platform/screen-settings.js";
import { layoutLinesOf } from "../platform/layout-snapshot.js";
import { roomState } from "../platform/room.js";
import { ReplayTransportOverlay } from "./replay-transport.js";

/** How long "Hide for a screenshot" keeps the panel away. A tap anywhere brings it back sooner. */
const HIDE_MS = 5_000;

/**
 * The scene mounts `mc-report-issue` (`@mc/ui`) as an overlay region, so the screen under it stays shown beneath its
 * scrim, sets its model and handles its `mc-activate`; the element and its step elements draw the dialog.
 */
export class ReportIssueOverlay extends OverlayScene<"mc-report-issue"> {
  /** What each control does, by its focus stop's key. */
  #actions = new Map<string, () => void>();
  #feedback = "";
  /** A Download log save is under way; another press waits for it. */
  #saving = false;
  /** The game shared as a replay (#693), asked for as the panel opens; the link once it has come back, else null. */
  #replayLink: Promise<string | null> = Promise.resolve(null);
  #replayLinkNow: string | null = null;
  #hideTimer: Phaser.Time.TimerEvent | null = null;
  /** Brings the panel back while it is hidden for a screenshot (a tap does it; so does any pad button or key). */
  #restore: (() => void) | null = null;

  constructor() {
    super(SCENES.reportIssue);
  }

  create(): void {
    this.#feedback = "";
    // Shared now, while the player reads the panel, so Copy, Download and Report a bug carry it without waiting.
    this.#replayLinkNow = null;
    this.#replayLink = reportReplayLink(appSession().store);
    void this.#replayLink.then((link) => {
      this.#replayLinkNow = link;
    });
    this.scene.get(SCENES.reportButton)?.sys.setVisible(false);
    // Under the panel Phaser still hits a press: the shield keeps it from reaching the screen under.
    this.openOverlay({
      tag: "mc-report-issue",
      silence: { where: (scene) => scene.scene.key !== SCENES.reportButton },
      // Given back only once no pad button is held: the press that closed this panel (B) would look like a fresh press
      // to the screen under it the moment its input came back, and close that too (B on the Trophy Room left both).
      holdForPad: true,
      glyphs: true,
      redraw: () => this.#draw(),
      onPress: (key) => this.#actions.get(key)?.(),
      route: {
        // B, Start and A bring a hidden panel back first; otherwise B closes it and Start files the bug report.
        onCancel: () => (this.#restore ? this.#restore() : this.scene.stop()),
        onPause: () => (this.#restore ? this.#restore() : this.#openIssue()),
        primary: () => (this.#restore ? "restore" : null),
      },
    });
    this.events.once("shutdown", () => {
      this.#hideTimer?.remove();
      this.#hideTimer = null;
      this.scene.get(SCENES.reportButton)?.sys.setVisible(true);
    });
    this.#draw();
  }

  #environment(): ReportEnvironment {
    const { width, height } = this.scale.gameSize;
    const platform = detectPlatform();
    return {
      version: appVersionText(CLIENT_VERSION, platform, buildCommit(), cardLanguage(), knownSteamInstall() !== null),
      platform,
      cardLanguage: artLanguageNow(),
      userAgent: navigator.userAgent,
      viewport: { width, height },
      formFactor: formFactorFor(width, height),
      ...displayLineOf(width, height, "gl" in this.game.renderer),
      layout: layoutLinesOf(this.game),
      play: playLineOf(roomState(), this.#viewing()),
      playAreaOrder: playAreaOrderLineOf(appSession().settings.playAreaOrder),
      handOrder: handOrderLineOf(appSession().settings.handOrder),
      network: networkLinesOf(roomState()),
      screens: this.scene.manager
        .getScenes(true)
        .filter((scene) => scene !== this && scene.sys.settings.visible && scene.scene.key !== SCENES.reportButton)
        .map((scene) => scene.scene.key),
      at: new Date().toISOString(),
    };
  }

  /** The replay transport's live game or replay, when it is open under the panel. */
  #viewing(): "live" | "replay" | null {
    const transport = this.scene.get(SCENES.replayTransport);
    return transport instanceof ReplayTransportOverlay && transport.sys.isActive() ? transport.viewing : null;
  }

  #report(): ReportInput {
    const session = appSession();
    const state = session.store.state;
    const game = state.game;
    return {
      environment: this.#environment(),
      game:
        game === null
          ? null
          : {
              seed: state.config?.seed ?? null,
              round: game.round ?? null,
              step: game.step ?? null,
              lines: shownLines(session.gameLog),
              config: state.config,
              commands: state.commandTrail.map((entry) => ({ playerId: entry.playerId, command: entry.command })),
              adjusted: state.adjusted,
            },
      snapshot: debugSnapshot(this.game),
      replayLink: this.#replayLinkNow,
    };
  }

  /** The report once its replay link is in, or after `REPORT_LINK_WAIT_MS` without it. */
  async #reportWithLink(): Promise<ReportInput> {
    this.#replayLinkNow = await withinTime(this.#replayLink);
    return this.#report();
  }

  #copy(): void {
    void this.#reportWithLink()
      .then((report) => copyText(issueReportText(report)))
      .then((copied) => {
        if (!this.sys.isActive()) return;
        this.#say(copied ? t("report.copied") : t("report.copyFailed"));
      });
  }

  #download(): void {
    const fileName = issueReportFileName(new Date());
    // One save at a time: Android's Save dialog takes a moment to cover the panel.
    if (this.#saving) return;
    this.#saving = true;
    void this.#reportWithLink()
      .then((report) => downloadText(issueReportText(report), fileName))
      .then(
        (saved) => {
          if (saved && this.sys.isActive()) this.#say(t("report.saved", { file: fileName }));
        },
        () => {
          if (this.sys.isActive()) this.#say(t("report.saveFailed"));
        },
      )
      .finally(() => {
        this.#saving = false;
      });
  }

  #openIssue(): void {
    // Opened at once (a popup must follow the press), with the replay link when it has already come back.
    openExternal(newIssueUrl(this.#environment(), this.#replayLinkNow));
  }

  /** Hides the panel (and the Report button) so a screenshot shows the screen underneath; back after `HIDE_MS` or a tap. */
  #hideForScreenshot(): void {
    if (this.#hideTimer) return;
    this.sys.setVisible(false);
    const back = (): void => {
      this.#hideTimer?.remove();
      this.#hideTimer = null;
      this.#restore = null;
      this.input.off("pointerup", back);
      if (!this.sys.isActive()) return;
      this.sys.setVisible(true);
      this.#draw();
    };
    this.#hideTimer = this.time.delayedCall(HIDE_MS, back);
    this.#restore = back;
    // The press that hid the panel is still going up: listen from the next frame on.
    this.time.delayedCall(0, () => this.input.once("pointerup", back));
    // No stop is on the route (no ring over the screenshot); A reaches this one through the primary.
    this.route?.set([], new Map([["restore", { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: back }]]));
  }

  #say(message: string): void {
    this.#feedback = message;
    this.#draw();
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    const { width, height } = this.scale.gameSize;
    glyphs.reset();
    const glyph = glyphs.glyph("close", ["cancel"], "paper", 44, "left");
    this.#actions = new Map<string, () => void>([
      ["close", () => this.scene.stop()],
      ["hide", () => this.#hideForScreenshot()],
      ["copy", () => this.#copy()],
      ["download", () => this.#download()],
      ["github", () => this.#openIssue()],
      ["feature", () => openExternal(FEATURE_REQUEST_URL)],
      ["deck", () => openExternal(DECK_REQUEST_URL)],
      ["discord", () => openExternal(DISCORD_INVITE_URL)],
    ]);
    this.present(
      (element) => {
        element.model = reportIssueModelOf(
          { width, height },
          screenshotTipOf(screenshotDeviceOf(navigator.userAgent)),
          this.#feedback,
          glyph ? { close: glyph } : undefined,
        );
        glyphs.settled();
      },
      { order: REPORT_ORDER },
    );
  }
}
