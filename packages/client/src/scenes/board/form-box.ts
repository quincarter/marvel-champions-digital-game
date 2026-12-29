/** "Which form?" in the yellow box, for a change the player presses: one press picks a form, as on the plain buttons. */
import type { InstanceId } from "@mc/engine";
import { artLanguageNow } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import { typeRole } from "../../tokens.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { needsFormChoice } from "../../view/change-form-choice.js";
import { formPanels, type SourcedForm } from "../../view/form-panels.js";
import type { PromptRect, TableSides } from "../../view/layout.js";
import { highestOverSides } from "../../view/side-panel-layout.js";
import { askFormArt, drawForms, planForms, type FormBoxPlan } from "../form-box/draw.js";
import { YELLOW_TINT } from "../yellow-box.js";
import { addBarCancel, addBarStop } from "./bar-stops.js";
import type { BoardDrawContext } from "./context.js";
import { statIconsHere } from "./printed-stats.js";

/**
 * Loads the forms' pictures while the question can still be asked, so that the box opens with them: a wide card
 * (Archangel's) that came in later would move the forms under the player's finger.
 */
export function readyFormBox(ctx: BoardDrawContext): void {
  const { game } = ctx;
  if (ctx.controller.selection.kind !== "idle") return;
  const sources = ctx.controller.formSourcesFor();
  if (!game || !needsFormChoice(sources.map((source) => source.entry))) return;
  for (const form of formPanels(game, sources, artLanguageNow()) ?? []) askFormArt(ctx, game, form);
}

/** The open question's forms, or null while it is not open and where they cannot be shown this way. */
export function planFormBox(
  ctx: BoardDrawContext,
  prompt: PromptRect,
  sides: TableSides | undefined,
): FormBoxPlan<SourcedForm> | null {
  const { game } = ctx;
  const choice = ctx.controller.formChoice();
  const forms = game && choice && formPanels(game, choice.sources, artLanguageNow());
  return forms ? planForms(ctx, game, forms, { prompt, highest: highestOverSides(sides), outs: 1 }) : null;
}

/** Draws the question as it was planned. */
export function drawFormBox(ctx: BoardDrawContext, plan: FormBoxPlan<SourcedForm>): void {
  const { scene, art, frame, controller } = ctx;
  const { box, slots, outs } = plan.layout;
  frame.promptBox = box;
  // The largest panel stands out over the box.
  frame.promptBoxes.push(box, ...slots.map(({ rect }) => rect));
  frame.promptOverHand = true;
  drawForms({ scene, art, icons: statIconsHere(ctx) }, plan, {
    choose: (form) => controller.chooseForm(form.source),
    placed: (form, rect, read) => {
      const { id, cardId, face } = form;
      const key = `form-${id}`;
      addBarStop(ctx, rect, () => controller.chooseForm(form.source), {
        inspect: read,
        zoom: { id: cardId as InstanceId, plain: { face } },
        key,
      });
      frame.cardHovers.set(hoverSlotOf(cardId, key), { ...rect, cardId, face });
    },
  });
  addBarCancel(ctx, {
    kind: "secondary",
    type: typeRole.label,
    tint: YELLOW_TINT.outlined,
    label: t("common.cancel"),
    rect: outs[0]!,
    onClick: () => controller.cancel(),
  });
}
