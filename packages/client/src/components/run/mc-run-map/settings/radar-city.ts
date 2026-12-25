import { css, nothing, svg } from "lit";
import { randomOf } from "../../../../view/campaign-map-scenery.js";
import type { MapNode } from "../../../../view/campaign-map-layout.js";
import type { MapPlaceLook } from "../../run-map.types.js";
import type { MapSettingArt } from "./setting.js";

/** Which way a stretch of the city has gone: safe again, lost to the Kingpin, still open, or his. */
type Block = "safe" | "taken" | "open" | "his";

const blockOf = (id: string, look: MapPlaceLook): Block =>
  id === "kingpin" && look !== "won"
    ? "his"
    : look === "won"
      ? "safe"
      : look === "failed" || look === "lost"
        ? "taken"
        : "open";

/** What stands beside a place, drawn about 100 wide around its middle. */
const LANDMARKS: Readonly<Record<string, unknown>> = {
  "art-museum-heist": svg`<path class="stone" d="M-52 40V-8H52V40ZM-58 -8L0 -44L58 -8Z"></path><path class="hollow" d="M-38 40V2h11V40ZM-16 40V2h11V40ZM6 40V2h11V40ZM28 40V2h11V40Z"></path>`,
  "stop-the-presses": svg`<path class="stone" d="M-30 40V-20H30V40Z"></path><path class="hollow" d="M-20 -8H-6V6H-20ZM6 -8H20V6H6ZM-20 14H-6V28H-20ZM6 14H20V28H6Z"></path><path class="sign" d="M-46 -52H46V-24H-46Z"></path><text class="masthead" y="-31">BUGLE</text>
    ${[0, 1, 2].map((at) => svg`<path class=${`sheet t${at}`} d=${`M${34 + at * 5} ${20 - at * 22}l16 -5l4 13l-16 5Z`}></path>`)}`,
  "protection-racket": svg`<path class="stone" d="M-50 40V-26H50V40Z"></path><path class="awning" d="M-56 -8L-48 -26H48L56 -8Z"></path><path class="hollow" d="M-40 0H-8V26H-40ZM4 0H22V40H4ZM30 0H44V26H30Z"></path><path class="neon" d="M-28 -34V-48M-34 -48H-22L-28 -40ZM-10 -46V-34M-10 -46H2M-10 -40H0M10 -46V-34L20 -46V-34"></path>`,
  "the-getaway": svg`<path class="road" d="M-70 34H70"></path><g class="car"><path class="tail" d="M-34 18L-78 10V30Z"></path><path class="paint" d="M-36 30V14L-28 12L-20 -4H12L24 12L38 16V30Z"></path><path class="hollow" d="M-20 11L-14 1H-3V11ZM2 11V1H9L16 11Z"></path><circle class="wheel" cx="-20" cy="30" r="8"></circle><circle class="wheel" cx="22" cy="30" r="8"></circle></g>`,
  "the-raft-breakout": svg`<path class="rock" d="M-62 40L-48 18L-30 12L-22 -2H26L36 14L54 22L64 40Z"></path><path class="stone" d="M-22 -2V-20H-6V-2ZM8 -2V-32H20V-2Z"></path><path class="search" d="M14 -30L58 -74L78 -54Z"></path><path class="bolt" d="M-14 -20L-24 -44L-12 -42L-20 -70"></path>`,
  kingpin: svg`<path class="stone" d="M-34 40V-56H-22V-78H22V-56H34V40Z"></path><path class="lit" d="M-24 -44H24V-38H-24ZM-24 -26H24V-20H-24ZM-24 -8H24V-2H-24ZM-24 10H24V16H-24Z"></path><path class="office" d="M-14 -70H14V-60H-14Z"></path>`,
};

/** How steeply the streets run across the page. */
const SLOPE = 0.13;

interface Row {
  roofs: string;
  fronts: string;
  panes: string;
}

