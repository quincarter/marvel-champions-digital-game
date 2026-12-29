/** The cards a change names, in order: what a scrolling row brings into view before its motion. */
import type { GameEvent, GameState, InstanceId } from "@mc/engine";

/**
 * Every card a command's events name, whatever the field is called (`from`, `incoming`, `discarded`, ...): each string
 * in them that `isCard` knows. Cards only offered (a choice, a window's candidates, a blocked scheme's reasons) are not
 * changed, so they are passed over.
 */
export function cardsTouchedBy(events: readonly GameEvent[], isCard: (id: string) => boolean): readonly InstanceId[] {
  const ids = new Set<InstanceId>();
  const walk = (value: unknown): void => {
    if (typeof value === "string") {
      if (isCard(value)) ids.add(value as InstanceId);
    } else if (typeof value === "object" && value !== null) Object.values(value).forEach(walk);
  };
  for (const event of events) {
    if (event.type === "choiceRequested") continue;
    if (event.type === "windowOpened") {
      const { candidates: _offered, ...rest } = event;
      walk(rest);
    } else if (event.type === "choiceFoundNothing") {
      const { blocked: _why, ...rest } = event;
      walk(rest);
    } else walk(event);
  }
  return [...ids];
}

/** The cards that differ between two tables, for a change drawn later than its events (the villain phase's beats). */
export function cardsChangedBetween(before: GameState, after: GameState): readonly InstanceId[] {
  return (Object.keys(after.instances) as InstanceId[]).filter((id) => {
    const was = before.instances[id];
    const is = after.instances[id];
    return was !== is && JSON.stringify(was) !== JSON.stringify(is);
  });
}
