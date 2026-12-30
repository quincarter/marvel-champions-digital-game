/** A character's leaning health bar on the new tables: green for the players' side, red for the villain's. */

import { accent, signal, status, surface } from "../../../tokens.js";
import { t } from "../../../i18n/translate.js";
import { countTween } from "../../../ui/bound-tween.js";
import type { CharacterPanel } from "../../../view/board-model.js";
import { hpNumber } from "../../../view/hp-format.js";
import { hpFromValue } from "../../../view/hp-motion.js";
import type { Rect } from "../../../view/layout.js";
import type { BoardDrawContext } from "../context.js";
import { ComicBar } from "./comic-bar.js";

const FRIENDS: readonly CharacterPanel["cardType"][] = ["hero_identity", "ally"];

/** The bar at `at`, counting on a change: "7 / 10", with a raised or lowered maximum's share after it. */
export function drawHealthBar(ctx: BoardDrawContext, at: Rect, panel: CharacterPanel, dim = 1): void {
  const hp = panel.hp!;
  const bonus = panel.stats.find((tile) => tile.label === "HP")?.bonus ?? 0;
  const tough = panel.statuses.some((pip) => pip.status === "tough");
  const bar = new ComicBar(ctx.scene, at, {
    fill: FRIENDS.includes(panel.cardType) ? signal.heal.hex : accent.heroRed.hex,
    alpha: dim,
    edge: tough ? { color: status.tough.hex, width: 3 } : { color: surface.inkOnHue.hex, width: 2 },
  });
  const show = (current: number): void =>
    bar.show({
      now: current,
      max: Number.isFinite(hp.max) ? hp.max : null,
      number: hpNumber(current),
      rest: ` / ${hpNumber(hp.max)}`,
      word: bonus === 0 ? "" : bonus > 0 ? `▲${bonus}` : `▼${-bonus}`,
      keepWord: true,
      ...(panel.unhurtable ? { shield: t("board.tag.unhurtable") } : {}),
    });
  show(hp.current);
  const tick = ctx.motion.hpTick(panel.instanceId);
  if (!tick || tick.tick.kind === "set") return;
  countTween(ctx.scene, bar.graphics, {
    from: hpFromValue(hp.current, tick.tick),
    to: hp.current,
    durationMs: tick.remainingMs,
    onStep: (value) => show(Math.round(value)),
  });
}
