/**
 * Dragging an upgrade or a support onto the enemy or scheme its own ability goes at: which cards can be dragged, and
 * what each card under the arrow would mean. One more way to use the ability beside its button in Inspect. The engine
 * says what may be used (`legalActions`) and what its first choice would offer (`abilityTargets`); once the cost is
 * paid the same choice is asked as ever, and the drop answers it (`BoardController.droppedAnswer`).
 */
import {
  abilityTargets,
  cardOf,
  categoriesOf,
  getInstance,
  getPlayer,
  type AbilityTargets,
  type EngineDeps,
  type GameState,
  type IllegalAction,
  type InstanceId,
  type LegalAction,
  type LegalActions,
  type PlayerId,
} from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t } from "../i18n/translate.js";
import { abilityAttackRefusal } from "./attack-bar.js";
import type { AimTone, AimWords, DragStart } from "./drag-aim.js";
import type { UsableAbilityAction } from "./highlights.js";
import { cardName } from "./names-shown.js";
import { askPreview } from "./previews.js";
import { targetOptionOf } from "./targeting-panel.js";
import { abilityRemovalRefusal } from "./thwart-bar.js";

type AbilityEntry<Entry> = Entry & { readonly action: UsableAbilityAction["action"] };

/** The table a card is asked about on, and what the engine lists for the player who would use it. */
export interface AbilityTable {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly actions: LegalActions | null | undefined;
  readonly playerId: PlayerId;
}

const isEnemy = (state: GameState, id: InstanceId): boolean => categoriesOf(state, id).includes("enemy");
const isScheme = (state: GameState, id: InstanceId): boolean => categoriesOf(state, id).includes("scheme");

const toneOf = (state: GameState, id: InstanceId): AimTone =>
  isScheme(state, id) ? "thwart" : isEnemy(state, id) ? "attack" : "play";

/** Asked of every card drawn on every draw, so kept for as long as the table stands as it is. */
const asked = new WeakMap<GameState, Map<string, AbilityTargets | null>>();

/** What this ability could be aimed at, when an enemy or a scheme is among it; null for one that is not dragged. */
function aimOf({ state, deps, playerId }: AbilityTable, entry: AbilityEntry<LegalAction | IllegalAction>) {
  const { instanceId, abilityId } = entry.action;
  const key = `${instanceId}:${abilityId}:${playerId}`;
  const known = asked.get(state) ?? new Map<string, AbilityTargets | null>();
  asked.set(state, known);
  let aim = known.get(key);
  if (aim === undefined) {
    const found = abilityTargets(state, deps, playerId, instanceId, abilityId);
    const kept = found ? [...found.barred, ...found.unremovable].map((each) => each.instanceId) : [];
    const reach = [...(found?.targets ?? []), ...kept];
    aim = reach.some((id) => isEnemy(state, id) || isScheme(state, id)) ? found : null;
    known.set(key, aim);
  }
  return aim;
}

/** What the engine lists of this card's own abilities: usable, and refused. Only an upgrade's or a support's. */
function abilitiesOf({ state, actions }: AbilityTable, source: InstanceId) {
  const type = cardOf(state, source)?.type;
  if ((type !== "upgrade" && type !== "support") || (actions?.kind !== "turn" && actions?.kind !== "notYourTurn"))
    return { legal: [], illegal: [] };
  const own = <Entry extends LegalAction | IllegalAction>(entry: Entry): entry is AbilityEntry<Entry> =>
    entry.action.kind === "useAbility" && entry.action.instanceId === source;
  return {
    // Its cost is aimed at something itself: that is asked first, and a drop would read as its answer.
    legal: actions.legal.filter(own<LegalAction>).filter((entry) => entry.targets.length <= 1),
    illegal: actions.illegal.filter(own<IllegalAction>),
  };
}

/** Whether this upgrade or support has an ability to drag onto something, or had one until it was exhausted. */
export function abilityDrags(table: AbilityTable, source: InstanceId): boolean {
  const { legal, illegal } = abilitiesOf(table, source);
  return [...legal, ...illegal.filter(({ reason }) => reason === "already_exhausted" || reason === "no_valid_target")]
    .map((entry) => aimOf(table, entry))
    .some((aim) => aim !== null);
}

