/**
 * Draws the docked defend decision (B1 / TB1 / TB3 in `artifacts/design-screenshots/villain-phase/`) into the villain
 * phase's panel: the attack's matchup, one card per defender with the damage range the engine reports, the stack, and
 * CONFIRM. Every number is `view/defend-choice.ts`'s (the engine's `defendPreview`), the same model the full-screen
 * sheet draws; the geometry is `view/villain-defend-layout.ts`'s. This file paints and wires the presses.
 */
import Phaser from "phaser";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { CARD_BACKS, artFor } from "../art/art-source.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { t } from "../i18n/translate.js";
import type { FocusStop } from "../scenes/focus-route.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import { SCENES } from "../scenes/keys.js";
import { noteHoverCard, type HoverHpPreview } from "./card-hover-preview.js";
import { bindHoldTarget } from "./hold-target.js";
import { accent, border, ink, signal, surface, typeRole, type TypeSpec } from "../tokens.js";
import { faceOf } from "../view/board-model.js";
import type { ChoiceSourcePanel } from "../view/choice-source-panel.js";
import { sourceStripPlacement } from "../view/choice-source-panel-layout.js";
import {
  attackLineOf,
  boostLabelOf,
  defeatLineOf,
  defendDamageOf,
  namedOutcomeLine,
  type DefendChoiceView,
  type DefendOptionView,
} from "../view/defend-choice.js";
import { compactNotesShareLine, compactNotesStackSmall, defendMiddleLayout } from "../view/defend-choice-layout.js";
import type { Rect } from "../view/layout.js";
import {
  DEFEND_DAMAGE_FLOOR,
  DEFEND_PICK_BESIDE,
  OPTION_PAD,
  shrunkDamageSize,
  villainDefendOptionParts,
  type VillainDefendLayout,
} from "../view/villain-defend-layout.js";
import { drawSourceCardPanel } from "./source-card-panel.js";
import { drawDefendReminders, drawDefendTag, drawDefendWindowsShort, makeDefendWindowsShort } from "./defend-notes.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";
import { McButton, fitText, label, paintPanel } from "./widgets.js";

export interface DefendPanelArgs {
  readonly layout: VillainDefendLayout;
  readonly view: DefendChoiceView;
  readonly game: GameState;
  /**
   * The card whose effect made this attack (Stampede, Infinite Power), for its strip under the header (#1342); null for
   * an ordinary activation. Drawn where `layout.source` left room.
   */
  readonly source?: ChoiceSourcePanel | null;
  /** The option picked so far, or null. */
  readonly selected: string | null;
  readonly onSelect: (optionId: string) => void;
  readonly onConfirm: () => void;
  /** EXPAND: the full-screen sheet instead. */
  readonly onExpand: () => void;
  readonly expandLabel: string;
  /** HIDE ▸ or PEEK AT TABLE ▾: the phase tucked away so the whole table shows (#231). */
  readonly onTuck: () => void;
  readonly tuckLabel: string;
  /** The action bar's rectangle when CONFIRM is drawn there (a tabbed layout): painted as ink under the button. */
  readonly footer?: Rect | null;
  readonly buttons: McButton[];
  /** The deciding seat, named in the header when more than one seat is playing (hot-seat: "your" is whoever holds the device). */
  readonly decider?: string | null;
  /**
   * Gives a button its key / pad glyph where the layout has room (`ui/glyph-hints.ts`); absent where there are none.
   * `primary` is the stop key of the screen's primary commit, with whether it can be pressed now.
   */
  readonly hint?: (
    button: McButton,
    ids: readonly ShortcutId[],
    primary: string | null,
    primaryEnabled: boolean,
  ) => void;
  /**
   * Gives an option its direct-pick combo glyph (RT + A ...; `view/pick-assign.ts`). Called with the option's id and the
   * row its glyph sits at the right end of; the option's title keeps clear of it. Absent where there are no glyphs.
   */
  readonly pickHint?: (optionId: string, row: Rect) => void;
}

/** Width an option's title leaves clear for its pick glyph. */
export const DEFEND_PICK_RESERVE = 72;

/** Below this a caption is not read at a glance across a phone; the tag then says less, larger. */
const TAG_READABLE_SIZE = 12;

