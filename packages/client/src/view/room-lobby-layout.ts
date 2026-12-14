/**
 * Which arrangement the lobby's panels take at each screen size (issue #880). The lobby has three panels: the people and
 * seats, the table's settings, and chat. The page (`views/room-lobby/mc-room-lobby-page`) lays them out in CSS; this only
 * says which arrangement a screen gets.
 *
 * - **wide** (a landscape tablet, 900 to 1199): people and seats down the left, settings above chat on the right.
 * - **float** (a desktop, 1200 and up): people and seats on the left, settings the whole right column, chat a floating
 *   panel docked at the bottom-right corner, behind a Chat pill while it is closed.
 * - **triple** (an ultrawide, 2.2:1 and 1800 wide or more): seats, settings and chat as three columns.
 * - **stack** (a portrait tablet, 700 to 899): people and seats across the top, a tab strip under them choosing
 *   Settings or Chat for the rest.
 * - **tabs** (a phone, held either way): one tab strip choosing People and seats, Settings or Chat; one panel at a time.
 */
export type LobbyPanelId = "seats" | "settings" | "chat";
export type LobbyLayoutMode = "wide" | "float" | "triple" | "stack" | "tabs";

export const FLOAT_MIN_WIDTH = 1200;
export const TRIPLE_MIN_WIDTH = 1800;
export const TRIPLE_MIN_ASPECT = 2.2;
export const WIDE_MIN_WIDTH = 900;
export const STACK_MIN_WIDTH = 700;
/** A phone held sideways, up to this height: room for one panel, and the header keeps its one row. */
export const SHORT_LOBBY_HEIGHT = 480;
/** From this width a short screen is a tablet with its keyboard up, whose layout must not change under a message being typed. */
export const TABLET_MIN_WIDTH = 1000;

/** Which arrangement a screen of this size gets. */
export function modeOf(width: number, height: number): LobbyLayoutMode {
  if (width >= TRIPLE_MIN_WIDTH && width / height >= TRIPLE_MIN_ASPECT) return "triple";
  if (width >= FLOAT_MIN_WIDTH) return "float";
  if (height <= SHORT_LOBBY_HEIGHT && width < TABLET_MIN_WIDTH) return "tabs";
  if (width >= WIDE_MIN_WIDTH) return "wide";
  if (width >= STACK_MIN_WIDTH) return "stack";
  return "tabs";
}
