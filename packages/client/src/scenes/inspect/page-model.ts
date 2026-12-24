/**
 * Everything `mc-inspect-page` shows, assembled from the view model, the scene's state and the table's answers. The
 * scene sets the result on the page; the page decides nothing and measures nothing.
 */
import type { PictureSource } from "@mc/ui";
import { t } from "../../i18n/translate.js";
import type {
  InspectGlyphedLabel,
  InspectPageInput,
  InspectRulesInput,
  InspectStepperInput,
} from "../../components/inspect/shared/inspect.types.js";
import {
  panelArtAspect,
  rulesPanelMode,
  sheetArtAspect,
  type InspectMode,
  type ScanSize,
} from "../../view/inspect-mode.js";
import { panelActions, sheetActions, type BuiltActions } from "./actions-model.js";
import { cardFaceOf } from "./card-model.js";
import type { InspectContext, InspectOps } from "./context.js";
import { panelSectionCount, panelSections, sheetHeader, sheetSections } from "./sections-model.js";

export interface PageOptions {
  readonly mode: InspectMode;
  /** A portrait phone: the scan spans the sheet. */
  readonly stacked: boolean;
  /** The sheet's Full rules text was pressed. */
  readonly expanded: boolean;
  /** The scan for the picture box, once the scene has it (null: none yet, or none at all). */
  readonly picture: PictureSource | null;
  readonly scan: ScanSize | null;
  readonly desktop: boolean;
  /** The guide's strip the canvas draws at the foot, px (0: none). */
  readonly stripHeight: number;
}

export interface BuiltPage {
  readonly input: InspectPageInput;
  readonly runs: ReadonlyMap<string, () => void>;
  /** What Enter / A presses. */
  readonly primary: string | null;
}

/**
 * The stepper over the list the sheet was opened from (the hand, a pile, a host's tucked cards), when it holds more than
 * one card and the card shown is one of them (#1498). A linked card opened from a chip is not, and gets none.
 */
export function stepperOf(ctx: InspectContext): InspectStepperInput | null {
  if (ctx.siblingCount < 2 || ctx.siblingIndex < 0) return null;
  return {
    position: t("inspect.stepper.position", { at: ctx.siblingIndex + 1, count: ctx.siblingCount }),
    swipeHint: ctx.touchWording ? t("inspect.stepper.swipe") : null,
    previousLabel: t("inspect.stepper.previous"),
    nextLabel: t("inspect.stepper.next"),
    entered: ctx.stepped.direction,
    turn: ctx.stepped.turn,
    motion: !ctx.reducedMotion,
  };
}

export function hintOf(ctx: InspectContext): InspectPageInput["hint"] {
  const stepper =
    ctx.siblingCount > 1 && ctx.siblingIndex >= 0
      ? t(ctx.touchWording ? "inspect.hint.stepperSwipe" : "inspect.hint.stepper")
      : "";
  // A controller closes with B: the glyph stands where "click anywhere" was, after the card stepper's words.
  if (ctx.padWording && ctx.glyphs.hint) {
    const close = t(ctx.back ? "inspect.hint.toBack" : "inspect.hint.toClose");
    return { lead: stepper.trimEnd(), close, glyph: ctx.glyphs.hint };
  }
  return { lead: `${stepper}${t("inspect.hint.dismiss")}`, close: "", glyph: null };
}

/** "Back to Cloak", where a chip led away from another card (#1679). */
export function backOf(ctx: InspectContext): InspectGlyphedLabel | null {
  if (!ctx.back) return null;
  const { name } = ctx.back;
  return {
    label: name === null ? t("inspect.back") : t("inspect.backTo", { card: name }),
    glyph: ctx.glyphs.back ?? null,
  };
}

function rulesOf(ctx: InspectContext, built: BuiltActions): InspectRulesInput {
  const sections = panelSections(ctx);
  const count = panelSectionCount(sections, ctx);
  // A card with nothing to say beside an open choice (a printed card in the Civil War builder) gets no heading and no
  // tall empty box: only the choice buttons, in a strip at the card's foot.
  const compact = rulesPanelMode(count, ctx.model.history.length, Boolean(ctx.choice) && !ctx.note) === "compact";
  const empty = !compact && count === 0 && ctx.model.history.length === 0 ? t("inspect.empty") : null;
  return {
    compact,
    title: t("inspect.rulesTitle"),
    back: backOf(ctx),
    // A controller closes with B, so the button says "Close" and wears the B glyph instead of "Esc"; with a way back,
    // Esc and B go back, so it only says Close.
    closeLabel: ctx.padWording || ctx.back ? t("inspect.close") : t("inspect.esc"),
    closeGlyph: ctx.glyphs.close,
    side: ctx.sideToggle ? { label: ctx.sideToggle.label, glyph: ctx.glyphs.side } : null,
    sections: { ...sections, empty },
    actions: built.input,
  };
}

export function buildPage(ctx: InspectContext, ops: InspectOps, options: PageOptions): BuiltPage {
  const largeText = ctx.largeCardText;
  const stepper = stepperOf(ctx);
  if (options.mode === "sheet") {
    const built = sheetActions(ctx, ops);
    const card = cardFaceOf(ctx.model, {
      picture: options.picture,
      artAspect: sheetArtAspect(options.scan, options.stacked),
      largeText,
    });
    return {
      input: {
        mode: "sheet",
        card,
        rules: null,
        sheet: {
          card,
          stacked: options.stacked,
          expanded: options.expanded,
          back: backOf(ctx),
          header: sheetHeader(ctx),
          sections: sheetSections(ctx),
          actions: built.input,
          side: ctx.sideToggle ? { label: ctx.sideToggle.label, glyph: ctx.glyphs.side } : null,
          expandLabel: options.expanded ? t("inspect.collapse") : t("inspect.fullText"),
          closeLabel: t("inspect.close"),
          closeGlyph: null,
          hidden: ctx.model.hidden,
          stepper,
        },
        hint: hintOf(ctx),
        stripHeight: options.stripHeight,
        shown: ctx.shown,
        stepper,
      },
      runs: built.runs,
      primary: built.primary,
    };
  }
  const built = panelActions(ctx, ops);
  return {
    input: {
      mode: "panels",
      card: cardFaceOf(ctx.model, {
        picture: options.picture,
        artAspect: panelArtAspect(options.scan, options.desktop),
        largeText,
      }),
      rules: rulesOf(ctx, built),
      sheet: null,
      hint: hintOf(ctx),
      stripHeight: options.stripHeight,
      shown: ctx.shown,
      stepper,
    },
    runs: built.runs,
    primary: built.primary,
  };
}