/** "Villain phase · step 2 — the villain activates" as the mockups set it: "VILLAIN PHASE · STEP 2 · THE VILLAIN ACTIVATES". */
export const defendEyebrowOf = (eyebrow: string): string => eyebrow.replace(/\s+—\s+/, " · ").toUpperCase();

export function drawVillainDefendPanel(scene: Phaser.Scene, args: DefendPanelArgs): Map<string, FocusStop> {
  const { layout, view, game } = args;
  const stops = new Map<string, FocusStop>();
  const compact = layout.compact;

  const ground = scene.add.graphics();
  ground
    .fillStyle(surface.ink.hex, 1)
    .fillRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);
  ground.lineStyle(border.object, surface.paper.hex, 1);
  ground.strokeRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);

  // Header.
  const cause = view.summary.cause;
  const eyebrow = label(
    scene,
    layout.eyebrow.x,
    layout.eyebrow.y,
    args.decider ? `${args.decider.toUpperCase()} · ${defendEyebrowOf(cause.eyebrow)}` : defendEyebrowOf(cause.eyebrow),
    { ...typeRole.label, size: compact ? 9 : 11 },
    cause.kind === "cardEffect" ? signal.caution.hex : surface.paper.hex,
    1,
  );
  fitText(eyebrow, layout.eyebrow.width, compact ? 9 : 11);
  const title = scene.add
    .text(
      layout.title.x,
      layout.title.y,
      attackLineOf(
        view.summary.attackerName,
        view.summary.targetIsViewer ? null : view.summary.targetName,
      ).toUpperCase(),
      textStyle({ ...typeRole.screenTitle }, accent.heroRed.hex),
    )
    .setOrigin(0, 0)
    .setLetterSpacing(1);
  fitText(title, layout.title.width, compact ? 28 : 40);
  const expand = new McButton(scene, {
    kind: "onInk",
    label: args.expandLabel,
    type: typeRole.label,
    rect: layout.expand,
    onClick: args.onExpand,
  });
  args.buttons.push(expand);
  args.hint?.(expand, ["expand"], null, false);
  stops.set("expand", { rect: layout.expand, activate: args.onExpand });

  const source = args.source ?? null;
  if (source && layout.source) {
    // The card that made the attack, with its text, so the player reads it before choosing (#1342). Tapping it opens
    // Inspect, as anywhere else a card is shown.
    drawSourceCardPanel(scene, sourceStripPlacement(layout.source), source, () =>
      scene.scene.launch(SCENES.inspect, { instanceId: source.instanceId }),
    );
  }

  if (layout.matchup.height > 0) drawMatchup(scene, layout, view, game);

  label(
    scene,
    layout.optionsLabel.x,
    layout.optionsLabel.y + 4,
    t("defend.declare"),
    typeRole.label,
    surface.paper.hex,
    ink.label,
  );
  const shape: OptionMode = anyOptionDense(scene, layout, view, game) ? "dense" : "auto";
  view.options.forEach((option, index) => {
    const slot = layout.options[index];
    if (!slot) return;
    drawOption(scene, layout, slot, option, option.optionId === args.selected, game, args.pickHint, shape);
    const zone = scene.add
      .zone(slot.x, slot.y, slot.width, slot.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    // A tap, not any release (#227): a swipe that lifts over an option must not pick it.
    onTap(zone, () => args.onSelect(option.optionId), `villain-defend:${option.optionId}`);
    // Over the option's own zone: the picture hovers on desktop, and a tap on it still picks the option.
    const picture = villainDefendOptionParts(slot, layout.orientation, layout.noteLines).picture;
    // Its popover previews the health this option leaves the character, as the villain's plate previews an attack.
    const hp = option.hpNow && option.hpAfterRange ? { ...option.hpNow, ...option.hpAfterRange } : undefined;
    if (picture) readableScan(scene, option.pictureInstanceId, picture, () => args.onSelect(option.optionId), hp);
    stops.set(`option:${option.optionId}`, { rect: slot, activate: () => args.onSelect(option.optionId) });
  });

  drawStack(scene, layout.stack, view);

  const picked = view.options.find((option) => option.optionId === args.selected) ?? null;
  if (layout.confirmInFooter && args.footer) {
    const footerGround = scene.add.graphics();
    footerGround
      .fillStyle(surface.ink.hex, 1)
      .fillRect(args.footer.x, args.footer.y, args.footer.width, args.footer.height);
  }
  const confirm = new McButton(scene, {
    kind: "primary",
    label: picked ? t("defend.confirmPicked", { title: picked.title }) : t("defend.confirm"),
    type: typeRole.barTitle,
    rect: layout.confirm,
    enabled: picked !== null,
    reason: t("defend.chooseFirst"),
    onClick: args.onConfirm,
  });
  args.buttons.push(confirm);
  // A while nothing is focused, Start from anywhere on the panel: the glyph on the commit says which one will do it.
  // Only a Confirm that can be pressed is the screen's primary: with nothing picked Start still opens Pause.
  args.hint?.(confirm, ["activate"], "confirm", picked !== null);
  stops.set("confirm", { rect: layout.confirm, activate: args.onConfirm });
  // After the footer's ink ground, which a phone's PEEK AT TABLE shares with CONFIRM.
  const tuck = new McButton(scene, {
    kind: "onInk",
    label: args.tuckLabel,
    type: typeRole.label,
    rect: layout.tuck,
    onClick: args.onTuck,
  });
  args.buttons.push(tuck);
  args.hint?.(tuck, ["peek"], null, false);
  stops.set("tuck", { rect: layout.tuck, activate: args.onTuck });
  return stops;
}

