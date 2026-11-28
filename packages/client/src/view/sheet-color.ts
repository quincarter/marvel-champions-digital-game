/**
 * A color as a panel's model gives it to an element: the design token's custom property for its channel (so dark mode
 * maps it, `@mc/ui` `TokensStyles`), else the color itself.
 */
import { accent, signal, status, surface } from "../tokens.js";

type Channel = "text" | "fill" | "line";

/** Token colors by hex, to the name the tokens stylesheet gives them (`--mc-<channel>-<name>`). */
const TOKEN_NAMES = new Map<number, string>([
  [surface.void.hex, "void"],
  [surface.ink.hex, "ink"],
  [surface.paper.hex, "paper"],
  [surface.parchment.hex, "parchment"],
  [surface.card.hex, "card"],
  [surface.inkOnHue.hex, "ink-on-hue"],
  [accent.heroRed.hex, "red"],
  [accent.redDeep.hex, "red-deep"],
  [signal.cost.hex, "cost"],
  [signal.heal.hex, "heal"],
  [signal.caution.hex, "caution"],
  [signal.spent.hex, "spent"],
  [status.stunned.hex, "stunned"],
  [status.confused.hex, "confused"],
  [status.tough.hex, "tough"],
]);

const hex6 = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** A color as a panel draws it: the token's variable for a token (so dark mode applies), else the color itself. */
export function sheetColor(hex: number, channel: Channel): string {
  const name = TOKEN_NAMES.get(hex);
  return name ? `var(--mc-${channel}-${name}, ${hex6(hex)})` : hex6(hex);
}

/** Every token `sheetColor` names; the tokens stylesheet must define each (`sheet-color.test.ts` checks it does). */
export const SHEET_TOKENS: ReadonlyMap<number, string> = TOKEN_NAMES;
