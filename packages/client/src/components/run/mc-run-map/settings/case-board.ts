import { css, nothing, svg, type SVGTemplateResult } from "lit";
import { framesOf, randomOf, type MapFrame } from "../../../../view/campaign-map-scenery.js";
import { boxPath as box, type MapSettingArt } from "./setting.js";

/** Every card is drawn at 280 by 210 around its middle, then scaled to the room it has. */
const SHEET = box(-140, -105, 140, 105);

/** The unused stretch of tunnel, found on a map of the subway. */
const metro = svg`<path class="sheet" d=${SHEET}></path>
  <path class="track red" d="M-140 48H-52L8 -12H140"></path>
  <path class="track blue" d="M-84 -105V-34L18 64V105"></path>
  <path class="track gold" d="M-140 -62H-20L62 20V105"></path>
  <path class="track unused" d="M62 20L112 70"></path>
  ${[
    [-100, 48],
    [-84, -62],
    [-28, 24],
    [18, 80],
    [40, -12],
    [106, -12],
  ].map(([x, y]) => svg`<circle class="station" cx=${x} cy=${y} r="8"></circle>`)}
  <circle class="ring" cx="108" cy="66" r="25"></circle>`;

/** The embassy after dark, from across the street. */
const embassy = svg`<path class="sheet" d=${SHEET}></path><path class="photo night" d=${box(-128, -93, 128, 84)}></path>
  <path class="stone" d="M-92 84V-18H92V84ZM-104 -18L0 -62L104 -18Z"></path>
  <path class="columns" d=${[-78, -46, -14, 18, 50].map((x) => box(x, -6, x + 14, 68)).join("")}></path>
  <path class="door" d=${box(-11, 24, 15, 84)}></path>
  <path class="lit" d=${[-61, -29, 35, 67].map((x) => box(x, 8, x + 10, 30)).join("")}></path>
  <path class="pole" d="M0 -62V-90"></path><path class="flag" d="M1 -90H42L34 -80L42 -70H1Z"></path>`;

/** A.I.M.'s laboratory under the sea, on a stolen plan. */
const blueprint = svg`<path class="sheet blueprint" d=${SHEET}></path>
  <path class="grid" d=${[-105, -70, -35, 0, 35, 70, 105].map((x) => `M${x} -105V105`).join("") + [-70, -35, 0, 35, 70].map((y) => `M-140 ${y}H140`).join("")}></path>
  <path class="plan" d="M-140 -62Q-105 -76 -70 -62T0 -62T70 -62T140 -62M-72 62A72 72 0 0 1 72 62ZM-46 62A46 46 0 0 1 46 62M0 -10V62M-140 82H140M72 40H112V82M-72 40H-112V82M-20 62V34H20V62"></path>
  ${[-96, 88, 116].map((x, at) => svg`<circle class=${`bubble t${at}`} cx=${x} cy=${18 - at * 14} r=${5 + at}></circle>`)}`;

/** The airport, and who is waiting on the runway. */
const airport = svg`<path class="sheet" d=${SHEET}></path><path class="photo day" d=${box(-128, -93, 128, 84)}></path>
  <path class="cloud" d="M-110 -52q14 -20 34 -8q18 -16 34 4q16 2 14 14H-112ZM30 -70q12 -14 28 -5q16 -8 24 6H26Z"></path>
  <path class="runway" d=${box(-128, 34, 128, 84)}></path><path class="dashes" d="M-120 60H120"></path>
  <path class="tower" d="M84 34V-20H72L66 -46H118L112 -20H100V34Z"></path>
  <path class="jet" d="M-112 14Q-98 -4 -70 -4H0L22 -34H36L30 -2Q44 4 30 16H-10L-40 40H-56L-42 16H-96Q-112 18 -112 14Z"></path>
  ${[-34, 2, 38].map((x, at) => svg`<path class="caller" d=${`M${x} ${78 - at * 3}v-26q0 -8 -4 -9a7 7 0 1 1 16 0q-4 1 -4 9l12 26Z`}></path>`)}`;

/** The Executive Board, faces in the dark, and one of them lying. */
const board = svg`<path class="sheet" d=${SHEET}></path>
  ${[-86, 0, 86].map(
    (x, at) => svg`<path class=${`pane t${at}`} d=${box(x - 40, -93, x + 40, 84)}></path>
      <path class="member" d=${`M${x - 38} 84V52Q${x - 34} 26 ${x - 10} 22V10A24 30 0 1 1 ${x + 10} 10V22Q${x + 34} 26 ${x + 38} 52V84Z`}></path>
      <text class="who" x=${x} y="62">?</text>`,
  )}`;

/** What the team has not got to yet: a closed folder. */
const folder = svg`<path class="folder back" d="M-128 -92H-40L-26 -74H128V92H-128Z"></path>
  <path class="folder" d="M-134 -62H134V98H-134Z"></path><path class="band" d="M-14 -62H14V98H-14Z"></path>
  <circle class="band seal" cx="0" cy="18" r="24"></circle>`;

