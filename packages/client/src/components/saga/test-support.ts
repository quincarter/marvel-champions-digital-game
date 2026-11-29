/** The Saga element tests' helpers: the campaign ones, and a volume to draw. */
import type { SagaVolumeModel } from "./saga.types.js";

export * from "../campaign/test-support.js";

export const volume: SagaVolumeModel = {
  number: 3,
  stop: "vol-3",
  tag: "VOL. 3",
  rowTag: ["VOL.", "3"],
  code: "MC12",
  name: "Galaxy's Most Wanted",
  chip: "✓ COMPLETE",
  chipTone: "heal",
  adjusted: null,
  sealed: false,
  selected: false,
  picture: null,
  glyph: "3",
  label: "Vol. 3, Galaxy's Most Wanted, complete",
};
