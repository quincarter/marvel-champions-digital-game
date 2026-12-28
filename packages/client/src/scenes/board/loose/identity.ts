/**
 * The identity as a bare card: its HP plate, stats, status marks and strips as any card-shaped character draws them, and
 * what only the wide panel said (form and aspect, hand size, lasting effects, Team-Up rings) on small plates over it
 * (`view/loose-identity.ts` places them).
 */

import { t } from "../../../i18n/translate.js";
import { turnedRect } from "../../../view/attachment-thumbs.js";
import { surface } from "../../../tokens.js";
import { handSizeChipText, type BoardModel, type CharacterPanel } from "../../../view/board-model.js";
import { dealtPileParts } from "../../../view/dealt-pile.js";
import { inactiveKeywordNote } from "../../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { identityPlates, looseIdentityLayout, type IdentityLayout } from "../../../view/loose-identity.js";
import { ringDiameterFor } from "../../../view/team-up-layout.js";
import { drawCharacter, drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawDealtPile } from "../dealt-pile.js";
import { boardTokenSize, boardTokenSpot } from "../first-player-token.js";
import { focusKey, looseDimAlpha } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { drawTeamUpRing } from "../team-up-badge.js";

export function drawLooseIdentity(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const height = Math.floor(Math.min(rect.height, rect.width / CARD_ASPECT));
  const card: Rect = { x: rect.x, y: rect.y, width: Math.floor(height * CARD_ASPECT), height };
  const me = model.me;
  // What the player put on the identity lies in the play row; what is on it besides stays on the card.
  const inRow = new Set(model.myPlayArea.map((panel) => panel.instanceId));
  const panel: CharacterPanel = { ...me, attachments: me.attachments.filter((one) => !inRow.has(one.instanceId)) };
  // The hand size has a plate of its own, so the card draws no strip for it.
  const { handSize: _handSize, ...bare } = panel;
  let hpTop: number | null = null;
  let badges: readonly Rect[] = [];
  let droppedTag: string | null = null;
  const under = ctx.scene.children.list.length;
  drawCharacter(ctx, card, bare, {
    shape: "card",
    onStatBlock: (top, covered) => ((hpTop = top), (badges = covered)),
    onTagDropped: (tag) => (droppedTag = tag),
  });

  const layout = layoutOf(ctx, card, panel, model, { hpTop, badges, droppedTag });
  drawPlates(ctx, me, layout);
  // The card and the plates on it, all but what is pressed, for a motion that turns it over.
  ctx.frame.characterCardArt.set(
    me.instanceId,
    ctx.scene.children.list.slice(under).filter((one) => one.type !== "Zone"),
  );
  // After the card, so the pile takes the pointer.
  drawDealtPile(ctx, card, "card", model.perspectiveId, model.myDealt);
  drawRings(ctx, model, layout);
}

function layoutOf(
  ctx: BoardDrawContext,
  card: Rect,
  panel: CharacterPanel,
  model: BoardModel,
  drawn: { readonly hpTop: number | null; readonly badges: readonly Rect[]; readonly droppedTag: string | null },
): IdentityLayout {
  const { hpTop, badges, droppedTag } = drawn;
  const seat = model.perspectiveId;
  const id = panel.instanceId;
  const tokenSize = boardTokenSize(card);
  const tokenAt = boardTokenSpot(card, tokenSize);
  const defeat = panel.defeat
    ? t(panel.defeat === "sittingOut" ? "board.seat.sittingOutPanel" : "board.seat.defeatedPanel")
    : null;
  const taken: Rect[] = [
    ...panel.attachments.flatMap((one) => ctx.frame.hitRects.get(one.instanceId) ?? []),
    // Attachment rects come turned with an exhausted card; the badges' are told upright.
    ...(panel.exhausted ? badges.map((badge) => turnedRect(badge, card)) : badges),
  ];
  // The status marks run along the top right, a second row under them for a Retaliate chip that needs it.
  const mark = Math.max(16, Math.min(26, Math.round(card.width * 0.2)));
  const markRows = panel.statuses.length > 0 && (panel.retaliate ?? 0) > 0 ? 2 : 1;
  return looseIdentityLayout({
    card,
    exhausted: panel.exhausted,
    plates: identityPlates({
      defeat,
      effects: panel.effects,
      teamUp: ctx.teamUpRings?.waiting.has(seat) ? t("teamUp.needsHeroShort") : null,
      droppedTag,
      inactive: inactiveKeywordNote(panel.inactiveKeywords),
      form: panel.subtitle,
      // The turned card says it too; the word keeps it from resting on shape alone.
      exhausted: panel.exhausted ? t("board.chip.exhausted") : null,
      handSize: model.me.handSize ? handSizeChipText(model.me.handSize) : null,
    }),
    token: { x: tokenAt.x - tokenSize / 2, y: tokenAt.y - tokenSize / 2, width: tokenSize, height: tokenSize },
    pile: model.myDealt.length > 0 ? (dealtPileParts(card, "card")?.rect ?? null) : null,
    obstacles: taken,
    hpTop,
    marksBottom: card.y + 6 + markRows * (mark + 4),
    rings: {
      keys: (ctx.teamUpRings?.byPlayer.get(seat) ?? []).map((badge) => `${badge.key}@${id}`),
      diameter: ringDiameterFor(ctx.teamUpRings?.smallScreen ?? false),
    },
  });
}

/** The plates and the "+N" that opens the rest; held back while the card is still turning under them. */
function drawPlates(ctx: BoardDrawContext, panel: CharacterPanel, layout: IdentityLayout): void {
  const { scene } = ctx;
  const id = panel.instanceId;
  const dim = looseDimAlpha(ctx.controller.selection, id);
  const before = scene.children.list.length;
  for (const { plate, rect } of layout.plates)
    // Out of the game is said at full strength on the greyed card.
    drawFootStrip(scene, rect, plate.words, plate.tone, plate.tone === "threat" ? 1 : dim);
  if (layout.more) {
    const { rect, folded } = layout.more;
    const effect = folded.some((plate) => plate.tone === "ability");
    drawFootStrip(scene, rect, `+${folded.length}`, effect ? "ability" : "note", dim);
    scene.add.graphics().lineStyle(1, surface.paper.hex, 0.8).strokeRect(rect.x, rect.y, rect.width, rect.height);
    // Inspect lists everything a plate could say.
    const open = (): void => ctx.inspect(id);
    addTapTarget(scene, rect, { onTap: open, onInspect: open });
    ctx.frame.focusRects.set(focusKey({ kind: "identityNotes", instanceId: id }), rect);
  }
  const turning = ctx.motion.exhaustMotion(id);
  if (!turning) return;
  const drawn = scene.children.list.slice(before) as unknown as (Phaser.GameObjects.Graphics & { active: boolean })[];
  for (const one of drawn) one.setVisible(false);
  scene.time.delayedCall(turning.remainingMs, () => {
    for (const one of drawn) if (one.active) one.setVisible(true);
  });
}

/** The seat's Team-Up rings, drawn after the card, so a click on one is the ring's. */
function drawRings(ctx: BoardDrawContext, model: BoardModel, layout: IdentityLayout): void {
  const rings = ctx.teamUpRings;
  const badges = rings?.byPlayer.get(model.perspectiveId) ?? [];
  if (!rings) return;
  for (const slot of layout.rings) {
    const badge = badges.find((one) => slot.key === `${one.key}@${model.me.instanceId}`);
    if (badge) drawTeamUpRing(ctx.scene, slot, badge, rings);
  }
}
