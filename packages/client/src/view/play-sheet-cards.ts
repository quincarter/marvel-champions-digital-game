/** Every card one player has in play, as the sheet of them lists it (`view/play-sheet.ts`): each copy on its own. */
import { cardOf, controllerOf, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { characterPanel, type BoardModel, type CharacterPanel } from "./board-model.js";
import type { BoardLayout } from "./layout.js";
import type { PlayGroup, PlaySheetCard } from "./play-sheet.js";

export interface PlaySheetItem extends PlaySheetCard<InstanceId> {
  readonly panel: CharacterPanel;
  /** A card of its own in the play area's rows, as against one tucked against a host. */
  readonly ownPlace: boolean;
}

/**
 * The group a card lies in: one with hit points that is no upgrade or support stands with the allies, and the cards the
 * campaign gave you lie apart from the ones you played.
 */
export function playGroupFor({
  cardType,
  hp,
  campaign,
}: Pick<CharacterPanel, "cardType" | "hp" | "campaign">): PlayGroup {
  if (cardType === "ally") return cardType;
  if (campaign && hp === null) return "campaign";
  if (cardType === "upgrade" || cardType === "support") return cardType;
  return hp !== null ? "ally" : "other";
}

/** The play area's cards, then the player's upgrades and supports that lie on another card. */
export function playSheetItems(state: GameState, model: BoardModel): readonly PlaySheetItem[] {
  const me: PlayerId = model.perspectiveId;
  const row = model.myPlayArea;
  const seen = new Set<InstanceId>(row.map((panel) => panel.instanceId));
  const elsewhere: InstanceId[] = [];
  const own = (id: InstanceId): boolean => {
    const type = cardOf(state, id)?.type;
    return (type === "ally" || type === "upgrade" || type === "support") && controllerOf(state, id) === me;
  };
  const add = (id: InstanceId): void => {
    if (seen.has(id) || !own(id)) return;
    seen.add(id);
    elsewhere.push(id);
  };
  // In the play area but beside its row (a form card), then whatever is attached anywhere.
  for (const id of state.players.find((player) => player.playerId === me)?.playArea ?? []) add(id);
  for (const host of Object.values(state.instances)) for (const id of host.attachments) add(id);
  const item = (panel: CharacterPanel, ownPlace: boolean): PlaySheetItem => ({
    id: panel.instanceId,
    group: playGroupFor(panel),
    ready: !panel.exhausted,
    panel,
    ownPlace,
  });
  return [
    ...row.map((panel) => item(panel, true)),
    ...elsewhere.map((id) => item(characterPanel(state, id, gameDeps()), false)),
  ];
}

/** The campaign cards the hero's side may lay beside them. A table of picture tiles keeps them all in its play area. */
export const campaignForSide = (
  { myPlayArea }: Pick<BoardModel, "myPlayArea">,
  { pictureTiles }: Pick<BoardLayout, "pictureTiles">,
): readonly CharacterPanel[] => (pictureTiles ? [] : myPlayArea.filter((panel) => playGroupFor(panel) === "campaign"));
