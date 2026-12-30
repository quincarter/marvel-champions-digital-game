/**
 * The either/or branch, or "up to N counters", picker that sits over the hand while a cost like The Grand
 * Collection's ("Choose to either exhaust your hero or spend 2 resources of any type →") or We Are Groot's
 * ("Remove up to 4 growth counters from Groot →") waits on the player's own decision — made up front, before the
 * cost can even be priced (docs/phase7-wave3.md §3.32, §3.36; `view/cost-choice-model.ts`).
 */

import { t } from "../../i18n/translate.js";
import { accent, surface, typeRole } from "../../tokens.js";
import { caseOf, textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, type McButton } from "../../ui/widgets.js";
import {
  costChoiceTitle,
  costCountsMode,
  costCountValues,
  type CostChoicePrompt,
} from "../../view/cost-choice-model.js";
import type { CostHelpPrompt } from "../../view/cost-help-model.js";
import {
  costBranchesLayout,
  costCountsLayout,
  costStepperLayout,
  quickCountThatFits,
  type BarBox,
} from "../../view/cost-choice-layout.js";
import type { Rect } from "../../view/layout.js";
import { QUICK_NUMBERS_MAX, quickNumbers } from "../../view/quick-numbers.js";
import { BAR_ROW } from "../../view/payment-bar-layout.js";
import { onTap } from "../../ui/tap.js";
import { appSession } from "../../session.js";
import { addBarButton, addBarCancel } from "./bar-stops.js";
import { drawPromptBox, type BarTone } from "./prompt-box.js";
import type { BoardDrawContext } from "./context.js";

/** Framed exactly like the controller/payment bars — Hero Red, over the hand — for the same reason: the play is half-made and waiting on one more pick. */
export function drawCostChoiceBar(
  ctx: BoardDrawContext,
  rect: Rect,
  prompt: CostChoicePrompt,
  tone: BarTone = "strip",
): void {
  if (tone === "box") return drawCostChoiceBox(ctx, rect, prompt);
  const g = ctx.scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);
  if (prompt.kind === "counters") drawCounts(ctx, rect, prompt);
  else drawBranches(ctx, rect, prompt);
}

/**
 * The bar's height for this prompt over a hand `width` wide: one usual bar row (`BAR_ROW`), taller when the counts
 * stack under their question or wrap (`costCountsLayout`), or when the branches' labels need a row each
 * (`costBranchesLayout`, #1608): kept under `room` where more columns can, and never past `area`, the whole hand area.
 */
export function costChoiceBarHeight(
  scene: Phaser.Scene,
  width: number,
  room: number,
  area: number,
  prompt: CostChoicePrompt,
): number {
  if (prompt.kind !== "counters") {
    return costBranchesLayout(width, BAR_ROW, branchLabelWidths(scene, prompt), room, area).height;
  }
  if (costCountsMode(prompt) === "stepper")
    return costStepperLayout(width, BAR_ROW, quickNumbersIn(prompt, width, room).length, room, area).height;
  return costCountsLayout(width, BAR_ROW, costCountValues(prompt).length, area).height;
}

/** The quick numbers a bar `width` wide has room for, keeping under `room` where fewer of them can. */
const quickNumbersIn = (
  prompt: Extract<CostChoicePrompt, { kind: "counters" }>,
  width: number,
  room: number,
): readonly number[] =>
  quickNumbers(costCountValues(prompt), quickCountThatFits(width, BAR_ROW, QUICK_NUMBERS_MAX, room));

/** Each choice's label as its button draws it (`McButton`: `typeRole.label`, upper-cased), measured at full size. */
function branchLabelWidths(
  scene: Phaser.Scene,
  prompt: Extract<CostChoicePrompt, { kind: "branch" | "counterTypes" }>,
): readonly number[] {
  const probe = scene.add.text(0, 0, "", textStyle(typeRole.label, 0)).setVisible(false);
  const widths = prompt.options.map((option) => probe.setText(caseOf(typeRole.label, option.label)).width);
  probe.destroy();
  return widths;
}

