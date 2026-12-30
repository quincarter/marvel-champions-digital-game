/** The cards attached to a hero that only count toward something (`view/counted-cards.ts`), as the table has them now. */
import type { AttachmentChip, BoardModel } from "../../../view/board-model.js";
import { countedCards, countedGoInPlay, type CountedCard } from "../../../view/counted-cards.js";
import { onIdentity } from "../../../view/hero-side-cards.js";
import type { BoardLayout } from "../../../view/layout.js";
import { hasPicture, isOwed } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import type { ZoneDrawers } from "../zone-drawers.js";

/** Those of `attachments` a picture and a count say all of. */
export const countedOf = (ctx: BoardDrawContext, attachments: readonly AttachmentChip[]): readonly CountedCard[] =>
  countedCards(
    attachments,
    ctx.tableMarks?.byCard,
    (chip) => isOwed(ctx, chip) || (ctx.marks?.usableAbilities.has(chip.instanceId) ?? false) || !hasPicture(ctx, chip),
  );

/** Those on the hero, wherever they are shown. */
export const countedOnHero = (ctx: BoardDrawContext, model: BoardModel): readonly CountedCard[] =>
  countedOf(ctx, onIdentity(model).attachments);

/** Before the hero is drawn: settles which of them the play area shows this draw, so the hero leaves them out. */
export function settleCounted(
  ctx: BoardDrawContext,
  drawers: Pick<ZoneDrawers, "countedInPlay">,
  layout: BoardLayout,
  model: BoardModel,
): void {
  const { playArea } = layout.zones;
  if (!playArea || !countedGoInPlay(layout)) return;
  for (const { chip } of drawers.countedInPlay?.(ctx, playArea, model) ?? [])
    ctx.frame.countedInPlay.add(chip.instanceId);
}

/** Those this draw shows in the play area. */
export const countedLaid = (ctx: BoardDrawContext, model: BoardModel): readonly CountedCard[] =>
  countedOnHero(ctx, model).filter(({ chip }) => ctx.frame.countedInPlay.has(chip.instanceId));