const CARDS: readonly { readonly name: string; readonly tilt: number; readonly art: SVGTemplateResult }[] = [
  { name: "metro", tilt: -4, art: metro },
  { name: "embassy", tilt: 3, art: embassy },
  { name: "blueprint-card", tilt: -2, art: blueprint },
  { name: "airport", tilt: 4, art: airport },
  { name: "board", tilt: -3, art: board },
];

/** Where a place's card is pinned: under a high porthole or over a low one on a wide map, beside it on a tall one. */
function slotOf({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean, width: number) {
  if (!wide) return { x, y: (from + floor) / 2, scale: (floor - from) / 250 };
  const high = y < floor / 2;
  const [top, base] = high ? [y + r + Math.min(54, floor * 0.09), floor - 8] : [8, y - r - 8];
  const scale = Math.max(0.1, Math.min((base - top) / 236, (right - left) / 310));
  // The first and the last stand near the edge, and stay on the board.
  const half = 152 * scale;
  return { x: Math.min(width - half, Math.max(half, x)), y: (top + base) / 2, scale };
}

/**
 * Agents of S.H.I.E.L.D. (#1688): the case, pinned to a corkboard under a swinging lamp, with red string from lead to lead. A
 * place the team has not reached is a closed folder.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const { width, height, nodes } = layout;
  const wide = layout.shape === "wide";
  const random = randomOf(11);
  const many = Math.round((width * height) / 2600);
  const specks = Array.from(
    { length: many },
    () => `M${Math.round(random() * width)} ${Math.round(random() * height)}l${2 + Math.round(random() * 4)} 2`,
  ).join("");
  const slots = framesOf(layout)
    .slice(0, CARDS.length)
    .map((frame) => slotOf(frame, wide, width));
  const pinned = slots.map((slot, index) => {
    const card = CARDS[index]!;
    const node = nodes[index]!;
    const sealed = places[index]?.look === "sealed";
    const pin = { x: slot.x, y: slot.y - 92 * slot.scale };
    return svg`<g transform=${`translate(${slot.x} ${slot.y}) rotate(${card.tilt}) scale(${slot.scale})`}>
          <path class="shade" d=${box(-132, -96, 150, 116)}></path>
          <g class=${sealed ? "closed" : card.name}>${sealed ? folder : card.art}</g>
        </g>
        ${wide ? svg`<path class="string" d=${`M${pin.x} ${pin.y}L${node.x} ${node.y}`}></path>` : nothing}
        <circle class="pin" cx=${pin.x} cy=${pin.y} r=${Math.max(4, 8 * slot.scale)}></circle>`;
  });
  // A note in the gap between a picture and the next card, where there is one.
  const notes = wide
    ? nodes.slice(0, CARDS.length).map((node, index) => {
        const next = slots[index + 1];
        const from = node.x + node.r;
        const gap = (next ? next.x - 148 * next.scale : width) - from;
        const size = Math.min(node.r * 0.42, gap * 0.7);
        if (size < 12) return nothing;
        const [x, y] = [from + (gap - size) / 2, node.y - node.r * 0.7];
        return svg`<g transform=${`translate(${x} ${y}) rotate(${index % 2 === 0 ? 7 : -8})`}>
          <g class=${`note t${index % 3}`}><path class="paper" d=${box(0, 0, size, size)}></path>
          <path class="scrawl" d=${[0.3, 0.5, 0.7].map((at) => `M${size * 0.16} ${size * at}H${size * (at === 0.7 ? 0.55 : 0.84)}`).join("")}></path></g></g>`;
      })
    : nothing;
  const lamp = svg`<g transform=${`translate(${width * 0.5} 0)`}><g class="lamp">
      <path class="beam" d=${`M-26 26L${-width * (wide ? 0.34 : 0.7)} ${height * 1.1}H${width * (wide ? 0.34 : 0.7)}L26 26Z`}></path>
      ${wide ? svg`<path class="cord" d="M0 -20V8"></path><path class="shade-of-lamp" d="M-14 6H14L34 28H-34Z"></path>` : nothing}
    </g></g>`;
  return svg`<path class="specks" d=${specks}></path>${pinned}${notes}${lamp}`;
};

const styles = css`
  :host([setting="case-board"]) {
    --space: #1b110b;
    --route: #ff4a3d;
    --flame: #6fd6ff;
  }
  :host([setting="case-board"]) .stage {
    background: radial-gradient(ellipse at 50% 35%, #b97a45 0%, #8f5a31 45%, #4a2c1a 100%);
  }
  .case-board .specks {
    fill: none;
    stroke: #5d3820;
    stroke-width: 2;
    opacity: 0.6;
  }
  .case-board .shade {
    fill: #1b0f08;
    opacity: 0.45;
  }
  .case-board .sheet {
    fill: #f6f0de;
    stroke: #1b110b;
    stroke-width: 3;
  }
  .case-board .track {
    fill: none;
    stroke-width: 11;
    stroke-linejoin: round;
  }
  .case-board .track.red {
    stroke: #d63a30;
  }
  .case-board .track.blue {
    stroke: #2c74c9;
  }
  .case-board .track.gold {
    stroke: #eba92b;
  }
  .case-board .track.unused {
    stroke: #8d8a80;
    stroke-dasharray: 9 7;
  }
  .case-board .station {
    fill: #fff;
    stroke: #1b110b;
    stroke-width: 4;
  }
  .case-board .ring {
    fill: none;
    stroke: #e0261c;
    stroke-width: 7;
    transform-box: fill-box;
    transform-origin: center;
    animation: case-ring 1.8s ease-in-out infinite;
  }
  .case-board .photo.night {
    fill: #24305e;
  }
  .case-board .photo.day {
    fill: #7cc6ee;
  }
  .case-board .stone {
    fill: #a9a7bd;
    stroke: #14152b;
    stroke-width: 3;
  }
  .case-board .columns {
    fill: #d9d6e6;
    stroke: #14152b;
    stroke-width: 2;
  }
  .case-board .door {
    fill: #3a2a3f;
  }
  .case-board .lit {
    fill: #ffd84d;
    animation: map-flicker 6s steps(1) infinite;
  }
  .case-board .pole {
    stroke: #f6f0de;
    stroke-width: 4;
  }
  .case-board .flag {
    fill: #ffd21f;
    stroke: #14152b;
    stroke-width: 2;
    transform-box: fill-box;
    transform-origin: 0 50%;
    animation: case-flag 1.4s ease-in-out infinite alternate;
  }
  .case-board .sheet.blueprint {
    fill: #1d5fb3;
  }
  .case-board .grid {
    fill: none;
    stroke: #4f8fdb;
    stroke-width: 1.5;
  }
  .case-board .plan,
  .case-board .bubble {
    fill: none;
    stroke: #eaf5ff;
    stroke-width: 4;
  }
  .case-board .bubble {
    animation: case-rise 3.6s ease-in var(--from, 0s) infinite;
  }
  .case-board .cloud {
    fill: #fff;
  }
  .case-board .runway {
    fill: #6f7480;
  }
  .case-board .dashes {
    stroke: #fff;
    stroke-width: 4;
    stroke-dasharray: 22 16;
  }
  .case-board .tower {
    fill: #cfd6e4;
    stroke: #1a2238;
    stroke-width: 3;
  }
  .case-board .jet {
    fill: #45506b;
    stroke: #12182b;
    stroke-width: 3;
  }
  .case-board .caller {
    fill: #16102b;
  }
  .case-board .pane {
    fill: #58c24f;
    stroke: #0d2411;
    stroke-width: 3;
    animation: case-glow 4s ease-in-out var(--from, 0s) infinite;
  }
  .case-board .member {
    fill: #0c2210;
  }
  .case-board .who {
    fill: #ff4a3d;
    font: 400 56px var(--mc-font-display);
    text-anchor: middle;
  }
  .case-board .folder {
    fill: #d9ac62;
    stroke: #3f2713;
    stroke-width: 3;
  }
  .case-board .folder.back {
    fill: #b98a45;
  }
  .case-board .band {
    fill: #a3291f;
  }
  .case-board .band.seal {
    stroke: #5e120c;
    stroke-width: 4;
  }
  .case-board .string {
    fill: none;
    stroke: #d9281e;
    stroke-width: 2.5;
  }
  .case-board .pin {
    fill: #ff5a4a;
    stroke: #4a0d08;
    stroke-width: 2;
  }
  .case-board .note {
    transform-box: fill-box;
    transform-origin: 50% 0;
    animation: case-flutter 3.4s ease-in-out var(--from, 0s) infinite alternate;
  }
  .case-board .paper {
    fill: #ffe567;
    stroke: #4d3a10;
    stroke-width: 1.5;
  }
  .case-board .scrawl {
    stroke: #3b4a86;
    stroke-width: 2.5;
  }
  .case-board .lamp {
    transform-origin: 0 0;
    animation: case-swing 5s ease-in-out infinite alternate;
  }
  .case-board .beam {
    fill: #fff0b8;
    opacity: 0.15;
  }
  .case-board .cord {
    stroke: #17100c;
    stroke-width: 4;
  }
  .case-board .shade-of-lamp {
    fill: #2f6b57;
    stroke: #0d1f19;
    stroke-width: 3;
  }
  @keyframes case-ring {
    50% {
      transform: scale(1.18);
    }
  }
  @keyframes case-flag {
    to {
      transform: skewY(9deg) scaleX(0.9);
    }
  }
  @keyframes case-rise {
    from {
      transform: translateY(26px);
      opacity: 0;
    }
    40% {
      opacity: 1;
    }
    to {
      transform: translateY(-58px);
      opacity: 0;
    }
  }
  @keyframes case-glow {
    50% {
      opacity: 0.72;
    }
  }
  @keyframes case-flutter {
    to {
      transform: skewX(-5deg) scaleY(0.94);
    }
  }
  @keyframes case-swing {
    from {
      transform: rotate(-7deg);
    }
    to {
      transform: rotate(7deg);
    }
  }
`;

export const caseBoard: MapSettingArt = { draw, styles };