function drawBranches(
  ctx: BoardDrawContext,
  rect: Rect,
  prompt: Extract<CostChoicePrompt, { kind: "branch" | "counterTypes" }>,
): void {
  const { scene, controller } = ctx;
  const layout = costBranchesLayout(rect.width, BAR_ROW, branchLabelWidths(scene, prompt), rect.height, rect.height);
  const at = (box: BarBox): Rect => ({ x: rect.x + box.x, y: rect.y + box.y, width: box.width, height: box.height });
  const q = at(layout.question);
  const title = scene.add
    .text(
      q.x,
      layout.question.stacked ? q.y : q.y + q.height / 2,
      costChoiceTitle(prompt),
      textStyle(typeRole.barTitle, surface.paper.hex),
    )
    .setOrigin(0, layout.question.stacked ? 0 : 0.5)
    .setLetterSpacing(1);
  fitText(title, q.width, typeRole.barTitle.size);

  const options = branchOptions(ctx, prompt);
  const buttons = options.map((option, index) =>
    addBarButton(ctx, {
      kind: "secondary",
      label: option.label,
      type: typeRole.label,
      rect: at(layout.options[index]!),
      wrap: layout.wrap,
      wrapFit: layout.wrap,
      onClick: () => void option.pick(),
    }),
  );
  // The red title reads as a button, and a press on it used to do nothing, so the cost seemed stuck (#1339): a press
  // there points at the choices instead, blinking them (held still under reduced motion, where the arrow says it).
  const titleZone = scene.add.zone(
    q.x - 12,
    rect.y,
    q.width + 16,
    layout.question.stacked ? q.height + 4 : rect.height,
  );
  titleZone.setOrigin(0, 0).setInteractive();
  onTap(titleZone, () => blink(scene, buttons), "cost-choice:title");
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: at(layout.cancel),
    onClick: () => controller.cancel(),
  });
}

/** A branch of an either/or cost, or which counters an "any type" counter cost takes (Energy Surge, review of #1172). */
function branchOptions(
  { controller }: BoardDrawContext,
  prompt: Extract<CostChoicePrompt, { kind: "branch" | "counterTypes" }>,
): readonly { readonly label: string; readonly pick: () => unknown }[] {
  return prompt.kind === "branch"
    ? prompt.options.map((option) => ({ label: option.label, pick: () => controller.chooseCostBranch(option.branch) }))
    : prompt.options.map((option) => ({
        label: option.label,
        pick: () => controller.chooseCostCounterTypes(option.counterTypes),
      }));
}

function blink(scene: Phaser.Scene, buttons: readonly McButton[]): void {
  if (appSession().settings.reducedMotion) return;
  for (const button of buttons) {
    scene.tweens.killTweensOf(button.container);
    button.container.setAlpha(1);
    scene.tweens.add({ targets: button.container, alpha: 0.35, duration: 140, yoyo: true, repeat: 2 });
  }
}

/** Every cost choice in the prompt box: the branches, the counts, or the − / + stepper with its Confirm. */
function drawCostChoiceBox(ctx: BoardDrawContext, box: Rect, prompt: CostChoicePrompt): void {
  const { scene, controller } = ctx;
  const title = costChoiceTitle(prompt);
  const cancel = { label: t("common.cancel"), onClick: () => controller.cancel() };
  if (prompt.kind !== "counters") {
    const buttons: McButton[] = [];
    drawPromptBox(ctx, box, {
      coversHand: true,
      title,
      // A press on the question points at the choices, as on the strip (#1339).
      onTitle: () => blink(scene, buttons),
      choices: branchOptions(ctx, prompt).map((option) => ({
        button: { label: option.label, onClick: () => void option.pick() },
        place: (options) => {
          const button = addBarButton(ctx, options);
          buttons.push(button);
          return button;
        },
      })),
      choiceWidth: Math.max(...branchLabelWidths(scene, prompt)) + 24,
      cancel,
    });
    return;
  }
  if (costCountsMode(prompt) === "stepper") {
    drawPromptBox(ctx, box, {
      coversHand: true,
      title,
      stepper: {
        value: String(controller.costStepValue() ?? ""),
        less: { label: "−", type: typeRole.barTitle, onClick: () => controller.stepCostX(-1) },
        more: { label: "+", type: typeRole.barTitle, onClick: () => controller.stepCostX(1) },
        place: (less, more) => {
          addBarButton(ctx, less);
          addBarButton(ctx, more);
        },
      },
      choices: quickNumbers(costCountValues(prompt)).map((value) => ({
        button: {
          label: String(value),
          type: typeRole.barTitle,
          selected: value === controller.costStepValue(),
          onClick: () => controller.setCostX(value),
        },
      })),
      choiceWidth: 48,
      primary: { label: t("choice.confirm"), onClick: () => void controller.confirmCostStep() },
      cancel,
    });
    return;
  }
  drawPromptBox(ctx, box, {
    coversHand: true,
    title,
    choices: costCountValues(prompt).map((value) => ({
      button: {
        label: String(value),
        type: typeRole.barTitle,
        onClick: () => void controller.chooseCostCounters(value),
      },
    })),
    choiceWidth: 48,
    cancel,
  });
}

