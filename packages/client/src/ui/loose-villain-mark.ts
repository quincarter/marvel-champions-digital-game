/** A gold ring on a card of the table that is an answer of the step panel (#659), with what the answer does. */
import type { InstanceId } from "@mc/engine";
import type Phaser from "phaser";
import { signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { tagPlace, type TagRoom } from "../view/picture-tile.js";
import { textStyle } from "./theme.js";

export interface VillainCardMark {
  readonly instanceId: InstanceId;
  /** One or two lines; or several wordings, the fullest first, for a card with less room. */
  readonly label: string | readonly string[];
  readonly selected: boolean;
  readonly onPress: () => void;
}

/** Where a mark goes on a character that is a whole side of the table: along its slant, clear of its name and health. */
export interface SideMarkPlace {
  readonly shape: readonly { readonly x: number; readonly y: number }[];
  /** The label's middle and its foot: just over what is written on the side. */
  readonly labelX: number;
  readonly labelFoot: number;
}

const NAME_HEIGHT = 15;
/** Round the words on a card with little room. */
const TIGHT = { x: 3, y: 2 } as const;
/** Under this much of a hand card in view, no words go on it. */
const LOW_HAND_CARD = 100;

/** Returns what it drew, so a scrolled row can take it off again. */
export function drawTableMark(
  scene: Phaser.Scene,
  rect: Rect,
  label: VillainCardMark["label"],
  selected: boolean,
  /** Where the table in view ends: a card may run past it, its words never do. */
  foot: number,
  side: SideMarkPlace | null = null,
  /** The free part of a small picture tile, so the label covers none of its numbers. */
  room: TagRoom | null = null,
  /** The card lies in the hand. */
  inHand = false,
): Phaser.GameObjects.GameObject[] {
  const ring = scene.add.graphics();
  ring.lineStyle(selected ? 5 : 3, signal.caution.hex, 1);
  if (side) ring.strokePoints(side.shape as unknown as Phaser.Math.Vector2[], true, true);
  else ring.strokeRect(rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6);
  // A low card in the hand over a docked phase keeps its ring alone: words would cover what it says of itself ("Play
  // now"), and the dock says what the press does. An armed card still says what the next tap does.
  if (inHand && !selected && Math.min(rect.height, foot - rect.y) < LOW_HAND_CARD) return [ring];
  const wordings = typeof label === "string" ? [label, label.split("\n")[0]!] : label;
  /** The first line of the fullest: what a mark says where only one line has room. */
  const oneLine = wordings[0]!.split("\n")[0]!;
  const plate = scene.add.graphics();
  const words = scene.add
    .text(
      side?.labelX ?? rect.x + rect.width / 2,
      side?.labelFoot ?? rect.y + rect.height - 4,
      wordings[0]!,
      textStyle(typeRole.label, surface.ink.hex),
    )
    .setOrigin(0.5, 1)
    .setAlign("center")
    // Wrapped to the card: shrunk or run over its neighbors, it could not be read.
    .setWordWrapWidth(room ? rect.width - 8 - TIGHT.x * 2 : rect.width + 8);
  let ground: Rect | null = null;
  if (room) {
    const sizes = wordings.map((said) => {
      words.setText(said);
      return { width: words.width + TIGHT.x * 2, height: words.height + TIGHT.y * 2 };
    });
    const at = tagPlace(room, sizes);
    words.setText(at ? wordings[at.index]! : side ? oneLine : wordings.at(-1)!);
    if (at) {
      ground = { ...at.spot, x: rect.x + at.spot.x, y: rect.y + at.spot.y };
      words.setPosition(ground.x + ground.width / 2, ground.y + (ground.height + words.height) / 2);
    }
    // A whole side keeps it over everything written there, inside the side's own edges.
    else if (side) words.setX(Math.min(side.labelX, rect.x + rect.width - words.width / 2 - 12)).setY(side.labelFoot);
    // A tile with no room left gives up its name, never its health; and nothing is written past the card's own foot.
    else {
      const overName = room.area.y + room.area.height + Math.min(words.height, NAME_HEIGHT);
      words.setY(rect.y + Math.min(overName, rect.height - TIGHT.y * 2));
    }
  }
  if (!room && !side) {
    // Too little of the card in view for both lines: the first is the one that decides, and the card stays readable.
    const inView = Math.min(rect.height, foot - rect.y);
    if (words.height > inView * 0.4) words.setText(oneLine);
  }
  if (words.y > foot - 4) {
    words.setY(foot - 4);
    ground = null;
  }
  ground ??= {
    x: words.x - words.displayWidth / 2 - (room ? TIGHT.x : 6),
    y: words.y - words.displayHeight - (room ? TIGHT.y : 3),
    width: words.displayWidth + (room ? TIGHT.x * 2 : 12),
    height: words.displayHeight + (room ? TIGHT.y * 2 : 6),
  };
  plate.fillStyle(signal.caution.hex, 1).fillRect(ground.x, ground.y, ground.width, ground.height);
  return [ring, plate, words];
}
