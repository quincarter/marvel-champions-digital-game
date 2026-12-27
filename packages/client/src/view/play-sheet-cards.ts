/** Every card one player has in play, as the sheet of them lists it (`view/play-sheet.ts`): each copy on its own. */
import { cardOf, controllerOf, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { characterPanel, type BoardModel, type CharacterPanel } from "./board-model.js";
import type { PlayGroup, PlaySheetCard } from "./play-sheet.js";

export interface PlaySheetItem extends PlaySheetCard<InstanceId> {
  readonly panel: CharacterPanel;
  /** A card of its own in the play area's rows, as against one tucked against a host. */
  readonly ownPlace: boolean;
}

/** The group a card of this type lies in; one of another type with hit points stands with the allies. */
export function playGroupFor(type: string | undefined, hp: CharacterPanel["hp"]): PlayGroup {
  if (type === "ally" || type === "upgrade" || type === "support") return type;
  return hp !== null ? "ally" : "other";
}

export const playGroupOf = (state: GameState, panel: CharacterPanel): PlayGroup =>
  playGroupFor(cardOf(state, panel.instanceId)?.type, panel.hp);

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
    group: playGroupOf(state, panel),
    ready: !panel.exhausted,
    panel,
    ownPlace,
  });
  return [
    ...row.map((panel) => item(panel, true)),
    ...elsewhere.map((id) => item(characterPanel(state, id, gameDeps()), false)),
  ];
}
