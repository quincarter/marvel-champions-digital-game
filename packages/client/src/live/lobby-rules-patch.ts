/**
 * A lobby change carries the whole `tableRules` object, and the room replaces what it had. So a second change made before
 * the room answers the first would undo it: it was worked out from rules that did not have the first one yet. The room
 * session keeps the rules it last sent until the room shows them, and puts each new change on top of those.
 */
export type LobbyRules = Readonly<Record<string, unknown>>;

export const sameRules = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `base` with only what `wanted` changes from `seen`, the rules the change was worked out from. */
export function rulesOnTopOf(base: LobbyRules, seen: LobbyRules, wanted: LobbyRules): LobbyRules {
  const rules: Record<string, unknown> = { ...base };
  for (const key of new Set([...Object.keys(seen), ...Object.keys(wanted)])) {
    if (sameRules(seen[key], wanted[key])) continue;
    if (key in wanted) rules[key] = wanted[key];
    else delete rules[key];
  }
  return rules;
}
