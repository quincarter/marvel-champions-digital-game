/** What a villain-side pile answers to, however it is painted: where cards travel to it, its focus stop and its taps. */

import { faceVisible, type InstanceId } from "@mc/engine";
import { gameDeps } from "../../content/game-deps.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { inspectViewOf } from "../../view/inspect-model.js";
import type { Rect } from "../../view/layout.js";
import type { EncounterPile } from "../../view/loose-piles.js";
import { handVisibleHere } from "../hand-privacy-here.js";
import { pileKey, type BoardDrawContext } from "./context.js";
import { drawDeckLeftGlyph } from "./piles.js";
import { focusKey } from "./selection.js";
import { addTapTarget } from "./tap-target.js";

const readableHere = ({ game }: BoardDrawContext, id: InstanceId): boolean => {
  const { perspectiveId } = appSession().store.state;
  return (
    game !== null &&
    perspectiveId !== null &&
    faceVisible(game, id, inspectViewOf(game, id, perspectiveId, gameDeps(), handVisibleHere))
  );
};

/** Called after the pile at `box` is painted, with the `foot` its painter gave back and whether it is running out. */
export function bindPile(
  ctx: BoardDrawContext,
  box: Rect,
  pile: EncounterPile,
  { foot = null, runsOut = false }: { readonly foot?: number | null; readonly runsOut?: boolean } = {},
): void {
  const { scene } = ctx;
  const { kind, count, instanceId, siblings, pileTitle, areaName } = pile;
  // A loose table flies a stone out of its deck's box.
  if (kind === "scenarioDeck" && ctx.looseCards) ctx.frame.pileRects.set(pileKey(kind, undefined, pile.deck), box);
  // A card revealed from the deck or discarded to the pile travels from or to this box. A scenario area or deck is not
  // any other travel's anchor yet: no printed effect moves a card there with a motion this app plays.
  if (kind === "encounterDeck" || kind === "encounterDiscard" || kind === "victoryDisplay")
    ctx.frame.pileRects.set(pileKey(kind), box);
  // The deck is a stop only while its top card can be read on this device: a card back is nothing to stop at.
  if (kind === "encounterDeck" && instanceId && readableHere(ctx, instanceId))
    ctx.frame.focusRects.set(focusKey({ kind: "encounterDeck" }), box);
  if (kind === "victoryDisplay") ctx.frame.focusRects.set(focusKey({ kind: "victoryDisplay" }), box);

  // Every pile with a card in it is readable, the deck's own facedown top included: Inspect draws the honest facedown
  // face for it. A scenario area opens every card it holds: it is a shared faceup zone.
  const listsLeft = kind === "encounterDeck" && ctx.deckLeftTabs().includes("encounter");
  if (listsLeft && ctx.deckLeftTabs()[0] === "encounter") drawDeckLeftGlyph(ctx, box, foot, runsOut);
  if (count > 0 && instanceId) {
    ctx.frame.hitRects.set(instanceId, box);
    if (areaName) ctx.frame.focusRects.set(focusKey({ kind: "scenarioArea", name: areaName }), box);
    const open = (): void => ctx.inspect(instanceId, siblings.length > 0 ? siblings : undefined);
    // A discard pile, the victory display or a scenario area fans out; a hold still reads the top card.
    addTapTarget(scene, box, {
      onTap:
        kind === "encounterDiscard"
          ? () => ctx.openPile(t("board.pile.encounterDiscardPile"), siblings)
          : kind === "scenarioArea"
            ? () => ctx.openScenarioArea(areaName!)
            : pileTitle
              ? () => ctx.openPile(pileTitle, siblings)
              : listsLeft
                ? () => ctx.openDeckLeft("encounter")
                : open,
      onInspect: open,
    });
  } else if (listsLeft) {
    // An empty deck can still have cards dealt facedown out of it.
    const left = (): void => ctx.openDeckLeft("encounter");
    addTapTarget(scene, box, { onTap: left, onInspect: left });
  }
}