/**
 * A long list of values (many counters, or a "Choose X" cost with no small printed max): − / + step through the sorted
 * values, a quick number jumps to itself, the current one is shown large, Confirm pays it. The position lives on the
 * controller's selection, so a redraw (a focus move, a resize) keeps it.
 */
function drawStepper(ctx: BoardDrawContext, rect: Rect, prompt: Extract<CostChoicePrompt, { kind: "counters" }>): void {
  const { scene, controller } = ctx;
  const quick = quickNumbersIn(prompt, rect.width, rect.height);
  const layout = costStepperLayout(rect.width, BAR_ROW, quick.length, rect.height, rect.height);
  const at = (box: BarBox): Rect => ({ x: rect.x + box.x, y: rect.y + box.y, width: box.width, height: box.height });
  const q = at(layout.question);
  const title = scene.add
    .text(
      q.x,
      layout.question.stacked ? q.y : q.y + q.height / 2,
      costChoiceTitle(prompt),
      textStyle(typeRole.barTitle, surface.paper.hex),
    )
    .setOrigin(0, layout.question.stacked ? 0 : 0.5)
    .setLetterSpacing(1);
  if (layout.question.stacked) fitText(title, q.width, typeRole.barTitle.size);
  else fitWrapped(title, q.width, 2, typeRole.barTitle.size);

  const v = at(layout.value);
  scene.add.graphics().fillStyle(surface.paper.hex, 1).fillRect(v.x, v.y, v.width, v.height);
  const shown = scene.add
    .text(
      v.x + v.width / 2,
      v.y + v.height / 2,
      String(controller.costStepValue() ?? ""),
      textStyle(typeRole.barTitle, surface.ink.hex),
    )
    .setOrigin(0.5);
  fitText(shown, v.width - 6, typeRole.barTitle.size);

  addBarButton(ctx, {
    kind: "secondary",
    label: "−",
    type: typeRole.barTitle,
    rect: at(layout.minus),
    onClick: () => controller.stepCostX(-1),
  });
  addBarButton(ctx, {
    kind: "secondary",
    label: "+",
    type: typeRole.barTitle,
    rect: at(layout.plus),
    onClick: () => controller.stepCostX(1),
  });
  quick.forEach((value, index) =>
    addBarButton(ctx, {
      kind: "secondary",
      label: String(value),
      type: typeRole.barTitle,
      rect: at(layout.quick[index]!),
      selected: value === controller.costStepValue(),
      onClick: () => controller.setCostX(value),
    }),
  );
  addBarButton(
    ctx,
    {
      kind: "secondary",
      label: t("choice.confirm"),
      type: typeRole.label,
      rect: at(layout.confirm),
      onClick: () => void controller.confirmCostStep(),
    },
    { primary: true },
  );
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: at(layout.cancel),
    onClick: () => controller.cancel(),
  });
}

