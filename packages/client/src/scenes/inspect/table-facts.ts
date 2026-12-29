/**
 * What the sheet takes from the table besides the view model, for the scene to hand the page model: the "Right now"
 * facts of a card in the game, a card in play as a chip, and the pack's and hero's names for the set line.
 */
import type { AnyCard } from "@mc/content";
import type { EngineDeps, GameState, InstanceId, LegalActions, PlayerId } from "@mc/engine";
import type { PictureSource } from "@mc/ui";
import { faceOf } from "../../view/board-model.js";
import { inspectFactsOf, type InspectFacts } from "../../view/inspect-facts.js";
import type { InspectModel } from "../../view/inspect-model.js";
import { cardName } from "../../view/names-shown.js";
import type { CardFace } from "../../art/art-source.js";
import type { CardChip } from "./context.js";
import type { Subject } from "./subject.js";

export interface TableFactsInput {
  readonly table: GameState | null;
  readonly deps: EngineDeps;
  readonly subject: Subject;
  readonly model: InspectModel;
  readonly viewerId: PlayerId | null;
  readonly legal: LegalActions | null;
}

/** The facts of the card shown, when it is a card in the game on the table; a printed card's sheet has none. */
export function factsOfSubject(input: TableFactsInput): InspectFacts | null {
  const { table, deps, subject, model, viewerId, legal } = input;
  const { instanceId, card, reference, sideStep } = subject;
  if (!table || !instanceId || card || reference || viewerId === null) return null;
  // Another side read as printed (#1493) is not the card in hand: nothing of its play is this side's.
  if (sideStep !== 0 && table.players.some((player) => player.hand.includes(instanceId))) return null;
  return inspectFactsOf({ state: table, deps, model, instanceId, viewerId, legal });
}

/** The art window of a printed card, near its upper middle. */
const ART_WINDOW = { x: 0.5, y: 0.28, zoom: 1.5 } as const;

/** The face a chip's hover shows: the one the card shows on the table. */
function hoverOf(cardId: string, face: CardFace): CardChip["hover"] {
  if (face.kind === "back") return undefined;
  if (face.kind === "flipSide" || face.kind === "alterEgo") return { cardId, face: face.kind };
  if (face.kind === "villainStage")
    return { cardId, stage: { sideIndex: face.sideIndex, stageIndex: face.stageIndex } };
  return { cardId };
}

/** A card in play as a chip: its name, its art and, under a mouse, the card itself. */
export function cardChipOfTable(
  table: GameState | null,
  id: InstanceId,
  pictureOf: (card: AnyCard, face: CardFace) => PictureSource | null,
): CardChip | null {
  const instance = table?.instances[id];
  if (!table || !instance) return null;
  // A facedown card says nothing of itself.
  if (!instance.faceup) return null;
  const face = faceOf(table, id);
  const card = table.cardPool[instance.cardId];
  const art = card ? pictureOf(card, face) : null;
  const hover = hoverOf(instance.cardId as string, face);
  return {
    text: cardName(table, id),
    picture: art ? { ...art, cover: ART_WINDOW } : null,
    ...(hover ? { hover } : {}),
  };
}

/** The pack's and the hero's names, for the set line under the card; null with no pack known. */
export function setNameOf(
  model: InspectModel,
  packs: readonly { readonly code: string; readonly name: string }[],
  heroName: (cardId: string) => string | null,
): { readonly pack: string; readonly hero: string | null } | null {
  const set = model.set;
  const pack = set && packs.find((info) => info.code === set.packCode)?.name;
  if (!set || !pack) return null;
  return { pack, hero: set.heroCardId ? heroName(set.heroCardId) : null };
}
