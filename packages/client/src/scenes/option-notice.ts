/**
 * "Only one option" (#412) and "No option left" (#1655, no row taken): launched over the Board when a "choose one" took
 * its only option without asking, or had none, listing every option on the card, the one taken marked and each other
 * one disabled with why it was not offered (`view/option-notice.ts`). Nothing is decided here: it is read and
 * dismissed. The scenes underneath take no input while it is up. A choice the same command opened (Work-Life Balance's
 * pick of which ally) waits under it.
 *
 * The box is `mc-option-notice` mounted as an overlay (`scenes/overlay/overlay-scene.ts`); the scene keeps the answers
 * and the queue of notices.
 */
import type { ControlGlyph, ControlGlyphs as ControlGlyphMap, PopupButton } from "@mc/ui";
import "../components/option-notice/mc-option-notice/mc-option-notice.js";
import type { ControlSpecs } from "../dom/control-glyphs.js";
import { t } from "../i18n/translate.js";
import { hit } from "../tokens.js";
import { glyphsFitOverTable } from "../view/glyph-placement.js";
import { glyphsForShortcut } from "../view/input-glyph-model.js";
import { formFactorFor } from "../view/layout.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import type { OptionNotice } from "../view/option-notice.js";
import { SCENES } from "./keys.js";
import { looseTableUnder } from "./overlay/loose-table.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { appSession } from "../session.js";

export interface OptionNoticeData {
  readonly notices: readonly OptionNotice[];
}

/**
 * The scenes under the notice whose pointer input it turns off while it is up. They get it back only once no pad button
 * is held (`holdForPad`): a button pressed to close the notice (Start, A, B) would otherwise read as a fresh press to
 * them, and Start would open Pause.
 */
const BENEATH = [SCENES.board, SCENES.choice, SCENES.online] as const;

/** The specs of several shortcuts side by side, for a glyph that differs by input set. */
const specsOfIds =
  (padIds: readonly ShortcutId[], keyIds: readonly ShortcutId[]): ControlSpecs =>
  (set, snapshot) => {
    const out = (set === "pad" ? padIds : keyIds).flatMap(
      (id) => glyphsForShortcut(id, snapshot.state, snapshot.settings) ?? [],
    );
    return out.length > 0 ? out : null;
  };

export class OptionNoticeOverlay extends OverlayScene<"mc-option-notice"> {
  #notices: readonly OptionNotice[] = [];
  /** A stable identity per notice, so the box says which notice it belongs to. */
  readonly #ids = new WeakMap<OptionNotice, number>();
  #nextId = 1;
  /** The notice the ring was last put on OK for: a redraw of the same one (a glyph changing) keeps the ring where it is. */
  #ringedFor: OptionNotice | null = null;

  constructor() {
    super(SCENES.optionNotice);
  }

  create(data: OptionNoticeData): void {
    this.#notices = data.notices;
    // A (or Enter) presses the focused OK, Start presses it from anywhere, B / Esc dismisses. A pad button still down
    // when it opens fires nothing here: Phaser builds a held Button as pressed.
    // X (G / H on the keyboard) presses "Don't show again" on a notice that offers it.
    this.openOverlay({
      tag: "mc-option-notice",
      silence: BENEATH,
      holdForPad: true,
      motion: true,
      glyphs: true,
      redraw: () => this.#draw(),
      onPress: (key) => {
        const current = this.#notices[0];
        if (key === "ok") this.#dismiss();
        else if (key === "never") {
          if (current?.action) this.#runAction();
          else this.#optOut();
        }
      },
      // The scrim takes the notice away as Esc does; with more waiting, the next one is drawn in its place.
      onDismiss: () => this.#dismiss(),
      route: {
        // The glyphs of OK and "Don't show again" depend on which has the ring: the ring moved, so read them again.
        onFocusChange: () => this.#draw(),
        onCancel: () => this.#dismiss(),
        primary: () => "ok",
        // The right stick scrolls the text when it is taller than the screen.
        onScroll: (_dx, dy) => {
          const scroller = this.scroller;
          if (scroller) scroller.scrollTop += dy;
        },
        onToggle: () => {
          if (this.#notices[0]?.optOut && !this.#notices[0].action) this.#optOut();
        },
      },
    });
    this.#draw();
  }

  #idOf(notice: OptionNotice): number {
    let id = this.#ids.get(notice);
    if (id === undefined) {
      id = this.#nextId++;
      this.#ids.set(notice, id);
    }
    return id;
  }

