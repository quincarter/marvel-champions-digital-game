/** The cards attached to a hero that only count toward something (`view/counted-cards.ts`), as the table has them now. */
import type { AttachmentChip, BoardModel } from "../../../view/board-model.js";
import { countedCards, type CountedCard } from "../../../view/counted-cards.js";
import { onIdentity } from "../../../view/hero-side-cards.js";
import { hasPicture, isOwed } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";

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

/** Those this draw shows in the play area (`BoardFrame.laidAside`). */
export const countedLaid = (ctx: BoardDrawContext, model: BoardModel): readonly CountedCard[] =>
  countedOnHero(ctx, model).filter(({ chip }) => ctx.frame.laidAside.counted.has(chip.instanceId));
