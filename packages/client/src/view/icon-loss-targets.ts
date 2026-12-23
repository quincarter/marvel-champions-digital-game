/**
 * Hosts for a card that takes scheme icons away from what it attaches to (Mitigated Threat 61040, issue #1655): the
 * cards that have one of those icons to lose come first. Every other card stays a legal host and stays listed. Which
 * icons is read off the card's own constant rules (`gainsIcon.loses` on its host), so no card is named here.
 */
import {
  activeAbilityRefs,
  iconsOn,
  type CardIcon,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";

const ICONS: readonly CardIcon[] = ["acceleration", "amplify", "crisis", "hazard"];

/** The icons a constant ability takes from the card it is attached to. */
function iconsTakenFromHost(node: unknown, found: Set<CardIcon>): void {
  if (typeof node !== "object" || node === null) return;
  if (Array.isArray(node)) return node.forEach((child) => iconsTakenFromHost(child, found));
  const rule = node as { kind?: unknown; loses?: unknown; icon?: unknown; target?: { hostOfSelf?: unknown } };
  if (rule.kind === "gainsIcon" && rule.loses === true && rule.target?.hostOfSelf === true) {
    const icon = ICONS.find((candidate) => candidate === rule.icon);
    if (icon) found.add(icon);
  }
  Object.values(node).forEach((child) => iconsTakenFromHost(child, found));
}

/** `targets` with the ones holding an icon `cardId` would remove first, each group in its given order. */
export function iconHoldersFirst(
  state: GameState,
  deps: EngineDeps,
  cardId: InstanceId,
  targets: readonly InstanceId[],
): readonly InstanceId[] {
  const icons = new Set<CardIcon>();
  for (const ref of activeAbilityRefs(state, cardId)) iconsTakenFromHost(deps.abilities[ref.id], icons);
  if (icons.size === 0) return targets;
  const holds = (id: InstanceId): boolean => [...icons].some((icon) => iconsOn(state, deps, id, icon) > 0);
  return [...targets.filter(holds), ...targets.filter((id) => !holds(id))];
}