/**
 * Fear No Evil (#1688): Hell's Kitchen at night as Daredevil hears it, rooftops picked out in red by the rings of sound
 * that spread from wherever the team is. A case that is Completed lights its streets again; one that has Failed burns.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const { width, height, nodes, home } = layout;
  const wide = layout.shape === "wide";
  const random = randomOf(29);
  const cell = Math.max(34, Math.sqrt((width * height) / (wide ? 150 : 110)));
  const raft = places.findIndex((place) => place.id === "the-raft-breakout");
  const looks = places.map((place) => blockOf(place.id, place.look));
  const fall = (x: number): number => (width / 2 - x) * SLOPE;
  const nearest = (x: number, y: number): number =>
    nodes.reduce((best, node, at) => {
      const far = (one: MapNode) => Math.hypot(one.x - x, one.y - y);
      return far(node) < far(nodes[best]!) ? at : best;
    }, 0);
  const rows: { readonly key: string; readonly blocks: Map<Block, Row> }[] = [];
  const fires = [];
  const slant = (width * SLOPE) / 2;
  for (let foot = cell - slant, row = 0; foot < height + slant + cell * 2; foot += cell, row++) {
    const blocks = new Map<Block, Row>();
    // Every other street is set back half a block, so the city has no aisles.
    for (let left = -cell * (row % 2 ? 1 : 0.5); left < width; left += cell) {
      const [wideness, tall] = [cell * (0.62 + random() * 0.14), cell * (0.25 + random() * 0.6)];
      const chance = random();
      const x = left + wideness / 2;
      const at = nearest(x, foot + fall(x) - cell * 0.4);
      // The Raft is out in the harbor: nothing else stands near it.
      if (at === raft) continue;
      const look = looks[at] ?? "open";
      const up = look === "his" ? tall * 1.7 : tall;
      const into = blocks.get(look) ?? { roofs: "", fronts: "", panes: "" };
      blocks.set(look, into);
      const y = (px: number, base: number): number => base + fall(px);
      const right = left + wideness;
      const deep = cell * 0.5;
      into.roofs += `M${left} ${y(left, foot - up - deep)}L${right} ${y(right, foot - up - deep)}L${right} ${y(right, foot - up)}L${left} ${y(left, foot - up)}Z`;
      into.fronts += `M${left} ${y(left, foot - up)}L${right} ${y(right, foot - up)}L${right} ${y(right, foot)}L${left} ${y(left, foot)}Z`;
      for (const [share, high] of [
        [0.18, 0.72],
        [0.58, 0.72],
        [0.18, 0.3],
        [0.58, 0.3],
      ] as const) {
        if (random() > (look === "safe" ? 0.8 : look === "taken" ? 0.1 : 0.35)) continue;
        const [px, w] = [left + wideness * share, wideness * 0.22];
        const top = foot - up * high;
        into.panes += `M${px} ${y(px, top)}L${px + w} ${y(px + w, top)}v${up * 0.16}L${px} ${y(px, top + up * 0.16)}Z`;
      }
      if (look === "taken" && chance < 0.3)
        fires.push(
          svg`<g transform=${`translate(${x} ${y(x, foot - up - deep * 0.4)}) scale(${cell / 60})`}><path class=${`fire t${fires.length % 3}`} d="M-13 6Q-20 -10 -7 -20Q-7 -10 -1 -12Q-3 -28 9 -38Q8 -24 15 -15Q20 -4 12 6Z"></path></g>`,
        );
    }
    rows.push({ key: `r${row}`, blocks });
  }
  // Where they are, or where they start from while no case is chosen.
  const ear = home;
  const span = Math.hypot(width, height) * 0.75;
  const rings = [0.16, 0.32, 0.5, 0.7, 0.92].map(
    (share, at) => svg`<circle class=${`ring t${at % 3}`} cx=${ear.x} cy=${ear.y} r=${span * share}></circle>`,
  );
  const water =
    raft < 0
      ? nothing
      : Array.from({ length: 26 }, () => {
          const node = nodes[raft]!;
          const [x, y] = [node.x + (random() - 0.5) * width * 0.4, node.y + (random() - 0.5) * height * 0.9];
          return `M${x} ${y}q6 -5 12 0t12 0`;
        }).join("");
  const landmarks = places.map((place, at) => {
    const node = nodes[at]!;
    const art = LANDMARKS[place.id];
    // A tall map has no room beside its places.
    if (!art || !wide) return nothing;
    // To the right of a place, and the tower over its own.
    const above = place.id === "kingpin";
    const [x, y] = above ? [node.x, node.y - node.r * 1.3] : [node.x + node.r * 1.62, node.y - node.r * 0.35];
    const s = (node.r / 100) * (above ? 1.4 : 0.9);
    return svg`<g transform=${`translate(${Math.min(x, width - 52 * s)} ${y}) scale(${s})`}><g class=${`landmark ${looks[at]!}`}>${art}</g></g>`;
  });
  return svg`<path class="waves" d=${water}></path>
    ${rows.map(({ blocks }) => [...blocks].map(([look, { roofs, fronts, panes }]) => svg`<g class=${`block ${look}`}><path class="front" d=${fronts}></path><path class="roof" d=${roofs}></path><path class="pane" d=${panes}></path></g>`))}
    ${fires}<g class="rings">${rings}</g>${landmarks}`;
};

const styles = css`
  :host([setting="radar-city"]) {
    --space: #0c0509;
    --route: #fff1d6;
    --flame: #ff3b3b;
  }
  :host([setting="radar-city"]) .stage {
    background: radial-gradient(ellipse at 50% 40%, #2a0a16 0%, #14060e 60%, #080307 100%);
  }
  .radar-city .waves {
    fill: none;
    stroke: #2f6fae;
    stroke-width: 2.5;
    animation: radar-swell 3.4s ease-in-out infinite alternate;
  }
  .radar-city .block path {
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .radar-city .front {
    fill: #1d0912;
    stroke: #8e1c30;
  }
  .radar-city .roof {
    fill: #3d0f1e;
    stroke: #e0344a;
  }
  .radar-city .pane {
    fill: #ff6a5c;
    stroke: none;
    opacity: 0.75;
  }
  .radar-city .block.safe .front {
    fill: #4a2a16;
    stroke: #d98a35;
  }
  .radar-city .block.safe .roof {
    fill: #87501f;
    stroke: #ffc35c;
  }
  .radar-city .block.safe .pane {
    fill: #fff0b0;
    opacity: 1;
  }
  .radar-city .block.taken .front {
    fill: #0d0a10;
    stroke: #3c3340;
  }
  .radar-city .block.taken .roof {
    fill: #1b1620;
    stroke: #5b4c5f;
  }
  .radar-city .block.his .front {
    fill: #1c0f33;
    stroke: #6c3fb0;
  }
  .radar-city .block.his .roof {
    fill: #2f1a57;
    stroke: #a56bf0;
  }
  .radar-city .block.his .pane {
    fill: #d9b3ff;
  }
  .radar-city .fire {
    fill: #ff7a2e;
    stroke: #ffd23c;
    stroke-width: 3;
    animation: radar-burn 0.8s ease-in-out var(--from, 0s) infinite alternate;
    transform-origin: 0 6px;
  }
  .radar-city .ring {
    fill: none;
    stroke: #ff5566;
    stroke-width: 3;
    opacity: 0.4;
    transform-box: fill-box;
    transform-origin: center;
    animation: radar-ring 3.6s ease-out var(--from, 0s) infinite;
  }
  .radar-city .landmark path,
  .radar-city .landmark circle {
    stroke: #0c0509;
    stroke-width: 3;
    stroke-linejoin: round;
  }
  .radar-city .stone {
    fill: #d9ccc0;
  }
  .radar-city .landmark.taken {
    opacity: 0.55;
  }
  .radar-city .landmark.his .stone {
    fill: #3a2466;
  }
  .radar-city .hollow {
    fill: #3a1420;
  }
  .radar-city .sign {
    fill: #1f3f8f;
  }
  .radar-city .masthead {
    fill: #ffe08a;
    font: 400 27px var(--mc-font-display);
    text-anchor: middle;
  }
  .radar-city .landmark .neon,
  .radar-city .landmark .bolt,
  .radar-city .landmark .road {
    fill: none;
    stroke-width: 3;
  }
  .radar-city .landmark .neon {
    stroke: #4fffb8;
    animation: map-flicker 5s steps(1) infinite;
  }
  .radar-city .sheet {
    fill: #fff;
    animation: radar-flutter 2.2s ease-in-out var(--from, 0s) infinite alternate;
  }
  .radar-city .awning {
    fill: #c9283b;
  }
  .radar-city .landmark .road {
    stroke: #ffe08a;
    stroke-dasharray: 14 10;
  }
  .radar-city .car {
    animation: radar-drive 3s ease-in-out infinite alternate;
  }
  .radar-city .paint {
    fill: #e8263a;
  }
  .radar-city .landmark .tail {
    fill: #ff5566;
    opacity: 0.55;
    stroke: none;
  }
  .radar-city .wheel {
    fill: #2a2230;
  }
  .radar-city .rock {
    fill: #33475c;
  }
  .radar-city .landmark .search {
    fill: #fff3b0;
    opacity: 0.6;
    stroke: none;
    transform-origin: 14px -30px;
    animation: radar-sweep 4s ease-in-out infinite alternate;
  }
  .radar-city .landmark .bolt {
    stroke: #7fdcff;
    stroke-width: 4;
    animation: map-flicker 3s steps(1) infinite;
  }
  .radar-city .lit {
    fill: #a56bf0;
  }
  .radar-city .office {
    fill: #ffe08a;
  }
  @keyframes radar-ring {
    from {
      transform: scale(0.72);
      opacity: 0;
    }
    35% {
      opacity: 0.75;
    }
    to {
      transform: scale(1.12);
      opacity: 0;
    }
  }
  @keyframes radar-burn {
    to {
      transform: scale(0.88, 1.16);
    }
  }
  @keyframes radar-swell {
    to {
      transform: translate(8px, 3px);
    }
  }
  @keyframes radar-flutter {
    to {
      transform: translate(8px, -7px) rotate(4deg);
    }
  }
  @keyframes radar-drive {
    from {
      transform: translateX(-16px);
    }
    to {
      transform: translateX(16px);
    }
  }
  @keyframes radar-sweep {
    to {
      transform: rotate(-42deg);
    }
  }
`;

export const radarCity: MapSettingArt = { draw, styles };
