/** Which scenery a game's table has (#1682). A new one is an entry here. */
import type Phaser from "phaser";
import { inMuseum } from "../../../view/museum-model.js";
import { hasGauntletSet } from "../../../view/scenery/gauntlet.js";
import { onMojoTv } from "../../../view/scenery/title-card.js";
import { BoardBlackFlowerMount } from "./black-flower-mount.js";
import { BoardCellDoorMount } from "./cell-door-mount.js";
import { BoardGauntletMount } from "./gauntlet-mount.js";
import { BoardMuseumMount } from "./museum-mount.js";
import { Sceneries } from "./sceneries.js";
import type { TableScenery } from "./table-scenery.js";
import { BoardTitleCardMount } from "./title-card-mount.js";

/** The slice of the session config that picks a scenery. */
export interface SceneryGame {
  readonly scenarioId: string;
  /** Set in a campaign battle, for a scenery that one-off games of the same scenario do not get. */
  readonly campaign?: { readonly campaignId?: string } | null;
  readonly modularSetIds?: readonly string[];
  /** Sets added under "Allow extra modular sets" (#761), beside the scenario's own. */
  readonly houseModularSetIds?: readonly string[];
}

interface Entry {
  /** What the debug hook calls it. */
  readonly name: string;
  readonly applies: (game: SceneryGame) => boolean;
  readonly create: (scene: Phaser.Scene, replay: boolean) => TableScenery;
}

/**
 * In drawing order. The lasting marks come first, so that what passes (a door, a title card, a returning exhibit) finds
 * them already standing.
 */
const SCENERIES: readonly Entry[] = [
  // The Gauntlet's six sockets: wherever its set is in the game.
  {
    name: "gauntlet",
    applies: ({ scenarioId, modularSetIds, houseModularSetIds }) =>
      hasGauntletSet(scenarioId, [...(modularSetIds ?? []), ...(houseModularSetIds ?? [])]),
    create: (scene, replay) => new BoardGauntletMount(scene, replay),
  },
  // Shadowland's black flower: its campaign only.
  {
    name: "blackFlower",
    applies: ({ campaign }) => campaign?.campaignId === "shadowland",
    create: (scene, replay) => new BoardBlackFlowerMount(scene, replay),
  },
  // The Rise of Red Skull's cell door: its campaign only.
  {
    name: "cellDoor",
    applies: ({ campaign }) => campaign?.campaignId === "trors",
    create: (scene) => new BoardCellDoorMount(scene),
  },
  // Mojo Mania's title card: its three scenarios, in the campaign or alone.
  {
    name: "titleCard",
    applies: ({ scenarioId }) => onMojoTv(scenarioId),
    create: (scene, replay) => new BoardTitleCardMount(scene, replay),
  },
  // The Collector's museum: the campaign's battles and one-off games alike.
  {
    name: "museum",
    applies: ({ scenarioId }) => inMuseum(scenarioId),
    create: (scene, replay) => new BoardMuseumMount(scene, replay),
  },
];

/** Every scenery this game's table has, or null for none: a modular set brings its own to any scenario. */
export function sceneriesFor(scene: Phaser.Scene, game: SceneryGame | null, replay: boolean): Sceneries | null {
  if (!game) return null;
  const found = SCENERIES.filter((entry) => entry.applies(game)).map((entry) => ({
    name: entry.name,
    scenery: entry.create(scene, replay),
  }));
  return found.length > 0 ? new Sceneries(found) : null;
}
