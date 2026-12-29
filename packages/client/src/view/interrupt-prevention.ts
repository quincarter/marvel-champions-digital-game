/**
 * What an interrupt on offer would prevent of the damage about to be dealt (#394): Backflip's "prevent all of that
 * damage" against Rhino's 3 is stamped "PREVENTS 3 DAMAGE" on the window. Read off the ability's own `preventDamage`
 * effect and the window's `dealDamage` event with the engine's own `resolveValue`, never guessed: an amount the player
 * only fixes by playing it (an X paid, counters removed as its cost) or a prevention behind a choice shows nothing.
 */
import { t } from "../i18n/translate.js";
import type { AbilityId } from "@mc/content";
import { activeAbilityRefs, applyCommand, remainingHitPoints, resolveValue } from "@mc/engine";
import type {
  EngineDeps,
  EffectContext,
  FrameId,
  GameEvent,
  GameState,
  InstanceId,
  StackFrame,
  ValueSpec,
} from "@mc/engine";
import { cardName, shortSeatName } from "./names.js";

/** A value read from what playing the ability binds (`var`: an X paid, an amount removed as its cost) is not known yet. */
function readsPlayTimeVars(value: ValueSpec): boolean {
  const walk = (node: unknown): boolean =>
    typeof node === "object" &&
    node !== null &&
    ((node as { kind?: unknown }).kind === "var" || Object.values(node).some(walk));
  return walk(value);
}

export interface PreventionPreview {
  /** The damage about to be dealt. */
  readonly incoming: number;
  /** How much of it the interrupt prevents. */
  readonly prevented: number;
  /** The hit points it lands on, now, if the window resolves, and with the interrupt; null where the engine can't say. */
  readonly hp: HpPreview | null;
  /** What the engine has the target take if the window resolves, and with the interrupt; null where it can't say. */
  readonly taken: TakenPreview | null;
}

export interface TakenPreview {
  readonly ifResolves: number;
  readonly withInterrupt: number;
  /** The character the damage is dealt to, and whether it is the identity of the player deciding. */
  readonly targetName: string;
  readonly ownHero: boolean;
}

export interface HpPreview {
  /** The character the damage is dealt to: a hero by its short name, "Spider-Man". */
  readonly targetName: string;
  readonly now: number;
  readonly ifResolves: number;
  readonly withInterrupt: number;
}

/** The open damage window: its choice, and the live event it is about (an earlier interrupt may have changed it). */
interface DamageWindow {
  readonly choice: NonNullable<GameState["pendingChoice"]>;
  readonly event: Extract<NonNullable<StackFrame & { kind: "event" }>["event"], { kind: "dealDamage" }>;
  /** The event's frame on the stack, which the window's answer resolves; null when it can't be found. */
  readonly frameIndex: number | null;
}

function damageWindowOf(state: GameState): DamageWindow | null {
  const choice = state.pendingChoice;
  if (choice?.prompt.kind !== "chooseTriggers" || choice.prompt.event.kind !== "dealDamage") return null;
  // The prompt keeps the event as the window opened; the engine reads the pending amount off the event's own frame
  // once an earlier interrupt in the window has changed it (window.ts `answered`), so this does too.
  const window = state.stack.find((f) => f.frameId === choice.frameId);
  const eventFrameId = window?.kind === "window" ? window.eventFrameId : null;
  const index = eventFrameId ? state.stack.findIndex((f) => f.frameId === eventFrameId) : -1;
  const frame = index >= 0 ? state.stack[index] : undefined;
  if (frame?.kind === "event" && frame.event.kind === "dealDamage")
    return { choice, event: frame.event, frameIndex: index };
  return { choice, event: choice.prompt.event, frameIndex: null };
}

