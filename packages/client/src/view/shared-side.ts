/**
 * A villain's whole side of the table shared with the one other villain in play: he has a band across its top, with his
 * picture, name and health, and the active villain keeps the rest. Pure geometry; both parts are sides of their own,
 * drawn by `scenes/board/side-panel.ts`.
 */

import type { BoardModel, VillainPanel } from "./board-model.js";
import type { TableSide, TableSides } from "./layout.js";
import { highestOverSides } from "./side-panel-layout.js";

/** The band's share of the side, and its bounds: lower, his face and his numbers would meet. */
const BAND = { share: 0.27, least: 164, most: 230 } as const;
/** What the active villain needs for his own face, name and numbers. */
const MAIN_KEEPS = 380;
const GAP = 4;
/** What the band's words keep from its foot. */
const FOOT = 8;

export interface SharedSide {
  readonly other: TableSide;
  readonly main: TableSide;
}

/** `side` in two along one slant, or null where it is too low for two faces. */
export function sharedSide(side: TableSide): SharedSide | null {
  const { rect, info, lean, card, behindBar, ...rest } = side;
  const height = Math.round(Math.max(BAND.least, Math.min(BAND.most, rect.height * BAND.share)));
  const mainTop = rect.y + height + GAP;
  const mainHeight = rect.y + rect.height - mainTop;
  if (lean.edge !== "left" || mainHeight < MAIN_KEEPS || info.y < mainTop) return null;
  // How far in the slanted edge still is, `down` from the side's top.
  const inAt = (down: number): number => lean.by * (1 - down / rect.height);
  const bandLeft = inAt(height);
  return {
    other: {
      ...rest,
      rect: { x: rect.x + bandLeft, y: rect.y, width: rect.width - bandLeft, height },
      info: { ...info, y: rect.y + FOOT, height: height - FOOT * 2 },
      lean: { edge: "left", by: lean.by - bandLeft },
      // His numbers are chips: starbursts would cover his face.
      chipsUnder: height + 1,
      ...(behindBar === undefined ? {} : { behindBar }),
    },
    main: {
      ...rest,
      rect: { ...rect, y: mainTop, height: mainHeight },
      info,
      lean: { edge: "left", by: inAt(height + GAP) },
      ...(card ? { card } : {}),
    },
  };
}

type Villains = Pick<BoardModel, "villain" | "villains">;

/** The villain who shares the active one's side: the only other one still in play. */
export function sharesSide({ villain, villains }: Villains): VillainPanel | null {
  const others = villains.filter((one) => !one.defeated && one.panel.instanceId !== villain?.instanceId);
  return villain && others.length === 1 ? others[0]! : null;
}

export interface VillainSides<Model> {
  /** The active villain's side. */
  readonly main: TableSide;
  readonly other: { readonly side: TableSide; readonly villain: VillainPanel } | null;
  /** The table without the villain whose place is on the side: what the villain's row is drawn from. */
  readonly rowModel: Model;
}

/** Who stands on the villain's side of a table that has one. */
export function villainSides<Model extends Villains>(sides: TableSides, model: Model): VillainSides<Model> {
  const villain = sharesSide(model);
  const shared = villain && sharedSide(sides.villain);
  if (!villain || !shared) return { main: sides.villain, other: null, rowModel: model };
  return {
    main: shared.main,
    other: { side: shared.other, villain },
    rowModel: { ...model, villains: model.villains.filter((one) => one !== villain) },
  };
}

/** How high a box may stand over both sides as they are drawn (`highestOverSides`), a shared one's other villain clear. */
export const highestOverDrawn = (sides: TableSides | undefined, model: Villains): number =>
  highestOverSides(sides && { ...sides, villain: villainSides(sides, model).main });
