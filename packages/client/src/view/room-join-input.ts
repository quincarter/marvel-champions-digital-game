/**
 * The "Join a room" field (issue #880): what the player typed or pasted, as the code it names. A bare code in any case
 * (dashes and spaces ignored), a `#join=` link or a `marvelchampions://join/<code>` link all read the same, so pasting
 * the host's link into the code field just works.
 */
import { joinLinkOf, type JoinLink } from "../live/join-link.js";

export const ROOM_CODE_LENGTH = 6;

/** The longest text the field takes: a join link that names its server (#1456). */
export const MAX_JOIN_INPUT_LENGTH = 400;

/** The room `input` names (and its server, when a link says), or null while it does not name one yet. */
export function joinLinkFromInput(input: string): JoinLink | null {
  const text = input.trim();
  if (text === "") return null;
  const fragment = /[#?&]join=([^#\s]+)/.exec(text);
  if (fragment) return joinLinkOf(fragment[1]!);
  const app = /^marvelchampions:\/\/join\/([^/?#\s]+)(?:\?([^#\s]*))?/i.exec(text);
  if (app) return joinLinkOf(app[2] ? `${app[1]!}&${app[2]}` : app[1]!);
  return joinLinkOf(text);
}

/** The field's own text kept tidy as it is typed: a short code in capitals, a pasted link left whole. */
export function tidyJoinInput(input: string): string {
  const text = input.trim();
  if (/[:/#=]/.test(text) || text.length > 16) return text;
  return text.replace(/[\s-]+/g, "").toUpperCase();
}