/**
 * The damage the window's event would have its target take if the window closed with `amount` left to deal: the engine
 * itself answers, by declining the window on a copy of the game, so tough, constant reductions, caps, doubling and an
 * attack's own prevention (Brazen Defense) all count as they will. Only that event's own resolution is read, up to its
 * frame being popped, never what the rest of the command goes on to do (a card not yet revealed). Null when its frame
 * can't be found or the command stops before it resolves (another window opens first).
 */
function takenIf(state: GameState, deps: EngineDeps, window: DamageWindow, amount: number): number | null {
  // Damage of 0 is never taken (RRG 1.8 "Prevent", p. 35): nothing to simulate.
  if (amount <= 0) return 0;
  if (window.frameIndex === null) return null;
  const frame = state.stack[window.frameIndex]!;
  if (frame.kind !== "event" || frame.event.kind !== "dealDamage") return null;
  const eventFrameId = frame.frameId;
  const damage = frame.event;
  // What the interrupt leaves of it, as `preventDamage` writes it.
  const copy =
    amount === damage.amount
      ? state
      : {
          ...state,
          stack: state.stack.map((f, i) =>
            i === window.frameIndex
              ? { ...frame, event: { ...damage, amount, dealt: damage.dealt ?? damage.amount } }
              : f,
          ),
        };
  const { choice } = window;
  const result = applyCommand(
    copy,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: [] },
    deps,
  );
  if (!result.ok) return null;
  const group = frame.group;
  if (!group) {
    // The event's own damage, by the frame that applied it: a later forced interrupt in the same window can deal
    // damage of its own to the same character before this hit lands (#1135), so the target alone does not say which.
    // Damage the engine reports without its frame is unknown, never guessed by target.
    for (const e of result.events) {
      if (e.type === "damageDealt") {
        if (e.frameId === undefined) return null;
        if (e.frameId === eventFrameId) return e.amount;
      }
      if (e.type === "framePopped" && e.frameId === eventFrameId) return 0;
    }
    return null;
  }
  return groupMemberTaken(result.state, result.events, deps, group);
}

/** The damage group's frame on the stack, if it is still there. */
const groupFrameOf = (state: GameState, groupId: FrameId) => {
  const frame = state.stack.find((f) => f.frameId === groupId);
  return frame?.kind === "damageGroup" ? frame : undefined;
};

/** Whether the open choice is an interrupt window on one of this damage group's own members. */
function isGroupWindow(state: GameState, groupId: FrameId): boolean {
  const choice = state.pendingChoice;
  if (choice?.prompt.kind !== "chooseTriggers") return false;
  const window = state.stack.find((f) => f.frameId === choice.frameId);
  const eventFrame = window?.kind === "window" ? state.stack.find((f) => f.frameId === window.eventFrameId) : undefined;
  return eventFrame?.kind === "event" && eventFrame.group?.frameId === groupId;
}

/**
 * A damage group's member pops its interrupt frame before any damage is applied: the group deals every member's damage
 * once the last window has closed (`resolve/damage-group.ts`). So the copy goes on declining the group's other members'
 * windows (each lands on its own target, and the real game's later windows are declined the same way on both copies;
 * every group builder makes one member per distinct target) until the group applies, then reads the member's own result
 * (cancelled, or the damage it took: the engine reports it per member, `damageGroupResolved`, 0 included, so a
 * nested or later hit on the same target is never mistaken for it). Another choice, or a group that never applies, is
 * unknown, not 0.
 */
