/**
 * A lobby change carries the whole `tableRules` object, and the room replaces what it had. So a second change made before
 * the room answers the first would undo it: it was worked out from rules that did not have the first one yet. The host's
 * device keeps the rules it last sent until the room shows them, and puts each new change on top of those.
 */
export type LobbyRules = Readonly<Record<string, unknown>>;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `sent` (the rules not answered yet, or `seen` when there are none) with only what `wanted` changes from `seen`. */
export function rulesOnTopOf(sent: LobbyRules | null, seen: LobbyRules, wanted: LobbyRules): LobbyRules {
  const rules: Record<string, unknown> = { ...(sent ?? seen) };
  for (const key of new Set([...Object.keys(seen), ...Object.keys(wanted)])) {
    if (same(seen[key], wanted[key])) continue;
    if (key in wanted) rules[key] = wanted[key];
    else delete rules[key];
  }
  return rules;
}

/** The rules still waiting for the room: none once it shows them, refuses something, or this device is not connected. */
export const rulesStillSent = (
  sent: LobbyRules | null,
  room: { readonly shown: LobbyRules | undefined; readonly refused: boolean; readonly connected: boolean },
): LobbyRules | null => (sent && room.connected && !room.refused && !same(sent, room.shown) ? sent : null);