function drawCounts(ctx: BoardDrawContext, rect: Rect, prompt: Extract<CostChoicePrompt, { kind: "counters" }>): void {
  if (costCountsMode(prompt) === "stepper") return drawStepper(ctx, rect, prompt);
  const { scene, controller } = ctx;
  const values = costCountValues(prompt);
  // The counts and Cancel keep the usual 44 px controls on every row, however short the hand area.
  const layout = costCountsLayout(rect.width, BAR_ROW, values.length, rect.height);
  const at = (box: { x: number; y: number; width: number; height: number }): Rect => ({
    x: rect.x + box.x,
    y: rect.y + box.y,
    width: box.width,
    height: box.height,
  });

  const question = at(layout.question);
  const title = scene.add
    .text(
      question.x,
      layout.question.stacked ? question.y : question.y + question.height / 2,
      costChoiceTitle(prompt),
      textStyle(typeRole.barTitle, surface.paper.hex),
    )
    .setOrigin(0, layout.question.stacked ? 0 : 0.5)
    .setLetterSpacing(1);
  // Beside the counts the question may take two lines rather than shrink past reading size; on its own line it has the
  // bar's width.
  if (layout.question.stacked) fitText(title, question.width, typeRole.barTitle.size);
  else fitWrapped(title, question.width, 2, typeRole.barTitle.size);

  values.forEach((value, index) => {
    // Every count is a paper button, as on every other red bar: a "primary" button is Hero Red, so the most-counters
    // choice drew red on red and read as plain text (issue #856). No count is the bar's forward stop: Start does not
    // pick one for the player.
    addBarButton(ctx, {
      kind: "secondary",
      label: String(value),
      type: typeRole.barTitle,
      rect: at(layout.counts[index]!),
      onClick: () => void controller.chooseCostCounters(value),
    });
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: at(layout.cancel),
    onClick: () => controller.cancel(),
  });
}

/** Height of the line that gives the engine's reason a player cannot take a part (`drawCostHelpBar`). */
export const COST_HELP_NOTE_ROW = 22;

/**
 * "Who takes the damage? — You / Spider-Man — Cancel": the question an ability on a card any player may help pay asks
 * before its cost is priced (`LegalAction.costHelp`; `view/cost-help-model.ts`). A player who cannot take the part is
 * not a button; the engine's reason for them is written under the title, where the player looks to see why.
 */
export function drawCostHelpBar(
  ctx: BoardDrawContext,
  rect: Rect,
  prompt: CostHelpPrompt,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  const refusal = prompt.unavailable.map((who) => `${who.label}: ${who.reason}`).join(" ");
  if (tone === "box") {
    drawPromptBox(ctx, rect, {
      coversHand: true,
      title: prompt.title,
      lines: refusal ? [{ text: t("board.bar.cannotHelp", { refusal }) }] : [],
      choices: prompt.options.map((option) => ({
        button: { label: option.label, onClick: () => void controller.chooseCostHelper(option.playerId) },
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const titleWidth = Math.min(260, rect.width * 0.34);
  // The reason is its own line above the buttons, so the row below keeps the usual 44px controls.
  const top = rect.y + (refusal ? COST_HELP_NOTE_ROW : 0);
  const row = rect.height - (refusal ? COST_HELP_NOTE_ROW : 0);
  const title = scene.add
    .text(rect.x + 12, top + row / 2, prompt.title, textStyle(typeRole.barTitle, surface.paper.hex))
    .setOrigin(0, 0.5)
    .setLetterSpacing(1);
  fitText(title, titleWidth - 16, typeRole.barTitle.size);
  if (refusal) {
    const note = scene.add
      .text(
        rect.x + 12,
        rect.y + 6,
        t("board.bar.cannotHelp", { refusal }),
        textStyle(typeRole.label, surface.paper.hex, 0.9),
      )
      .setOrigin(0, 0);
    fitText(note, rect.width - 24, typeRole.label.size);
  }

  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, prompt.options.length);
  const width = Math.max(60, (right - left - gap * (count - 1)) / count);
  prompt.options.forEach((option, index) => {
    addBarButton(ctx, {
      kind: "secondary",
      label: option.label,
      type: typeRole.label,
      rect: { x: left + index * (width + gap), y: top + 4, width, height: row - 8 },
      onClick: () => void controller.chooseCostHelper(option.playerId),
    });
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: top + 4, width: cancelWidth, height: row - 8 },
    onClick: () => controller.cancel(),
  });
}
