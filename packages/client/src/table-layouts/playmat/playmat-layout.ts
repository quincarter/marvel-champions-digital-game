/**
 * Playmat: the cards lie straight on two mats, the villain's above and the player's below, with nothing boxed in.
 * A phone gets `onPhone`, the layout the list hands in, until this one has a phone table of its own.
 */

import type { FormFactor } from "../../view/layout.js";
import type { TableLayout } from "../table-layout.js";
import { drawMat, HERO_INKS, VILLAIN_INKS } from "./mats.js";
import { matRects, tallZones, wideZones } from "./playmat-zones.js";

const isPhone = (formFactor: FormFactor): boolean => formFactor === "phone" || formFactor === "phoneLandscape";

export const playmatLayout = (onPhone: TableLayout): TableLayout => ({
  place: (input) =>
    isPhone(input.formFactor)
      ? onPhone.place(input)
      : input.formFactor === "tabletPortrait"
        ? tallZones(input)
        : wideZones(input),
  drawGround(scene, layout, area) {
    if (isPhone(layout.formFactor)) return onPhone.drawGround?.(scene, layout, area);
    const mats = matRects(layout);
    if (mats.villain) drawMat(scene, mats.villain, area, VILLAIN_INKS);
    if (mats.hero) drawMat(scene, mats.hero, area, HERO_INKS);
  },
  enter: (scene, layout, parts) => onPhone.enter?.(scene, layout, parts) ?? ((): void => {}),
});
