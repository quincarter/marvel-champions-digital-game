/**
 * A target picked on the table itself (`view/table-targeting.ts`): the rest of the table dims, the target pointed at or
 * focused shows its outcome on the card, and the layout's prompt box asks, says what would happen and holds Cancel.
 * The legal targets' rings are the board's own (`BoardScene#drawTargetRings`), which also calls `place` here, so the
 * dim and the burst follow a row that scrolls.
 */

import type { InstanceId } from "@mc/engine";
import { accent, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { t } from "../../i18n/translate.js";
import type { Rect } from "../../view/layout.js";
import { dimRects, tableTargetWords } from "../../view/table-targeting.js";
import type { TargetingPanel } from "../../view/targeting-panel.js";
import type { BoardDrawContext } from "./context.js";
import { registerPickGlyph, registerPickMore } from "./pick-hints.js";
import { drawPromptBox } from "./prompt-box.js";

/** How far the light around a legal target reaches: its ring and the health plate hung under it. */
const HOLE_MARGIN = 4;
const DIM_ALPHA = 0.55;
const GLYPH_HEIGHT = 22;
const BURST_SPIKES = 12;

export interface TableTargetMarks {
  /** Puts the dim and the burst where the cards are now. */
  place(): void;
}

export function drawTableTargeting(
  ctx: BoardDrawContext,
  table: Rect,
  box: Rect,
  panel: TargetingPanel,
  question: string,
  active: InstanceId | null,
  rectOf: (id: InstanceId) => Rect | undefined,
): TableTargetMarks {
  const { scene } = ctx;
  const dim = scene.add.graphics();
  const burst = scene.add.container(0, 0);
  const amount = panel.options.find((option) => option.instanceId === active)?.burst;
  if (amount !== undefined) {
    const star = scene.add.graphics();
    const points = Array.from({ length: BURST_SPIKES * 2 }, (_, index) => {
      const radius = index % 2 === 0 ? 1 : 0.68;
      const angle = (Math.PI * index) / BURST_SPIKES;
      return { x: Math.sin(angle) * radius * 56, y: -Math.cos(angle) * radius * 40 };
    });
    star.fillStyle(accent.heroRed.hex, 1).fillPoints(points as never, true);
    star.lineStyle(2, surface.ink.hex, 1).strokePoints(points as never, true, true);
    const text = scene.add.text(0, 0, `-${amount}`, textStyle(typeRole.villainTitle, surface.paper.hex)).setOrigin(0.5);
    burst.add([star, text]);
  }

  const { rect } = drawPromptBox(ctx, box, {
    ...tableTargetWordsFor(panel, question, active),
    // The panel's source card: a press reads it in full.
    onTitle: () => ctx.inspect(panel.source.instanceId),
    cancel: { label: t("common.cancel"), onClick: () => ctx.controller.cancel() },
  });

  for (const option of panel.options) {
    registerPickGlyph(ctx, option.instanceId, GLYPH_HEIGHT, ({ width, height }) => {
      const at = rectOf(option.instanceId);
      return at ? { x: at.x + at.width - width - 6, y: at.y + height / 2 + 6 } : null;
    });
  }
  registerPickMore(ctx, GLYPH_HEIGHT - 4, () => ({ x: rect.x + 12, y: rect.y - 14 }));

  const place = (): void => {
    const holes = panel.options.flatMap((option) => {
      const at = rectOf(option.instanceId);
      return at
        ? [
            {
              x: at.x - HOLE_MARGIN,
              y: at.y - HOLE_MARGIN,
              width: at.width + HOLE_MARGIN * 2,
              height: at.height + HOLE_MARGIN * 2,
            },
          ]
        : [];
    });
    dim.clear().fillStyle(surface.ink.hex, DIM_ALPHA);
    for (const part of dimRects(table, [...holes, rect])) dim.fillRect(part.x, part.y, part.width, part.height);
    const at = active === null ? undefined : rectOf(active);
    burst.setVisible(at !== undefined);
    if (at) {
      const scale = Math.min(1, at.width / 130, at.height / 110);
      burst.setPosition(at.x + at.width / 2, at.y + Math.min(at.height / 2, 80)).setScale(scale);
    }
  };
  place();
  return { place };
}

function tableTargetWordsFor(
  panel: TargetingPanel,
  question: string,
  active: InstanceId | null,
): { title: string; lines: { text: string }[] } {
  const words = tableTargetWords(panel, question, active);
  return { title: words.title, lines: words.lines.map((text) => ({ text })) };
}
