/** Which scenery a game's table has (#1682). A new one is an entry here. */
import type Phaser from "phaser";
import { inMuseum } from "../../../view/museum-model.js";
import { BoardMuseumMount } from "./museum-mount.js";
import type { TableScenery } from "./table-scenery.js";

/** The slice of the session config that picks a scenery. */
export interface SceneryGame {
  readonly scenarioId: string;
  /** Set in a campaign battle, for a scenery that one-off games of the same scenario do not get. */
  readonly campaign?: object | null;
}

interface Entry {
  readonly applies: (game: SceneryGame) => boolean;
  readonly create: (scene: Phaser.Scene, replay: boolean) => TableScenery;
}

const SCENERIES: readonly Entry[] = [
  // The Collector's museum: the campaign's battles and one-off games alike.
  {
    applies: ({ scenarioId }) => inMuseum(scenarioId),
    create: (scene, replay) => new BoardMuseumMount(scene, replay),
  },
];

export function sceneryFor(scene: Phaser.Scene, game: SceneryGame | null, replay: boolean): TableScenery | null {
  if (!game) return null;
  return SCENERIES.find((entry) => entry.applies(game))?.create(scene, replay) ?? null;
}
