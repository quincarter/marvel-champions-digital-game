/**
 * The buttons that act on the inspected card, from the view model and the engine's own answers (`status.playable`,
 * `abilities`, the open choice): which are shown, what they say, which is dimmed and why, and what each runs. A button is
 * never offered because the client guessed it was legal: the engine's `legalActions` already decided, in the model.
 */
import { t } from "../../i18n/translate.js";
import type { InspectActionInput, InspectActionsInput } from "../../components/inspect/shared/inspect.types.js";
import type { InspectContext, InspectOps } from "./context.js";

export interface BuiltActions {
  readonly input: InspectActionsInput;
  /** What each button's id runs. */
  readonly runs: ReadonlyMap<string, () => void>;
  /** The id Enter / A presses, or null when the sheet has no primary action. */
  readonly primary: string | null;
}

/**
 * One button per usable ability, led by "Play it" for a hand card whose play is listed too: Slingshot (50013) is an ally to
 * play for 3 as well as "Spend a [energy] resource → put Slingshot into play from your hand" (issue #634), and with only
 * the ability buttons a phone, whose tap opens this sheet, had no way to play her.
 */
function abilityButtons(
  ctx: InspectContext,
  ops: InspectOps,
): readonly { readonly id: string; readonly label: string; readonly run: () => void }[] {
  const instanceId = ctx.instanceId;
  const uses = ctx.model.abilities.map((ability, index) => ({
    id: `ability:${index}`,
    label: ability.label,
    run: (): void => {
      ops.close();
      // The identity's "play the top card of this deck" Action, offered on the deck's top card, is used on the identity.
      const source = ability.sourceInstanceId ?? instanceId;
      if (source) ops.useAbility(source, ability.abilityId);
    },
  }));
  if (!ctx.playListed) return uses;
  return [
    {
      id: "play",
      label: t("inspect.play"),
      run: (): void => {
        ops.close();
        if (instanceId) ops.play(instanceId);
      },
    },
    ...uses,
  ];
}

const payWithOf = (ctx: InspectContext, ops: InspectOps) => (): void => {
  const instanceId = ctx.instanceId;
  ops.close();
  if (instanceId) ops.payWith(instanceId);
};

const playOf = (ctx: InspectContext, ops: InspectOps) => (): void => {
  const instanceId = ctx.instanceId;
  ops.close();
  if (instanceId) ops.play(instanceId);
};

/** "Attack it" / "Thwart it" on an enemy or a scheme one of the player's characters can go at now. */
function strikeButton(ctx: InspectContext, ops: InspectOps, runs: Map<string, () => void>): InspectActionInput[] {
  const { instanceId, strike } = ctx;
  if (!strike || !instanceId) return [];
  runs.set("strike", () => {
    ops.close();
    ops.strike(instanceId);
  });
  return [{ id: "strike", label: t(`inspect.strike.${strike}`), kind: "primary", big: true }];
}

const chooseOf = (ctx: InspectContext, ops: InspectOps): (() => void) => {
  const optionId = ctx.choice?.optionId ?? "";
  return () => {
    ops.close();
    ops.choose(optionId);
  };
};