  /** More notices, from a later command while this one is still up: shown after the ones waiting. */
  queueNotices(notices: readonly OptionNotice[]): void {
    const pending = this.cancelExit();
    this.#notices = [...this.#notices, ...notices];
    this.#draw();
    pending?.();
  }

  /**
   * "Don't show again" (#431): turns the not-offered notices off in Settings (`notOfferedNotices`, where they can be
   * turned back on), and drops the ones waiting; the rest are shown as before.
   */
  #optOut(): void {
    const session = appSession();
    session.settings = { ...session.settings, notOfferedNotices: false };
    this.#notices = [this.#notices[0]!, ...this.#notices.slice(1).filter((notice) => !notice.optOut)];
    this.#dismiss();
  }

  /** The notice's own action (it is dismissed first, so the screen under it is the one the action leaves). */
  #runAction(): void {
    const action = this.#notices[0]?.action;
    this.#dismiss(() => action?.run());
  }

  /** The next notice, or close when this was the last. */
  #dismiss(after?: () => void): void {
    this.#notices = this.#notices.slice(1);
    if (this.#notices.length === 0) {
      // A notice that arrives while this plays its exit takes it back (`queueNotices`), so the exit's end only
      // runs the answer.
      this.close(() => after?.());
      return;
    }
    this.#draw();
    after?.();
  }

  #glyphsFor(notice: OptionNotice, sideLabel: string | null): ControlGlyphMap {
    const { width, height } = this.scale.gameSize;
    const drawer = this.glyphs;
    const glyphs: Record<string, ControlGlyph> = {};
    if (!drawer) return glyphs as ControlGlyphMap;
    drawer.reset();
    // Glyphs are for desktop and tablet landscape (`glyphsFitOverTable`), as every other pop-up.
    if (glyphsFitOverTable(formFactorFor(width, height), looseTableUnder(this))) {
      const focused = this.route?.focused;
      // A on the focused OK; on a pad, Start too (it presses OK from anywhere).
      const ok = drawer.glyph(
        "ok",
        [],
        "ink",
        hit.primary,
        "inside",
        focused === "ok" ? specsOfIds(["activate", "pause"], ["activate"]) : specsOfIds(["pause"], []),
      );
      if (ok) glyphs.ok = ok;
      if (sideLabel) {
        // X (G / H) presses "Don't show again" from anywhere; A when it has the ring. An action has A only.
        const never = drawer.glyph(
          "never",
          [],
          "paper",
          hit.primary,
          "inside",
          focused === "never"
            ? specsOfIds(["activate"], ["activate"])
            : notice.action
              ? () => null
              : specsOfIds(["guide"], ["guide"]),
        );
        if (never) glyphs.never = never;
      }
    }
    drawer.settled();
    return glyphs;
  }

  #draw(): void {
    const notice = this.#notices[0];
    if (!this.overlay || !notice) return;
    const sideLabel = notice.action ? notice.action.label : notice.optOut ? t("notice.dontShowAgain") : null;
    const buttons: PopupButton[] = [
      ...(sideLabel ? [{ key: "never", label: sideLabel, kind: "secondary" as const }] : []),
      {
        key: "ok",
        label: this.#notices.length > 1 ? t("notice.next") : (notice.okLabel ?? t("notice.ok")),
        kind: "primary",
      },
    ];
    this.present(
      (element) => {
        element.model = {
          id: this.#idOf(notice),
          heading: notice.title,
          lead: notice.lead ?? t("notice.onlyOne.lead"),
          rows: notice.rows.map((row) => ({
            kind: row.kind,
            text:
              row.kind === "taken"
                ? t("notice.row.taken", { label: row.label })
                : t("notice.row.unavailable", { label: row.label, why: row.why }),
          })),
          buttons,
          // A notice with an action stacks it above OK, full width: its label is long ("Continue in single player") and a half row clips it.
          stacked: notice.action !== undefined,
          glyphs: this.#glyphsFor(notice, sideLabel),
        };
      },
      {
        order: sideLabel ? ["never", "ok"] : ["ok"],
        then: () => {
          // Opening (and each next notice) puts the ring on OK, so A answers at once. A redraw of the same notice (the ring
          // moving to "Don't show again" changes the glyphs, which redraws) must not take it back.
          if (this.#ringedFor !== notice) {
            this.#ringedFor = notice;
            this.route?.focusKey("ok");
          }
        },
      },
    );
  }
}