function groupMemberTaken(
  from: GameState,
  firstEvents: readonly GameEvent[],
  deps: EngineDeps,
  group: { readonly frameId: FrameId; readonly index: number },
): number | null {
  let state = from;
  const events = [...firstEvents];
  const size = groupFrameOf(state, group.frameId)?.members.length ?? 0;
  for (let step = 0; step < size && groupFrameOf(state, group.frameId)?.stage === "interrupts"; step++) {
    const choice = state.pendingChoice;
    if (!choice || !isGroupWindow(state, group.frameId)) return null;
    const next = applyCommand(
      state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: [] },
      deps,
    );
    if (!next.ok) return null;
    state = next.state;
    events.push(...next.events);
  }
  const frame = groupFrameOf(state, group.frameId);
  if (frame) {
    if (frame.stage === "interrupts") return null;
    const member = frame.members[group.index];
    if (!member) return null;
    return member.cancelled ? 0 : (member.vars.amount ?? 0);
  }
  // The group is already done and gone: the engine reports what each member took when it applied (or was aborted).
  for (const e of events) {
    if (e.type !== "damageGroupResolved" || e.frameId !== group.frameId) continue;
    if (e.aborted) return 0;
    return e.members[group.index]?.taken ?? null;
  }
  return null;
}

/**
 * How much the ability on offer prevents (or the card's own preventing ability when the option is the card), read now:
 * "all", a number from the live state ("equal to your DEF", "the counters on this card"), or null when unknown.
 */
function preventAmountOf(
  state: GameState,
  deps: EngineDeps,
  instanceId: InstanceId,
  abilityId: AbilityId | null,
  context: EffectContext,
): number | "all" | null {
  const ids = abilityId ? [abilityId] : activeAbilityRefs(state, instanceId, deps).map((ref) => ref.id);
  for (const id of ids) {
    const effect = deps.abilities[id]?.effects.find((e) => e.kind === "preventDamage");
    if (effect?.kind !== "preventDamage") continue;
    if (effect.amount === undefined) return "all";
    if (readsPlayTimeVars(effect.amount)) return null;
    try {
      return resolveValue(state, effect.amount, context, deps);
    } catch {
      return null;
    }
  }
  return null;
}

/** Per game state and option: the preview runs the engine twice, and the panel redraws on every pick and resize. */
const previews = new WeakMap<GameState, Map<string, PreventionPreview | null>>();

export function preventionPreviewOf(
  state: GameState,
  deps: EngineDeps,
  option: { readonly instanceId: InstanceId; readonly abilityId: AbilityId | null },
): PreventionPreview | null {
  const key = `${option.instanceId}/${option.abilityId ?? ""}`;
  let cached = previews.get(state);
  if (cached?.has(key)) return cached.get(key)!;
  const preview = computePreview(state, deps, option);
  if (!cached) previews.set(state, (cached = new Map()));
  cached.set(key, preview);
  return preview;
}

function computePreview(
  state: GameState,
  deps: EngineDeps,
  option: { readonly instanceId: InstanceId; readonly abilityId: AbilityId | null },
): PreventionPreview | null {
  const window = damageWindowOf(state);
  if (!window) return null;
  const { event } = window;
  // Unpreventable damage (§H3.3) takes no prevention, though an interrupt with another effect is still offered on it.
  if (event.unpreventable === true) return null;
  const incoming = event.amount;
  if (incoming <= 0) return null;
  // "Self" reads the card on offer where it is now: in hand for an event, in play for a support or upgrade.
  const context: EffectContext = {
    selfInstanceId: option.instanceId,
    controllerId: window.choice.playerId,
    event,
    bindings: {},
    deps,
  };
  const amount = preventAmountOf(state, deps, option.instanceId, option.abilityId, context);
  if (amount === null) return null;
  const prevented = amount === "all" ? incoming : Math.min(incoming, Math.max(0, amount));
  if (prevented <= 0) return null;
  const taken = takenPreviewOf(state, deps, window, incoming - prevented);
  return { incoming, prevented, hp: hpPreviewOf(state, deps, window, taken), taken };
}

function takenPreviewOf(state: GameState, deps: EngineDeps, window: DamageWindow, left: number): TakenPreview | null {
  const ifResolves = takenIf(state, deps, window, window.event.amount);
  const withInterrupt = takenIf(state, deps, window, left);
  if (ifResolves === null || withInterrupt === null) return null;
  const target = window.event.targetInstanceId;
  const seat = state.players.find((player) => player.identity.instanceId === target);
  return {
    ifResolves,
    withInterrupt,
    targetName: seat ? shortSeatName(state, seat.playerId, null) : cardName(state, target),
    ownHero: seat?.playerId === window.choice.playerId,
  };
}

