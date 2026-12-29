/**
 * "Play a card to put it here" in an empty play area, and the × beside it that turns it off (the Empty play area text
 * setting turns it on again).
 */
import { t } from "../../i18n/translate.js";
import { ink, typeRole } from "../../tokens.js";
import { appSession } from "../../session.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitWrapped } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import type { BoardDrawContext } from "./context.js";
import { focusKey } from "./selection.js";

/** The × and what it is pressed by: a thumb's width, though never past the play area it is in. */
const CROSS = 18;
const PRESS = 44;
const GAP = 6;
/** A narrower place has no width for a × beside words that still read. */
const CROSS_FROM = 120;

/** `colour`: the ink that reads on this table's ground. */
export function drawPlayAreaHint(ctx: BoardDrawContext, room: Rect, colour: number): void {
  // Not on the side of a teammate you are looking at: you play nothing there.
  if (!ctx.playAreaHint || appSession().store.state.peekSeat !== null) return;
  const { scene, hidePlayAreaHint: hide } = ctx;
  const middle = room.y + room.height / 2;
  // Its room is kept while setup shows the text with no ×, so the words stay put as the game begins.
  const cross = room.width >= CROSS_FROM ? CROSS + GAP : 0;
  const hint = scene.add
    .text(room.x + (room.width - cross) / 2, middle, t("board.playArea.empty"), {
      ...textStyle(typeRole.body, colour, ink.meta),
      align: "center",
    })
    .setOrigin(0.5);
  fitWrapped(hint, room.width - 12 - cross, 3, typeRole.body.size);
  if (!hide || cross === 0) return;

  const at: Rect = { x: hint.x + hint.width / 2 + GAP, y: middle - CROSS / 2, width: CROSS, height: CROSS };
  const inset = 5;
  const lines = scene.add.graphics().lineStyle(2, colour, ink.secondary);
  lines.lineBetween(at.x + inset, at.y + inset, at.x + CROSS - inset, at.y + CROSS - inset);
  lines.lineBetween(at.x + CROSS - inset, at.y + inset, at.x + inset, at.y + CROSS - inset);
  const height = Math.min(PRESS, room.height);
  // As far to the right of the × as the play area goes, and as far to its left.
  const width = Math.min(PRESS, 2 * (room.x + room.width - at.x - CROSS / 2));
  const zone = scene.add.zone(at.x + CROSS / 2, middle, width, height).setInteractive({ useHandCursor: true });
  onTap(zone, hide, "playAreaHint");
  ctx.frame.focusRects.set(focusKey({ kind: "playAreaHint" }), at);
}