/** The "Rules & state" panel's buttons (every shape but a phone). */
export function panelActions(ctx: InspectContext, ops: InspectOps): BuiltActions {
  const { model } = ctx;
  const runs = new Map<string, () => void>();
  const none: BuiltActions = { input: { buttons: [], stack: false, note: null }, runs, primary: null };
  // Why this card cannot be chosen, where the choice buttons would be.
  if (ctx.note) return { ...none, input: { buttons: [], stack: false, note: ctx.note } };

  // Answering the open decision, when the sheet was opened from one.
  if (ctx.choice) {
    runs.set("choose", chooseOf(ctx, ops));
    runs.set("cancel", ops.close);
    return {
      input: {
        stack: false,
        note: null,
        buttons: [
          { id: "choose", label: ctx.choice.label, kind: "primary", big: true },
          { id: "cancel", label: t("inspect.cancel"), kind: "quiet", big: false },
        ],
      },
      runs,
      primary: "choose",
    };
  }

  // A card in play with a usable action ability: one button per ability, checked before "Play it" below.
  // `status.playable` is also true for these, so without this order a card with an ability and no play of its own would
  // show "Play it" and silently do nothing when tapped.
  if (model.abilities.length > 0) {
    const uses = abilityButtons(ctx, ops);
    const strike = strikeButton(ctx, ops, runs);
    for (const use of uses) runs.set(use.id, use.run);
    return {
      input: {
        stack: uses.length + strike.length > 1,
        note: null,
        buttons: [
          ...strike,
          ...uses.map((use, index) => ({
            id: use.id,
            label: use.label,
            kind: index === 0 && strike.length === 0 ? ("primary" as const) : ("secondary" as const),
            big: uses.length === 1,
          })),
        ],
      },
      runs,
      primary: strike[0]?.id ?? uses[0]?.id ?? null,
    };
  }

  // PLAY IT / USE AS RESOURCE: D08's own pair, split when both apply, either one full-width alone.
  const showPlay = model.status.playable === true;
  const showPay = model.resourceIcons.length > 0 && (ctx.isHandCard || ctx.spendableTucked);
  const buttons: InspectActionInput[] = strikeButton(ctx, ops, runs);
  let primary: string | null = buttons[0]?.id ?? null;
  if (showPlay) {
    runs.set("play", playOf(ctx, ops));
    primary = "play";
    buttons.push({
      id: "play",
      label: t("inspect.play"),
      kind: "primary",
      big: true,
      ...(model.perPlayerCost && model.currentCost !== null ? { value: String(model.currentCost) } : {}),
    });
  }
  if (showPay) {
    const enabled = model.canPayAsResource;
    runs.set("pay", payWithOf(ctx, ops));
    if (enabled && !showPlay) primary = "pay";
    buttons.push({
      id: "pay",
      label: t("inspect.useAsResource"),
      kind: "onInk",
      big: !showPlay,
      ...(enabled ? {} : { disabled: t("inspect.openPayFirst") }),
    });
  }
  return { input: { buttons, stack: false, note: null }, runs, primary };
}

/** The phone sheet's footer buttons: "dim, don't hide", so Play stays in place when it cannot be pressed now. */
export function sheetActions(ctx: InspectContext, ops: InspectOps): BuiltActions {
  const { model } = ctx;
  const runs = new Map<string, () => void>();
  const built = (buttons: InspectActionInput[], primary: string | null): BuiltActions => ({
    input: { buttons, stack: false, note: null },
    runs,
    primary,
  });
  // Opened from an open decision (a campaign briefing's role-building, Seats, Scenario select): the sheet offers that
  // answer directly, the phone's twin of the panels' Select button.
  if (ctx.choice) {
    runs.set("choose", chooseOf(ctx, ops));
    return built([{ id: "choose", label: ctx.choice.label, kind: "primary", big: false }], "choose");
  }
  if (ctx.note)
    return built(
      [{ id: "note", label: t("inspect.cantChoose"), kind: "primary", big: false, disabled: ctx.note }],
      null,
    );
  // A card in play with a usable ability gets its ability buttons instead: `status.playable` is true for a `useAbility`
  // match too, and Aunt May's sheet offered "Play 1", which sent a play for a card already in play and did nothing.
  if (model.abilities.length > 0) {
    const uses = abilityButtons(ctx, ops);
    const strike = strikeButton(ctx, ops, runs);
    for (const use of uses) runs.set(use.id, use.run);
    return built(
      [
        ...strike,
        ...uses.map((use, index) => ({
          id: use.id,
          label: use.label,
          kind: index === 0 && strike.length === 0 ? ("primary" as const) : ("onInk" as const),
          big: false,
        })),
      ],
      strike[0]?.id ?? uses[0]?.id ?? null,
    );
  }
  const canPlay = model.status.playable === true;
  const showPlay = canPlay || (model.status.playable === false && ctx.isHandCard);
  const showPay = model.resourceIcons.length > 0 && (ctx.isHandCard || ctx.spendableTucked);
  const buttons: InspectActionInput[] = strikeButton(ctx, ops, runs);
  let primary: string | null = buttons[0]?.id ?? null;
  if (showPlay) {
    runs.set("play", playOf(ctx, ops));
    if (canPlay) primary = "play";
    buttons.push({
      id: "play",
      label: t("inspect.play"),
      kind: "primary",
      big: true,
      ...(model.perPlayerCost && model.currentCost !== null ? { value: String(model.currentCost) } : {}),
      ...(canPlay ? {} : { disabled: model.status.message ?? "" }),
    });
  }
  if (showPay) {
    const enabled = model.canPayAsResource;
    runs.set("pay", payWithOf(ctx, ops));
    if (enabled && !canPlay) primary = "pay";
    buttons.push({
      id: "pay",
      label: t("inspect.useAsResource"),
      kind: "onInk",
      big: false,
      ...(enabled ? {} : { disabled: t("inspect.openPayFirst") }),
    });
  }
  return built(buttons, primary);
}