/** A card's scan at its current face, with a plain ink plate until (or unless) the image arrives. */
function drawScan(scene: Phaser.Scene, game: GameState, instanceId: InstanceId, rect: Rect): void {
  const source = artFor(cardOf(game, instanceId), faceOf(game, instanceId));
  const key = source ? cardArt(scene).request(scene, source) : null;
  if (key && drawArt(scene, key, rect, { fit: "contain" })) return;
  scene.add.graphics().fillStyle(surface.ink.hex, 0.85).fillRect(rect.x, rect.y, rect.width, rect.height);
}

/**
 * A card picture's own press target, so the desktop hover popover opens on it (it only opens over a card that is its
 * own tap target) and a hold or right-click reads it in Inspect, as on the full defend sheet. A tap does `tap`, or
 * opens Inspect too.
 */
function readableScan(
  scene: Phaser.Scene,
  instanceId: InstanceId,
  rect: Rect,
  tap?: () => void,
  hp?: HoverHpPreview,
): void {
  if (rect.width <= 0 || rect.height <= 0) return;
  const zone = scene.add
    .zone(rect.x, rect.y, rect.width, rect.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  const inspect = (): void => {
    scene.scene.launch(SCENES.inspect, { instanceId });
    scene.scene.bringToTop(SCENES.inspect);
  };
  bindHoldTarget(scene, zone, {
    key: `defend-scan:${instanceId}:${Math.round(rect.x)}`,
    onTap: tap ?? inspect,
    onInspect: inspect,
  });
  noteHoverCard(scene, instanceId, rect, hp);
}

/** The attacker, BASE ATK and an arrow, the defender, the facedown boost, and the note (the sheet's "incoming attack"). */
function drawMatchup(scene: Phaser.Scene, layout: VillainDefendLayout, view: DefendChoiceView, game: GameState): void {
  const parts = layout.matchupParts;
  const summary = view.summary;
  const g = scene.add.graphics();
  paintPanel(g, layout.matchup, "card", "rest");
  drawScan(scene, game, summary.attackerInstanceId, parts.attacker);
  drawScan(scene, game, summary.targetInstanceId, parts.target);
  for (const [id, rect] of [
    [summary.attackerInstanceId, parts.attacker],
    [summary.targetInstanceId, parts.target],
  ] as const) {
    readableScan(scene, id, rect);
  }
  g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(
    parts.target.x - 2,
    parts.target.y - 2,
    parts.target.width + 4,
    parts.target.height + 4,
  );
  fitText(
    scene.add.text(
      parts.attackerCaption.x,
      parts.attackerCaption.y,
      summary.attackerName,
      textStyle(typeRole.rowTitle, surface.ink.hex),
    ),
    parts.attackerCaption.width,
    typeRole.rowTitle.size,
  );
  const targetTag = scene.add
    .text(
      parts.targetCaption.x + parts.targetCaption.width,
      parts.targetCaption.y,
      summary.targetCaption,
      textStyle(typeRole.rowTitle, accent.heroRed.hex),
    )
    .setOrigin(1, 0);
  fitText(targetTag, parts.targetCaption.width, typeRole.rowTitle.size);
  // A tag that only fits by shrinking below a readable size says the character alone ("Spider-Man") at full size.
  if (Number.parseFloat(String(targetTag.style.fontSize)) < TAG_READABLE_SIZE) {
    targetTag.setText(summary.targetCardName);
    fitText(targetTag, parts.targetCaption.width, typeRole.rowTitle.size);
  }

  const mid = parts.middle;
  const midX = mid.x + mid.width / 2;
  const column = defendMiddleLayout(mid);
  if (column.baseLabelY !== null) {
    label(scene, midX, column.baseLabelY, t("defend.baseAtk"), typeRole.label, surface.ink.hex, ink.label).setOrigin(
      0.5,
      0,
    );
  }
  scene.add
    .text(midX, column.atkY, String(summary.baseAtk), textStyle(typeRole.stat, accent.heroRed.hex))
    .setOrigin(0.5, 0)
    .setFontSize(column.atkSize);
  const half = column.arrowHalf;
  g.fillStyle(accent.heroRed.hex, 1).fillRect(mid.x + 4, column.arrowY - 3, mid.width - 20, 6);
  g.fillTriangle(
    mid.x + mid.width - 18,
    column.arrowY - half,
    mid.x + mid.width - 18,
    column.arrowY + half,
    mid.x + mid.width - 2,
    column.arrowY,
  );
  const boosts = Math.min(summary.facedownCount, 4);
  if (boosts > 0 && column.backHeight >= 22) {
    const backWidth = Math.round(column.backHeight * (63 / 88));
    const step = boosts > 1 ? Math.min(backWidth + 4, (mid.width - backWidth) / (boosts - 1)) : 0;
    const rowWidth = backWidth + step * (boosts - 1);
    const backKey = cardArt(scene).request(scene, CARD_BACKS.encounter);
    for (let index = 0; index < boosts; index++) {
      const rect: Rect = {
        x: midX - rowWidth / 2 + index * step,
        y: column.backsY,
        width: backWidth,
        height: column.backHeight,
      };
      if (!drawArt(scene, backKey, rect, { fit: "cover" }))
        g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    }
  }
  const boostText = boostLabelOf(summary, mid.width < 120);
  if (boostText !== null)
    label(scene, midX, column.boostLabelY, boostText, typeRole.label, surface.ink.hex, ink.secondary).setOrigin(0.5, 0);

  // The notes, only where they have a readable width, clipped to their own rect.
  const notes = parts.notes;
  if (notes.width < 120) return;
  const lines: { readonly text: string; readonly role: "body" | "label" }[] = [
    ...summary.forcedNotes.map((text) => ({ text, role: "body" as const })),
    ...(summary.boostAbilityNote ? [{ text: summary.boostAbilityNote, role: "body" as const }] : []),
    { text: t("combat.defenseEvents", { note: view.defenseEventsNote }), role: "body" },
    ...(view.rangeCaveat ? [{ text: view.rangeCaveat, role: "body" as const }] : []),
  ];
  let y = notes.y;
  for (const line of lines) {
    const style =
      line.role === "label"
        ? textStyle(typeRole.label, surface.ink.hex, ink.label)
        : textStyle(typeRole.body, surface.ink.hex, ink.secondary);
    const text = scene.add.text(notes.x, y, line.text, style).setWordWrapWidth(notes.width);
    if (y + text.height > notes.y + notes.height) {
      text.destroy();
      break;
    }
    y += text.height + 4;
  }
}

/** Whether `words` fit `width` at `role`'s size, measured on a throwaway label. */
function fitsAt(scene: Phaser.Scene, words: string, width: number, role: TypeSpec): boolean {
  const probe = label(scene, 0, 0, words, role, surface.ink.hex, 1);
  const fits = probe.width <= width;
  probe.destroy();
  return fits;
}

/** The option's HP line in full where it fits the card, else as the table writes HP ("3/4 HP → 0–1 LEFT"). */
function hpLineFitting(scene: Phaser.Scene, option: DefendOptionView, width: number, role: TypeSpec): string {
  const full = (option.hpLine ?? "").toUpperCase();
  return fitsAt(scene, full, width, role) || !option.hpLineShort ? full : option.hpLineShort.toUpperCase();
}

/**
 * How an option card is drawn: "auto" picks the full shape and falls to the dense one where the card cannot hold its
 * lines; "dense" is the dense one outright; "probe" draws nothing that stays, and only says whether "auto" would have
 * fallen to dense.
 */
type OptionMode = "auto" | "dense" | "probe";

/**
 * Whether any option of this prompt would fall to the dense shape, so that all of them can take it: a prompt's cards
 * are one shape, never a 34px damage figure beside a 20px one (#1424).
 */
function anyOptionDense(
  scene: Phaser.Scene,
  layout: VillainDefendLayout,
  view: DefendChoiceView,
  game: GameState,
): boolean {
  if (layout.dense) return true;
  return view.options.some((option, index) => {
    const slot = layout.options[index];
    if (!slot) return false;
    const from = scene.children.list.length;
    const dense = drawOption(scene, layout, slot, option, false, game, undefined, "probe");
    for (const object of scene.children.list.slice(from)) object.destroy();
    return dense;
  });
}

/** One defender card: picture, title, what it exhausts, the damage range and what is left. Selected rings red with a check. */
function drawOption(
  scene: Phaser.Scene,
  layout: VillainDefendLayout,
  slot: Rect,
  option: DefendOptionView,
  selected: boolean,
  game: GameState,
  pickHint: DefendPanelArgs["pickHint"] | undefined,
  mode: OptionMode,
): boolean {
  const g = scene.add.graphics();
  paintPanel(g, slot, "card", selected ? "selected" : "rest");
  if (selected)
    g.lineStyle(4, accent.heroRed.hex, 1).strokeRect(slot.x - 2, slot.y - 2, slot.width + 4, slot.height + 4);
  const parts = villainDefendOptionParts(slot, layout.orientation, layout.noteLines);
  if (parts.picture) drawScan(scene, game, option.pictureInstanceId, parts.picture);

  const text = parts.text;
  const small = slot.height < 150;
  if (layout.dense || mode === "dense") {
    drawDenseOption(scene, text, option, selected, pickHint);
    return true;
  }
  let y = text.y;
  const title = scene.add.text(
    text.x,
    y,
    selected ? `${option.title} ✓` : option.title,
    textStyle({ ...typeRole.rowTitle, size: small ? 13 : 16 }, surface.ink.hex),
  );
  // The pick glyph sits beside the picture when there is room there, so the title keeps its full width (a pad glyph
  // only shows for a pad, and a title cut short for it read "War Machine..." with a mouse); else at the title's end.
  const picture = parts.picture;
  const besidePicture =
    picture && slot.x + slot.width - OPTION_PAD - (picture.x + picture.width) >= DEFEND_PICK_BESIDE
      ? {
          x: picture.x + picture.width,
          y: picture.y,
          width: slot.x + slot.width - OPTION_PAD - picture.x - picture.width,
          height: 22,
        }
      : null;
  fitText(title, pickHint && !besidePicture ? text.width - DEFEND_PICK_RESERVE : text.width, small ? 13 : 16);
  const titleHint = besidePicture ?? { x: text.x, y, width: text.width, height: title.height };
  y += title.height + 2;
  const costLine = option.costLine;
  const cost = scene.add
    .text(text.x, y, costLine, textStyle({ ...typeRole.body, size: small ? 11 : 12 }, surface.ink.hex, ink.secondary))
    .setWordWrapWidth(text.width)
    .setMaxLines(2);
  y += cost.height + 4;
  const damage = scene.add.text(
    text.x,
    y,
    defendDamageOf(option.damageHeadline),
    textStyle(typeRole.stat, accent.heroRed.hex),
  );
  fitText(damage, text.width, small ? 24 : 34);
  y += damage.height + 2;
  const defeatLine = defeatLineOf(option);
  const hpLines = [
    ...(option.hpLine ? [hpLineFitting(scene, option, text.width, { ...typeRole.label, size: small ? 9 : 10 })] : []),
    ...(defeatLine ? [defeatLine] : []),
  ];
  const hpTexts: Phaser.GameObjects.Text[] = [];
  for (const line of hpLines) {
    const hp = label(
      scene,
      text.x,
      y,
      line,
      { ...typeRole.label, size: small ? 9 : 10 },
      surface.ink.hex,
      ink.secondary,
    );
    // Wrapped, never clipped: "NOW 3 OF 3 HP → 0–1 LEFT" is the health the player decides on (#298), and a narrow
    // option column used to cut it to "… 0–1 L…".
    hp.setWordWrapWidth(text.width).setMaxLines(2);
    hpTexts.push(hp);
    y += hp.height + 2;
  }
  y -= shrinkToFit(damage, y - 2 - (text.y + text.height), hpTexts);
  // Still past the card's bottom with the headline at its floor (a short left row on a phone, a wrapped cost line and a
  // defeat threshold): the dense shape, which puts the damage on the title's line and the HP and threshold on one, so
  // nothing the player decides on is painted outside the card.
  if (y - 2 > text.y + text.height + 0.5) {
    for (const object of [title, cost, damage, ...hpTexts]) object.destroy();
    drawDenseOption(scene, text, option, selected, pickHint);
    return true;
  }
  const bottom = text.y + text.height;
  const roomAt = (from: number): number => Math.floor((bottom - from) / 14);
  // "Backflip in hand" on No defense (an event in hand that stops the damage instead) and the short windows line on You
  // defend (#1424). Never dropped, never drawn over the lines above: a card too short for its note lines takes the dense
  // shape, which reserves them.
  // Tough, Overkill and Retaliate count as one of them: "You defend" once lost "Retaliate 1" to its windows line on a
  // 412 px phone and read as if defending had none.
  const noteLines = (option.tag ? 1 : 0) + (option.consequencesShort ? 1 : 0) + (option.reminders.length > 0 ? 1 : 0);
  if (noteLines > 0 && roomAt(y) < noteLines) {
    for (const object of [title, cost, damage, ...hpTexts]) object.destroy();
    drawDenseOption(scene, text, option, selected, pickHint);
    return true;
  }
  if (mode === "probe") return false;
  pickHint?.(option.optionId, titleHint);
  if (option.tag) {
    const [marker] = drawDefendTag(scene, text.x, y + 2, text.width, option.tag, 10);
    y += (marker?.height ?? 12) + 4;
  }
  // Tough, Overkill and Retaliate: the sentences where they fit, else the short form. The defeat threshold is said above.
  // They come before the windows (Overkill changes the decision more), which keep one line for their short form.
  const rest = option.consequences.filter((line) => !line.endsWith(" is defeated."));
  const windowsLines = option.reminders.length > 0 ? 1 : 0;
  const consequenceRoom = roomAt(y) - windowsLines;
  if (rest.length > 0 && consequenceRoom >= 1) {
    const consequences = scene.add
      .text(text.x, y + 2, rest.join(" "), textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary))
      .setWordWrapWidth(text.width);
    if (option.consequencesShort && consequences.getWrappedText().length > consequenceRoom)
      consequences.setText(option.consequencesShort);
    consequences.setMaxLines(consequenceRoom);
    y += consequences.height + 4;
  }
  // The player's own windows to this hero defending (#1424): a heading and a line each where they fit, else the short
  // form, which is never left out.
  if (option.reminders.length > 0) {
    if (roomAt(y) >= 2)
      drawDefendReminders(scene, text.x, y + 2, text.width, bottom, option.reminders, option.reminderNames, 10);
    else drawDefendWindowsShort(scene, text.x, y + 2, text.width, option.reminderNames, 10);
  }
  return false;
}

