/**
 * The recap's Grid | List switch (#659), on both views. Pressing either word shows that view; the focus stop over the
 * whole switch changes to the other one, so a controller needs one press. The view shown is filled, and marked, so it
 * is never told by color alone.
 */
import type Phaser from "phaser";
import type { VillainRecapView } from "../settings.js";
import { t } from "../i18n/translate.js";
import { border, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";
import { fitTight } from "./widgets.js";

export function drawRecapViewSwitch(
  scene: Phaser.Scene,
  rect: Rect,
  view: VillainRecapView,
  /** What it stands on: the grid's ink panel, or the list's paper sheet. */
  ground: "ink" | "paper",
  onPick: (view: VillainRecapView) => void,
): void {
  const line = ground === "ink" ? surface.paper.hex : surface.ink.hex;
  const under = ground === "ink" ? surface.ink.hex : surface.paper.hex;
  const half = rect.width / 2;
  const g = scene.add.graphics();
  (["grid", "list"] as const).forEach((side, i) => {
    const x = rect.x + i * half;
    const on = side === view;
    g.fillStyle(on ? line : under, 1).fillRect(x, rect.y, half, rect.height);
    const spec = { ...typeRole.rowTitle, size: 12 };
    const word = scene.add
      .text(
        x + half / 2,
        rect.y + rect.height / 2,
        `${on ? "● " : ""}${t(side === "grid" ? "villainRecap.view.grid" : "villainRecap.view.list")}`,
        textStyle(spec, on ? under : line),
      )
      .setOrigin(0.5);
    fitTight(word, half - 8, spec.size);
    const zone = scene.add.zone(x, rect.y, half, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    // The list scrolls right under it: a swipe that lifts here is not a press (#227).
    onTap(zone, () => {
      if (!on) onPick(side);
    });
  });
  g.lineStyle(border.control, line, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
}
