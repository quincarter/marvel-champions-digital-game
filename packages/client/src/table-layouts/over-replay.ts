import { replayStrip } from "../view/replay-transport-model.js";
import type { PlacedZones, PlaceInput } from "./table-layout.js";

/** A watched replay's controls run along the foot, and `place` lays the table out in the room above them. */
export const overReplay =
  (place: (input: PlaceInput) => PlacedZones, oneRow?: (input: PlaceInput) => boolean) =>
  (input: PlaceInput): PlacedZones => {
    if (!input.options.replay || input.options.replayBar) return place(input);
    const strip = replayStrip(input.area, oneRow?.(input));
    const placed = place({ ...input, area: strip.above });
    return { ...placed, zones: { ...placed.zones, actionBar: strip.bar } };
  };