/**
 * Shrinks the damage headline by `overflow` pixels of height and moves the lines under it up by what it gave, so the
 * card's last line stays on the card; returns the height given back. #1251: a defender's cost line that wraps
 * ("Exhausts Spider-Man 2099.") pushed "DEFEATED AT 3+" off the bottom of the card, and the headline is the one line
 * with size to spare.
 */
function shrinkToFit(
  damage: Phaser.GameObjects.Text,
  overflow: number,
  below: readonly Phaser.GameObjects.Text[],
): number {
  if (overflow <= 0) return 0;
  const before = damage.height;
  const size = Number.parseFloat(String(damage.style.fontSize));
  let next = shrunkDamageSize(size, before, overflow);
  if (next === size) return 0;
  damage.setFontSize(next);
  // One resize lands close; a second step covers rounding.
  if (before - damage.height < overflow && next > DEFEND_DAMAGE_FLOOR) {
    next = Math.max(DEFEND_DAMAGE_FLOOR, next - 2);
    damage.setFontSize(next);
  }
  const given = Math.max(0, before - damage.height);
  for (const line of below) line.y -= given;
  return given;
}

/** The dense shape: the title and the damage on one line, what it exhausts and the HP left under it. */
export function drawDenseOption(
  scene: Phaser.Scene,
  text: Rect,
  option: DefendOptionView,
  selected: boolean,
  pickHint?: DefendPanelArgs["pickHint"],
): void {
  const damage = scene.add
    .text(
      text.x + text.width,
      text.y,
      defendDamageOf(option.damageHeadline),
      textStyle(typeRole.stat, accent.heroRed.hex),
    )
    .setOrigin(1, 0);
  fitText(damage, text.width * 0.4, 20);
  const title = scene.add.text(
    text.x,
    text.y,
    selected ? `${option.title} ✓` : option.title,
    textStyle({ ...typeRole.rowTitle, size: 13 }, surface.ink.hex),
  );
  fitText(title, Math.max(1, text.width - damage.width - 8), 13);
  // The DEF value is drawn on its own after the names, so a long name is what gets cut, never the defense the player
  // compares options by ("Exhausts Spider-Man 2… · DEF 3.", not "Exhausts Spider-Man 2099 · D…").
  const defPart = option.defenseReduction > 0 ? ` · DEF ${option.defenseReduction}.` : "";
  const plainCost =
    defPart && option.costLine.endsWith(defPart) ? option.costLine.slice(0, -defPart.length) : option.costLine;
  const costLine = plainCost;
  const costY = text.y + Math.max(title.height, damage.height) + 2;
  const costStyle = textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary);
  const def = defPart && plainCost !== option.costLine ? scene.add.text(text.x, costY, defPart, costStyle) : null;
  const cost = scene.add.text(text.x, costY, costLine, costStyle);
  const costRoom = (pickHint ? text.width - DEFEND_PICK_RESERVE : text.width) - (def?.width ?? 0);
  // Shrunk to fit rather than wrapped to one line, which dropped the words past the edge ("Exhausts Hawkeye · DEF"
  // without its 5).
  fitText(cost, Math.max(1, costRoom), 11);
  if (def) {
    def.setFontSize(Number.parseFloat(String(cost.style.fontSize)));
    def.setX(cost.x + cost.width);
  }
  // On the cost line, whose right end is free (the title line holds the damage).
  pickHint?.(option.optionId, { x: text.x, y: cost.y, width: text.width, height: cost.height });
  // The HP left and the defeat threshold are both what the player decides on, so neither is cut while the card has
  // room: on one line when they fit, the threshold on a line of its own when the card has one to spare, and only on a
  // card too short for two lines do they share one, where the HP drops to its outcome and the threshold stays whole.
  const hpRole = { ...typeRole.label, size: 9 };
  const hpY = cost.y + cost.height + 2;
  const full = (option.hpLine ?? "").toUpperCase();
  const fits = (line: string, width: number) => fitsAt(scene, line, width, hpRole);
  const short = (option.hpLineShort ?? "").toUpperCase();
  // The last resort before any letter is cut: the outcome alone ("0–1 LEFT"), what the player decides on.
  const outcome = short.includes("→ ") ? short.slice(short.lastIndexOf("→ ") + 2) : short;
  const hpFor = (width: number): string => {
    const whole = [full, short].find((line) => line && fits(line, width));
    if (whole !== undefined) return whole;
    // Damage sent to another enemy: its outcome keeps its name, never read as the hero's own (#665).
    const named =
      option.damageTo && outcome
        ? namedOutcomeLine(option.damageTo.toUpperCase(), outcome, (line) => fits(line, width))
        : null;
    return named ?? (outcome || full);
  };
  const threshold = defeatLineOf(option);
  // The notes (#1424) go under the last line drawn: "Backflip in hand" with its marker, the short windows line. The
  // layout reserved their lines (`noteLines`), so they stay on the card.
  let lastY = hpY;
  const hpLabel = (y: number, line: string, width: number) => {
    const made = label(scene, text.x, y, line, hpRole, surface.ink.hex, ink.secondary);
    fitText(made, Math.max(1, width), 9);
    lastY = Math.max(lastY, made.y + made.height);
    return made;
  };
  const noteHeight =
    (option.tag ? 12 : 0) + (option.consequencesShort ? 12 : 0) + (option.reminders.length > 0 ? 12 : 0);
  const notes = (): void => {
    const bottom = text.y + text.height;
    let y = lastY + 2;
    // Tough, Overkill and Retaliate in their short form: a dense card has no room for the sentences, and these change
    // the decision, so the line is never dropped (#1449). It shares the tag's line when both fit, else takes the next
    // line, else (a card with no line left) shrinks onto the tag's line: never off the card, never left out.
    let tagEnd: { readonly x: number; readonly y: number } | null = null;
    let keywords: Phaser.GameObjects.Text | null = null;
    if (option.tag) {
      const objects = drawDefendTag(scene, text.x, y, text.width, option.tag, 10);
      tagEnd = { x: Math.max(...objects.map((o) => o.x + o.width)), y };
      y += (objects[0]?.height ?? 12) + 2;
    }
    if (option.consequencesShort) {
      keywords = scene.add.text(
        text.x,
        y,
        option.consequencesShort,
        textStyle({ ...typeRole.body, size: 10 }, surface.ink.hex, ink.secondary),
      );
      const beside = tagEnd ? text.x + text.width - (tagEnd.x + 10) : 0;
      if (tagEnd && keywords.width <= beside) {
        keywords.setPosition(tagEnd.x + 10, tagEnd.y);
      } else if (tagEnd && y + keywords.height > bottom + 0.5) {
        keywords.setPosition(tagEnd.x + 10, tagEnd.y);
        fitText(keywords, Math.max(1, beside), 8);
      } else if (option.reminders.length > 0 && compactNotesShareLine(y, bottom)) {
        // One line for both, the windows as their count when the names do not fit beside the keywords. Where that would cut
        // either of them, a line each at a smaller size.
        fitText(keywords, text.width * 0.6, 8);
        const x = keywords.x + keywords.width + 10;
        const windows = makeDefendWindowsShort(scene, x, y, text.x + text.width - x, option.reminderNames, 10);
        const cut = keywords.text !== option.consequencesShort || windows.text.endsWith("…");
        if (cut && compactNotesStackSmall(y, bottom)) {
          windows.destroy();
          keywords.setText(option.consequencesShort).setFontSize(9);
          fitText(keywords, text.width, 9);
          makeDefendWindowsShort(scene, text.x, y + 11, text.width, option.reminderNames, 9);
        }
        return;
      } else {
        fitText(keywords, text.width, 10);
        y += keywords.height + 2;
      }
    }
    if (option.reminders.length > 0)
      drawDefendWindowsShort(scene, text.x, y, text.width, option.reminderNames, 10, bottom);
  };
  const hpAndThreshold = (): void => {
    if (!threshold || !full) {
      if (threshold || full) hpLabel(hpY, threshold || hpFor(text.width), text.width);
      return;
    }
    const oneLine = `${hpFor(text.width)} · ${threshold}`;
    if (fits(oneLine, text.width)) {
      hpLabel(hpY, oneLine, text.width);
      return;
    }
    const hp = hpLabel(hpY, hpFor(text.width), text.width);
    if (hp.y + hp.height * 2 + 2 + noteHeight <= text.y + text.height + 0.5) {
      hpLabel(hp.y + hp.height + 2, threshold, text.width);
      return;
    }
    hp.destroy();
    const defeat = hpLabel(hpY, ` · ${threshold}`, text.width);
    const room = text.width - defeat.width;
    const shared = hpLabel(hpY, hpFor(room), room);
    defeat.setX(shared.x + shared.width);
  };
  hpAndThreshold();
  notes();
}

/** "THE STACK · 2", the open window in yellow with "← here". */
function drawStack(scene: Phaser.Scene, rect: Rect, view: DefendChoiceView): void {
  if (rect.height <= 0 || rect.width < 80) return;
  label(
    scene,
    rect.x,
    rect.y,
    t("defend.stackCount", { count: view.stack.length }),
    typeRole.label,
    surface.paper.hex,
    ink.body,
  );
  let y = rect.y + 18;
  for (const row of view.stack) {
    if (y + 14 > rect.y + rect.height) break;
    const style = row.openWindow
      ? textStyle({ ...typeRole.body, size: 12 }, signal.caution.hex, 1)
      : textStyle({ ...typeRole.body, size: 12 }, surface.paper.hex, ink.secondary);
    const line = scene.add
      .text(rect.x, y, row.openWindow ? t("defend.here", { row: row.label }) : row.label, style)
      .setWordWrapWidth(rect.width)
      .setMaxLines(1);
    y += line.height + 2;
  }
}