/**
 * How much of the damage the target would take the option prevents, 0 included (#1135): "prevented" of "incoming". Both
 * are measured by what the target takes, after tough, constant reductions and caps, by declining the window on a copy
 * of the game (`takenIf`), so a Reduce-by-1 rule shows "prevents 2 of 2" for 3 incoming, not 3. Null when the window is
 * not a damage window, the option has no `preventDamage` effect, the amount is only fixed by playing it, or nothing
 * would be taken. Unpreventable damage (the engine's `dealDamage.unpreventable`, the MC62 insert's "cannot be reduced
 * or prevented") takes no prevention, so an option that would prevent it prevents 0.
 */
function computeAmount(
  state: GameState,
  deps: EngineDeps,
  option: { readonly instanceId: InstanceId; readonly abilityId: AbilityId | null },
): { readonly incoming: number; readonly prevented: number } | null {
  const window = damageWindowOf(state);
  if (!window) return null;
  const { event } = window;
  const raw = event.amount;
  if (raw <= 0) return null;
  const context: EffectContext = {
    selfInstanceId: option.instanceId,
    controllerId: window.choice.playerId,
    event,
    bindings: {},
    deps,
  };
  const amount = preventAmountOf(state, deps, option.instanceId, option.abilityId, context);
  if (amount === null) return null;
  // What the target takes if the window resolves untouched; nothing is claimed where the engine can't say (a later
  // member of a damage group behind another choice), so the raw amount is never shown as if exact.
  const total = takenIf(state, deps, window, raw);
  if (total === null || total <= 0) return null;
  if (event.unpreventable === true) return { incoming: total, prevented: 0 };
  const left = amount === "all" ? 0 : Math.max(0, raw - Math.max(0, amount));
  const taken = takenIf(state, deps, window, left);
  if (taken === null) return null;
  return { incoming: total, prevented: Math.max(0, total - Math.min(total, taken)) };
}

/** Per game state and option, as `preventionPreviewOf`: a group member runs up to twice its member count of commands. */
const amounts = new WeakMap<GameState, Map<string, ReturnType<typeof computeAmount>>>();

export function preventionAmountOf(
  state: GameState,
  deps: EngineDeps,
  option: { readonly instanceId: InstanceId; readonly abilityId: AbilityId | null },
): { readonly incoming: number; readonly prevented: number } | null {
  const key = `${option.instanceId}/${option.abilityId ?? ""}`;
  let cached = amounts.get(state);
  if (cached?.has(key)) return cached.get(key)!;
  const amount = computeAmount(state, deps, option);
  if (!cached) amounts.set(state, (cached = new Map()));
  cached.set(key, amount);
  return amount;
}

function hpPreviewOf(
  state: GameState,
  deps: EngineDeps,
  window: DamageWindow,
  taken: TakenPreview | null,
): HpPreview | null {
  const now = remainingHitPoints(state, window.event.targetInstanceId, deps);
  if (now === undefined || !taken) return null;
  return {
    targetName: taken.targetName,
    now,
    ifResolves: Math.max(0, now - taken.ifResolves),
    withInterrupt: Math.max(0, now - taken.withInterrupt),
  };
}

/** The stamp's big line: "2 damage", or "1 of 3 damage" when the interrupt prevents only part of it. */
export function preventedAmountLine(preview: Pick<PreventionPreview, "incoming" | "prevented">): string {
  return preview.prevented >= preview.incoming
    ? t("villainPhase.prevented", { count: preview.prevented })
    : t("villainPhase.preventedOf", { count: preview.prevented, total: preview.incoming });
}
