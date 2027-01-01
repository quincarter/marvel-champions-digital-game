/**
 * The bars that sit over the hand while a play waits on one more answer: who attacks, which form, "Play it /
 * Decline", an alliance helper's approval. (Whose play area a card goes to is the targeting panel's seat tiles,
 * `view/pick-panels.ts`, since two names and a Cancel do not fit a phone's hand strip.)
 */

import { artLanguageNow } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import { formPanels } from "../../view/form-panels.js";
import { accent, status, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { McButton, fitText } from "../../ui/widgets.js";
import { sourceFocusKey } from "../../view/guide-source-override.js";
import type { Rect } from "../../view/layout.js";
import { addBarButton, addBarCancel } from "./bar-stops.js";
import { ASKER_SIZE } from "../../view/asked-box-layout.js";
import { askerPicture } from "../asked-box/asker.js";
import { drawFormBox } from "./form-box.js";
import { drawPromptBox, type BarTone } from "./prompt-box.js";
import { pickSpecsOf, registerPickMore } from "./pick-hints.js";
import type { BoardDrawContext } from "./context.js";
import type { BoxWarning } from "./selection.js";
import type {
  AbilityChoiceView,
  AllianceHelpView,
  DestinationChoiceView,
  FormChoiceView,
  HandUseChoiceView,
  PlayConfirmationView,
  SourceChoiceView,
  ThwartStatChoiceView,
} from "./controller.js";

/** The source bar is a button row plus one line of consequence under each button. */
export const SOURCE_BAR_NOTE = 18;

/** "Guard: you can't attack Rhino … Cancel / Pay anyway": only a table with a prompt box asks it (`askInBox`). */
export function drawWarningBox(ctx: BoardDrawContext, rect: Rect, warning: BoxWarning): void {
  const { controller } = ctx;
  drawPromptBox(ctx, rect, {
    title: warning.title,
    lines: warning.sentence
      .split(/\n+/)
      .filter(Boolean)
      .map((text) => ({ text })),
    primary: { label: warning.confirmLabel, key: "warning", onClick: () => controller.confirmWarning() },
    cancel: { label: warning.cancelLabel, onClick: () => controller.cancel() },
  });
}

/**
 * "Play Spiritual Meditation? — Play it / Decline", over the hand, for a card that costs nothing.
 *
 * The same red bar as payment and the controller picker, for the same reason: a card is half-played and waiting on
 * one more answer. A free card used to skip this entirely — it was the one play with no mode to back out of — so a
 * stray tap resolved it. "Play it" is the bar's one forward action; tapping the card again deselects it, the same as Decline.
 */
export function drawPlayConfirmBar(
  ctx: BoardDrawContext,
  rect: Rect,
  confirmation: PlayConfirmationView,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  if (tone === "box") {
    drawPromptBox(ctx, rect, {
      title: t("board.bar.playFree", { card: confirmation.subject }),
      primary: { label: t("board.bar.playIt"), onClick: () => void controller.confirmPlay() },
      cancel: { label: t("choice.decline"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const gap = 6;
  const buttonWidth = Math.max(72, Math.min(130, rect.width * 0.24));
  const declineX = rect.x + rect.width - buttonWidth - 10;
  const playX = declineX - gap - buttonWidth;

  const title = scene.add
    .text(
      rect.x + 12,
      rect.y + rect.height / 2,
      t("board.bar.playFree", { card: confirmation.subject }),
      textStyle(typeRole.barTitle, surface.paper.hex),
    )
    .setOrigin(0, 0.5)
    .setLetterSpacing(1);
  fitText(title, playX - gap - (rect.x + 12), typeRole.barTitle.size);

  addBarButton(
    ctx,
    {
      kind: "secondary",
      label: t("board.bar.playIt"),
      type: typeRole.label,
      rect: { x: playX, y: rect.y + 4, width: buttonWidth, height: rect.height - 8 },
      onClick: () => void controller.confirmPlay(),
    },
    { primary: true },
  );
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("choice.decline"),
    type: typeRole.label,
    rect: { x: declineX, y: rect.y + 4, width: buttonWidth, height: rect.height - 8 },
    onClick: () => controller.cancel(),
  });
}

/**
 * "[Hero] — approve spending [cards]? — Approve / Decline", over the hand, once per helping seat, in a hot-seat
 * pass-the-controller moment (docs/phase7-wave4.md §4 Q10; RRG 1.8 "Alliance", p. 6). Framed exactly like the free-
 * play confirm bar for the same reason: a play is half-made and waiting on one more yes, from someone other than
 * the payer this time — "1 OF 2" on the right names how many helpers are still owed an answer.
 */
export function drawAllianceHelpBar(
  ctx: BoardDrawContext,
  rect: Rect,
  help: AllianceHelpView,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  const spent = help.cardNames.length > 0 ? help.cardNames.join(", ") : t("board.bar.theirCards");
  const what =
    help.partNames.length > 0
      ? t("board.bar.approvePaying", { what: [...help.partNames, ...help.cardNames].join(", ") })
      : t("board.bar.approveSpending", { what: spent });
  const question = t("board.bar.helpTitle", { hero: help.heroName, what });
  const asked = t("board.bar.countOf", { count: help.total - help.remaining + 1, total: help.total });
  if (tone === "box") {
    drawPromptBox(ctx, rect, {
      title: question,
      progress: { text: asked, paid: 0, pips: 0 },
      primary: { label: t("board.bar.approve"), onClick: () => void controller.approveAllianceHelp() },
      cancel: { label: t("choice.decline"), onClick: () => controller.declineAllianceHelp(), escape: false },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const gap = 6;
  const buttonWidth = Math.max(72, Math.min(130, rect.width * 0.24));
  const declineX = rect.x + rect.width - buttonWidth - 10;
  const approveX = declineX - gap - buttonWidth;
  const countWidth = 44;
  const countX = approveX - gap - countWidth;

  const title = scene.add
    .text(rect.x + 12, rect.y + rect.height / 2, question, textStyle(typeRole.barTitle, surface.paper.hex))
    .setOrigin(0, 0.5)
    .setLetterSpacing(1);
  fitText(title, countX - gap - (rect.x + 12), typeRole.barTitle.size);

  scene.add
    .text(countX, rect.y + rect.height / 2, asked, {
      ...textStyle(typeRole.label, surface.paper.hex, 0.85),
      fontSize: "11px",
    })
    .setOrigin(0, 0.5)
    .setWordWrapWidth(countWidth);

  addBarButton(
    ctx,
    {
      kind: "secondary",
      label: t("board.bar.approve"),
      type: typeRole.label,
      rect: { x: approveX, y: rect.y + 4, width: buttonWidth, height: rect.height - 8 },
      onClick: () => void controller.approveAllianceHelp(),
    },
    { primary: true },
  );
  addBarButton(ctx, {
    kind: "quiet",
    label: t("choice.decline"),
    type: typeRole.label,
    rect: { x: declineX, y: rect.y + 4, width: buttonWidth, height: rect.height - 8 },
    onClick: () => controller.declineAllianceHelp(),
  });
}

/**
 * "Attack with — Spider-Man · Black Cat — Cancel", over the hand, when more than one character could make the
 * basic attack (or thwart) the player just pressed.
 *
 * Each button names the character and its stat, and the line under it says what going costs: an ally's
 * consequential damage, or — hatched in the status's hue, the way the action bar's own Attack button is — that a
 * stun cancels the attack and only spends itself. Each attack is its own action, so picking one, then pressing
 * Attack again for the next, is choosing the order their effects happen in. The same characters wear the
 * selection ring on the table and a tap on one picks it too.
 */
export function drawSourceBar(
  ctx: BoardDrawContext,
  rect: Rect,
  choice: SourceChoiceView,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  const heading = t(choice.power === "attack" ? "board.bar.attackWith" : "board.bar.thwartWithWho");
  if (tone === "box") {
    const { title } = drawPromptBox(ctx, rect, {
      coversHand: true,
      title: heading,
      choices: choice.sources.map((source) => ({
        button: {
          // One label: a `value` beside it runs into a long name on a narrow choice.
          label: `${source.name} · ${source.stat}`,
          ...(source.cancelledBy ? { hatch: status[source.cancelledBy].hex } : {}),
          onClick: () => controller.chooseSource(source.instanceId),
        },
        note: source.note,
        focusKey: sourceFocusKey(source.instanceId),
        // A character's button is no focus stop: the same character is one on the table.
        place: (options) => {
          const button = new McButton(scene, options);
          ctx.frame.buttons.push(button);
          if (!ctx.smallScreen) ctx.hints.button(button, [], "paper", { specs: pickSpecsOf(ctx, source.instanceId) });
          return button;
        },
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    registerPickMore(ctx, 16, () => ({ x: title.x + title.width - 80, y: title.y + title.height / 2 }));
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const buttonHeight = rect.height - SOURCE_BAR_NOTE - 8;
  // A phone has no room for the title column, and needs none: the action bar's own Attack button is lit beneath.
  const narrow = rect.width < 640;
  const titleWidth = narrow ? 10 : Math.min(200, rect.width * 0.22);
  if (!narrow) {
    const title = scene.add
      .text(rect.x + 12, rect.y + 4 + buttonHeight / 2, heading, textStyle(typeRole.barTitle, surface.paper.hex))
      .setOrigin(0, 0.5)
      .setLetterSpacing(1);
    fitText(title, titleWidth - 16, typeRole.barTitle.size);
  }

  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, choice.sources.length);
  const width = Math.max(48, (right - left - gap * (count - 1)) / count);

  choice.sources.forEach((source, index) => {
    const x = left + index * (width + gap);
    const hatch = source.cancelledBy ? status[source.cancelledBy].hex : undefined;
    // The guide's `TRY THIS` rings a suggested character's button (`view/guide-source-override.ts`).
    ctx.frame.focusRects.set(sourceFocusKey(source.instanceId), { x, y: rect.y + 4, width, height: buttonHeight });
    const button = new McButton(scene, {
      kind: "secondary",
      label: source.name,
      // On a phone the stat moves into the note, or it runs into a centered name.
      ...(narrow ? {} : { value: source.stat }),
      type: typeRole.label,
      rect: { x, y: rect.y + 4, width, height: buttonHeight },
      ...(hatch !== undefined ? { hatch } : {}),
      onClick: () => controller.chooseSource(source.instanceId),
    });
    ctx.frame.buttons.push(button);
    // The button (or number key) that picks this character outright, beside its name (`view/pick-assign.ts`).
    if (!ctx.smallScreen) ctx.hints.button(button, [], "paper", { specs: pickSpecsOf(ctx, source.instanceId) });
    const note = scene.add
      .text(
        x + 2,
        rect.y + 4 + buttonHeight + 2,
        narrow ? `${source.stat} · ${source.shortNote}` : source.note,
        textStyle(typeRole.body, surface.paper.hex),
      )
      .setOrigin(0, 0);
    fitText(note, width - 4, typeRole.body.size);
  });
  // More characters than one page of buttons: the hint that turns the page sits under the bar's title.
  if (!narrow) {
    registerPickMore(ctx, 16, () => ({ x: rect.x + 12, y: rect.y + 4 + buttonHeight + SOURCE_BAR_NOTE / 2 + 1 }));
  }
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: rect.y + 4, width: cancelWidth, height: buttonHeight },
    onClick: () => controller.cancel(),
  });
}

/**
 * "Which form? — Density Form · Mass Form · Alter-ego — Cancel", over the hand, when Change Form is pressed and
 * more than one destination is legal: Spectrum's energy/density/mass forms, Ant-Man/Wasp's Giant form
 * (`view/change-form-choice.ts`). Framed exactly like the controller/source bars for the same reason — a decision
 * is open and the hand is the instrument of it, not a dialog. Each form dispatches straight away: unlike an
 * attack/thwart source, a form change needs no target to aim afterward.
 */
export function drawFormBar(ctx: BoardDrawContext, rect: Rect, choice: FormChoiceView, tone: BarTone = "strip"): void {
  const { scene, controller } = ctx;
  if (tone === "box") {
    if (ctx.frame.formBox) return drawFormBox(ctx, ctx.frame.formBox);
    const named = ctx.game && formPanels(ctx.game, choice.sources, artLanguageNow());
    drawPromptBox(ctx, rect, {
      coversHand: true,
      title: t("board.bar.whichForm"),
      choices: choice.sources.map((source) => ({
        button: {
          label: named?.find((form) => form.source === source)?.name ?? source.label,
          onClick: () => controller.chooseForm(source),
        },
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const narrow = rect.width < 640;
  const titleWidth = narrow ? 10 : Math.min(160, rect.width * 0.2);
  if (!narrow) {
    const title = scene.add
      .text(
        rect.x + 12,
        rect.y + rect.height / 2,
        t("board.bar.whichForm"),
        textStyle(typeRole.barTitle, surface.paper.hex),
      )
      .setOrigin(0, 0.5)
      .setLetterSpacing(1);
    fitText(title, titleWidth - 16, typeRole.barTitle.size);
  }

  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, choice.sources.length);
  const width = Math.max(48, (right - left - gap * (count - 1)) / count);

  choice.sources.forEach((source, index) => {
    addBarButton(ctx, {
      kind: "secondary",
      label: source.label,
      type: typeRole.label,
      rect: { x: left + index * (width + gap), y: rect.y + 4, width, height: rect.height - 8 },
      onClick: () => controller.chooseForm(source),
    });
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: rect.y + 4, width: cancelWidth, height: rect.height - 8 },
    onClick: () => controller.cancel(),
  });
}

/**
 * "Thwart with? — 1 THW 1 · 2 ATK 3 — Cancel", over the hand, once a basic thwart is aimed at a scheme that lets the
 * character use ATK instead of THW (The Red House, `view/thwart-stat-choice.ts`; issue #365). An ally's button says
 * what that stat's consequential damage is, since the two columns can differ. The keys 1 and 2 answer it too.
 */
export function drawThwartStatBar(
  ctx: BoardDrawContext,
  rect: Rect,
  choice: ThwartStatChoiceView,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  const allyDamage = choice.options.some((option) => option.consequential > 0);
  const worded = (option: ThwartStatChoiceView["options"][number]): string =>
    `${option.label}${allyDamage ? ` · ${t("board.bar.damage", { count: option.consequential })}` : ""}`;
  if (tone === "box") {
    drawPromptBox(ctx, rect, {
      coversHand: true,
      title: t("board.bar.thwartWith", { card: choice.subject }),
      choices: choice.options.map((option, index) => ({
        button: {
          label: `${index + 1} ${worded(option)}`,
          onClick: () => void controller.chooseThwartStat(option.useAtk),
        },
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const narrow = rect.width < 640;
  const titleWidth = narrow ? 10 : Math.min(220, rect.width * 0.25);
  if (!narrow) {
    const title = scene.add
      .text(
        rect.x + 12,
        rect.y + rect.height / 2,
        t("board.bar.thwartWith", { card: choice.subject }),
        textStyle(typeRole.barTitle, surface.paper.hex),
      )
      .setOrigin(0, 0.5)
      .setLetterSpacing(1);
    fitText(title, titleWidth - 16, typeRole.barTitle.size);
  }

  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, choice.options.length);
  const width = Math.max(48, (right - left - gap * (count - 1)) / count);

  choice.options.forEach((option, index) => {
    addBarButton(ctx, {
      kind: "secondary",
      label: `${narrow ? "" : `${index + 1} `}${worded(option)}`,
      type: typeRole.label,
      rect: { x: left + index * (width + gap), y: rect.y + 4, width, height: rect.height - 8 },
      onClick: () => void controller.chooseThwartStat(option.useAtk),
    });
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: rect.y + 4, width: cancelWidth, height: rect.height - 8 },
    onClick: () => controller.cancel(),
  });
}

/**
 * "Which one? — 1 If you are Angel · 2 If you are Archangel — Cancel", over the hand, when a played event has more
 * than one usable Action ability (`view/event-ability-choice.ts`; RRG 1.8 "Event", p. 18). Same frame as the form bar:
 * the choice comes before any payment, and Cancel returns the card to the hand with nothing spent. The keys 1 to 3
 * answer it too. A hand card with an Action that works from the hand asks the same way, "1 Play it · 2 Action"
 * (`view/hand-use-choice.ts`); `pick` is told which button by its place.
 */
export function drawAbilityBar(
  ctx: BoardDrawContext,
  rect: Rect,
  choice: AbilityChoiceView | HandUseChoiceView,
  pick: (index: number) => void,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  if (tone === "box") {
    const card = "card" in choice ? choice.card : null;
    const words = "words" in choice ? choice.words : [];
    drawPromptBox(ctx, rect, {
      // A card in play is asked about with the hand in view, as every question beside its card is.
      coversHand: card === null,
      title: card?.name ?? t("board.bar.whichOne"),
      ...(card ? askerPicture(ctx, card, ASKER_SIZE.foot.width) : {}),
      lines: words.map((text) => ({ text })),
      choices: choice.options.map((option, index) => ({
        // Only the answers a digit key gives (`choiceSlotOf`) wear their number.
        button: { label: index < 3 ? `${index + 1} ${option.label}` : option.label, onClick: () => pick(index) },
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const narrow = rect.width < 640;
  const titleWidth = narrow ? 10 : Math.min(160, rect.width * 0.2);
  if (!narrow) {
    const title = scene.add
      .text(
        rect.x + 12,
        rect.y + rect.height / 2,
        t("board.bar.whichOne"),
        textStyle(typeRole.barTitle, surface.paper.hex),
      )
      .setOrigin(0, 0.5)
      .setLetterSpacing(1);
    fitText(title, titleWidth - 16, typeRole.barTitle.size);
  }

  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, choice.options.length);
  const width = Math.max(48, (right - left - gap * (count - 1)) / count);

  choice.options.forEach((option, index) => {
    addBarButton(ctx, {
      kind: "secondary",
      label: `${index + 1} ${option.label}`,
      type: typeRole.label,
      rect: { x: left + index * (width + gap), y: rect.y + 4, width, height: rect.height - 8 },
      onClick: () => pick(index),
    });
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: rect.y + 4, width: cancelWidth, height: rect.height - 8 },
    onClick: () => controller.cancel(),
  });
}

/**
 * "Where does Colossus go? — Your area · Costs 2 / The mission · Costs 0 / Cancel", over the hand (MC45 p. 5: the
 * ally goes to the player's area or to the mission area). Each button carries the price there, which the engine
 * worked out per destination, so a price that differs is read before it is paid, never found out after.
 */
/** The extra height a narrow destination bar needs for its own question line (none when the bar is wide). */
export function destinationQuestionRow(barWidth: number): number {
  return barWidth < 640 ? 20 : 0;
}

export function drawDestinationBar(
  ctx: BoardDrawContext,
  rect: Rect,
  choice: DestinationChoiceView,
  tone: BarTone = "strip",
): void {
  const { scene, controller } = ctx;
  const worded = (option: DestinationChoiceView["options"][number], index: number): string =>
    `${index + 1} ${option.label}${option.costLabel ? ` · ${option.costLabel}` : ""}`;
  if (tone === "box") {
    drawPromptBox(ctx, rect, {
      coversHand: true,
      title: choice.prompt,
      choices: choice.options.map((option, index) => ({
        button: { label: worded(option, index), onClick: () => void controller.chooseDestination(option) },
        focusKey: `destination:${index}`,
      })),
      cancel: { label: t("common.cancel"), onClick: () => controller.cancel() },
    });
    return;
  }
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, 3);

  const narrow = rect.width < 640;
  const titleWidth = narrow ? 10 : Math.min(240, rect.width * 0.28);
  // Wide: the question sits left of the buttons. Narrow: on its own line above them, wrapped, never dropped.
  const questionRow = destinationQuestionRow(rect.width);
  if (!narrow) {
    const title = scene.add
      .text(rect.x + 12, rect.y + rect.height / 2, choice.prompt, textStyle(typeRole.barTitle, surface.paper.hex))
      .setOrigin(0, 0.5);
    fitText(title, titleWidth - 16, typeRole.barTitle.size);
  } else {
    const title = scene.add
      .text(rect.x + 12, rect.y + 8, choice.prompt, textStyle({ ...typeRole.barTitle, size: 16 }, surface.paper.hex))
      .setOrigin(0, 0);
    fitText(title, rect.width - 24, 16);
  }
  const buttonsY = rect.y + 4 + questionRow;
  const buttonsHeight = rect.height - 8 - questionRow;
  const cancelWidth = Math.max(64, Math.min(110, rect.width * 0.12));
  const gap = 6;
  const left = rect.x + titleWidth;
  const right = rect.x + rect.width - cancelWidth - 10 - gap;
  const count = Math.max(1, choice.options.length);
  const width = Math.max(48, (right - left - gap * (count - 1)) / count);
  choice.options.forEach((option, index) => {
    const rectOf: Rect = { x: left + index * (width + gap), y: buttonsY, width, height: buttonsHeight };
    addBarButton(ctx, {
      kind: "secondary",
      label: worded(option, index),
      type: typeRole.label,
      rect: rectOf,
      onClick: () => void controller.chooseDestination(option),
    });
    ctx.frame.focusRects.set(`destination:${index}`, rectOf);
  });
  addBarCancel(ctx, {
    kind: "quiet",
    label: t("common.cancel"),
    type: typeRole.label,
    rect: { x: rect.x + rect.width - cancelWidth - 10, y: buttonsY, width: cancelWidth, height: buttonsHeight },
    onClick: () => controller.cancel(),
  });
}