/** What using `entry` on `target` does, as far as it is settled before the player has paid. */
function outcomeOf(
  { state, deps }: AbilityTable,
  entry: UsableAbilityAction,
  aim: AbilityTargets,
  target: InstanceId,
): readonly string[] {
  if (aim.replacedBy.length > 0) return aim.replacedBy.map((status) => t(`drag.onlyRemoves.${status}`));
  // What is paid, or how much, can change what it does.
  const asksFirst =
    entry.needsPayment ||
    entry.costX ||
    entry.costHelp ||
    entry.combos ||
    entry.costCounters ||
    entry.costUnverified ||
    (entry.costBranches?.length ?? 0) > 1;
  if (asksFirst) return [t("drag.thenPay")];
  const answer = askPreview(state, entry.example, deps, aim.each ? undefined : [[target]]);
  return targetOptionOf(state, target, answer, deps).outcome ?? [];
}

/** What dragging this upgrade or support starts; null when none of its abilities can be aimed by a drag. */
export function abilityDragStartOf(table: AbilityTable, source: InstanceId): DragStart | null {
  const { state, deps, playerId } = table;
  const { legal, illegal } = abilitiesOf(table, source);
  const aimed = legal.flatMap((entry) => {
    const aim = aimOf(table, entry);
    return aim ? [{ entry, aim }] : [];
  });
  const refused = illegal.flatMap((entry) => {
    const aim = aimOf(table, entry);
    return aim ? [{ entry, aim }] : [];
  });
  if (aimed.length === 0 && refused.some(({ entry }) => entry.reason === "already_exhausted")) {
    // "Exhaust Disguise and your identity" (47013): the card may be ready, and the hero the one that is exhausted.
    const tired = getInstance(state, source)?.exhausted ? source : getPlayer(state, playerId)?.identity.instanceId;
    return { kind: "exhausted", id: tired ?? source };
  }

  const name = cardName(state, source);
  const targets = new Map<InstanceId, AimWords>();
  for (const { entry, aim } of aimed) {
    for (const id of aim.targets) {
      const power = toneOf(state, id);
      const other = targets.get(id)?.use;
      const title = aim.each
        ? t(power === "thwart" ? "drag.useOnEachScheme" : "drag.useOnEachEnemy", { name })
        : t("drag.useOn", { name, target: cardName(state, id) });
      targets.set(
        id,
        other
          ? { power, allowed: true, title, lines: [t("drag.thenWhich")], use: [...other, entry.action.abilityId] }
          : {
              power,
              allowed: true,
              title,
              lines: outcomeOf(table, entry, aim, id),
              use: [entry.action.abilityId],
            },
      );
    }
  }
  const bar = (id: InstanceId, why: string): void => {
    if (targets.has(id)) return;
    const title = t("drag.cantUseOn", { name, target: cardName(state, id) });
    targets.set(id, { power: toneOf(state, id), allowed: false, title, lines: [why] });
  };
  for (const { aim } of [...aimed, ...refused.filter((each) => each.entry.reason === "no_valid_target")]) {
    for (const { instanceId, bar: by } of aim.barred)
      bar(instanceId, abilityAttackRefusal(state, deps, playerId, instanceId, by));
    for (const { instanceId, block } of aim.unremovable)
      bar(instanceId, abilityRemovalRefusal(state, instanceId, block));
  }
  return targets.size > 0 ? { kind: "aim", aim: { source, targets } } : null;
}

/** The abilities a drop on this target would use, when the engine still lists them. */
export function droppedUses(
  table: AbilityTable,
  source: InstanceId,
  uses: readonly AbilityId[],
  target: InstanceId,
): readonly { readonly entry: UsableAbilityAction; readonly each: boolean }[] {
  return abilitiesOf(table, source).legal.flatMap((entry) => {
    const aim = uses.includes(entry.action.abilityId) ? aimOf(table, entry) : null;
    return aim?.targets.includes(target) ? [{ entry, each: aim.each }] : [];
  });
}
