/**
 * Playmat: the cards lie straight on two mats, the villain's above and the player's below (beside each other on a phone
 * held sideways or on a short table), with nothing boxed in.
 *
 * Only placing the zones is imported here. The mats' drawing comes in behind it (`ground.ts`), and until it has, a
 * table shows the bare mats a print on its way leaves.
 */

import type Phaser from "phaser";
import { isShortTable, type BoardLayout, type FormFactor, type Rect } from "../../view/layout.js";
import type { TableCast, TableLayout } from "../table-layout.js";
import { BLANK, RETRY_MS, drawMatBase } from "./mat-bare.js";
import { mirrorVillainMat, schemeSideOf } from "./mat-side.js";
import { phoneZones } from "./phone-zones.js";
import { matRects, tallZones, wideZones } from "./playmat-zones.js";
import { peekMat } from "./mat-peek.js";

const isPhone = (formFactor: FormFactor): boolean => formFactor === "phone" || formFactor === "phoneLandscape";

type Ground = Pick<typeof import("./ground.js"), "drawMats" | "freeMats"> &
  Partial<Pick<typeof import("./ground.js"), "rollMats" | "enterTable">>;

export const playmatLayout = (loadGround: () => Promise<Ground> = () => import("./ground.js")): TableLayout => {
  let ground: Ground | null = null;
  let loading = false;
  let failures = 0;
  let retryAt = 0;
  /** The mats drawn bare and still on screen, each with how to draw it for real. */
  const bare = new Set<(ground: Ground) => void>();
  /**
   * What the last draw of the table put down for the mats, the whole screen's first and then each band's of a table
   * that scrolls: what a way in wipes.
   */
  let mats: Phaser.GameObjects.GameObject[][] = [];

  /** Draws the bare mats now, and puts the real ones in their place in the display list once their code is here. */
  function drawBare(scene: Phaser.Scene, layout: BoardLayout, area: Rect, cast?: TableCast): void {
    const mats = matRects(layout);
    const stands: Phaser.GameObjects.Graphics[] = [];
    for (const rect of [mats.villain, mats.hero, mats.lent]) {
      const base = rect && drawMatBase(scene, rect, area);
      if (!base) continue;
      base.fill(BLANK);
      stands.push(base.under);
    }
    const first = stands[0];
    if (!first) return;
    const arrive = ({ drawMats }: Ground): void => {
      const before = scene.children.length;
      drawMats(scene, layout, area, cast);
      for (const made of scene.children.list.slice(before)) scene.children.moveBelow(made, first);
      for (const stand of stands) stand.destroy();
    };
    bare.add(arrive);
    // Redrawn or shut down before the code came: nothing to draw into.
    first.once("destroy", () => bare.delete(arrive));
    if (loading || Date.now() < retryAt) return;
    loading = true;
    loadGround().then(
      (loaded) => {
        ground = loaded;
        for (const draw of [...bare]) draw(loaded);
      },
      // The mats stay bare, and a draw a while later asks again.
      () => {
        loading = false;
        retryAt = Date.now() + RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!;
      },
    );
  }

  return {
    place(input) {
      const small = isPhone(input.formFactor) || isShortTable(input.viewport);
      const upright = input.formFactor === "tabletPortrait";
      const zones = (small ? phoneZones : upright ? tallZones : wideZones)(input);
      // A small table has the choice from its card groups (`withSmallGroups`).
      const placed = small
        ? zones
        : { ...zones, minions: { choice: input.options.minionLayout ?? "auto", compact: upright } };
      return schemeSideOf(input.stored) === "right" ? mirrorVillainMat(placed) : placed;
    },
    // The villain phase stands beside the table, as a side panel; on a phone, a tablet held upright or a short table,
    // along its foot.
    villainPhase: (formFactor, short) =>
      isPhone(formFactor) || formFactor === "tabletPortrait" || short ? "foot" : "beside",
    drawGround(scene, layout, area, cast) {
      // The bands a scrolling table draws again above and below its window come after the whole screen.
      const whole = area.y === 0 && area.height >= layout.tableWindow.y + layout.tableWindow.height;
      const from = scene.children?.length ?? 0;
      if (ground) ground.drawMats(scene, layout, area, cast);
      else drawBare(scene, layout, area, cast);
      const made = scene.children?.list.slice(from) ?? [];
      if (whole) mats = [made];
      else mats.push(made);
    },
    leave() {
      bare.clear();
      mats = [];
      ground?.freeMats();
    },
    enter(scene, layout, parts) {
      const nothing = Object.assign((): void => {}, { durationMs: 0 });
      return ground?.enterTable?.(scene, layout, parts, mats) ?? nothing;
    },
    async prepare() {
      // Not to be had (offline, never fetched): the bare mats stand, and the next draw asks again.
      ground ??= await loadGround().catch(() => null);
    },
    opensPeek: peekMat,
    setTable: (scene, layout, drawn) => ground?.rollMats?.(scene, layout, drawn) ?? { durationMs: 0, pose: () => {} },
  };
};
