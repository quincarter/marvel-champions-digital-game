import { css, svg } from "lit";
import { framesOf, randomOf, type MapFrame } from "../../../../view/campaign-map-scenery.js";
import { boxPath as box, starsIn, type MapSettingArt } from "./setting.js";

/** One roof of the tower, its eaves turned up, `half` wide and standing on `y`. */
const roof = (y: number, half: number): string =>
  `M${-half} ${y - 8}Q${-half * 0.72} ${y - 6} ${-half * 0.5} ${y - 34}H${half * 0.5}Q${half * 0.72} ${y - 6} ${half} ${y - 8}L${half * 0.94} ${y + 4}H${-half * 0.94}Z`;

/** A ninja standing on a roof, blade out. */
const ninja = (x: number, y: number, way: number, turn: number) =>
  svg`<g transform=${`translate(${x} ${y}) scale(${way} 1)`}><g class=${`ninja t${turn}`}>
    <path class="blade" d="M9 -17L30 -31"></path><path class="tails" d="M-4 -29l-14 -5l12 11Z"></path>
    <path class="body" d="M-7 0l2 -22q-1 -5 1 -8a6 6 0 1 1 9 0q3 3 2 8l5 5l-3 4l-5 -5l3 18h-5l-2 -12l-3 12Z"></path></g></g>`;

/** The tenshu over Hell's Kitchen: tier on tier, lit from inside, with the Hand on every roof. */
const TOWER = svg`<path class="wall-of" d=${box(-112, -74, 112, 0) + box(-84, -146, 84, -92) + box(-58, -208, 58, -164) + box(-34, -260, 34, -226)}></path>
  <path class="panes" d=${[-92, -56, -20, 16, 52].map((x) => box(x, -52, x + 22, -16)).join("") + [-64, -32, 0, 32].map((x) => box(x + 6, -130, x + 26, -104)).join("")}></path>
  <path class="panes flicker" d=${[-40, -10, 20].map((x) => box(x, -196, x + 18, -174)).join("") + box(-10, -250, 10, -232)}></path>
  <path class="tiles" d=${roof(-74, 158) + roof(-146, 124) + roof(-208, 92) + roof(-260, 64)}></path>
  <path class="ridge" d="M-6 -294V-318L0 -330L6 -318V-294Z"></path>
  ${ninja(-128, -83, -1, 0)}${ninja(112, -155, 1, 1)}${ninja(-74, -217, -1, 2)}${ninja(136, -83, 1, 2)}`;

/** The streets below the tower, under a full moon. */
function streets({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean) {
  const base = wide ? y - r * 0.5 : floor - (floor - from) * 0.12;
  const s = Math.max(0.05, Math.min((base - from - 6) / 334, (right - left) / 360));
  const random = randomOf(17);
  // The neighborhood round its foot: brownstones, a fire escape's worth of windows lit.
  const [houses, panes] = [[] as string[], [] as string[]];
  const block = Math.max(12, 62 * s);
  for (let at = left; at < right; at += block) {
    const top = base - block * (0.25 + random() * 0.5) + (wide ? block * 0.9 : 0);
    houses.push(box(at, top, at + block * 0.94, floor));
    for (let row = top + block * 0.2; row < floor - block * 0.3 && row < top + block * 6; row += block * 0.42)
      for (const share of [0.18, 0.56])
        if (random() > 0.5) panes.push(box(at + block * share, row, at + block * (share + 0.18), row + block * 0.22));
  }
  return svg`${starsIn({ left, right, top: from, base }, 23, 30)}
    <circle class="moon" cx=${x + 60 * s} cy=${base - 210 * s} r=${118 * s}></circle>
    <g transform=${`translate(${x} ${base}) scale(${s})`}>${TOWER}</g>
    <path class="houses" d=${houses.join("")}></path><path class="panes dim" d=${panes.join("")}></path>`;
}

/** Inside: a maze seen from above, which moves. Each wall is one side of a cell, left out where a passage was cut. */
function labyrinth({ left, right, from, floor }: MapFrame) {
  const size = Math.max(16, Math.min(right - left, floor - from) / 8);
  const [columns, rows] = [Math.ceil((right - left) / size), Math.ceil((floor - from) / size)];
  const random = randomOf(5);
  const seen = new Set<number>([0]);
  const open = new Set<string>();
  const trail = [0];
  while (trail.length > 0) {
    const cell = trail.at(-1)!;
    const [column, row] = [cell % columns, Math.floor(cell / columns)];
    const ways = [
      column > 0 ? cell - 1 : -1,
      column < columns - 1 ? cell + 1 : -1,
      row > 0 ? cell - columns : -1,
      row < rows - 1 ? cell + columns : -1,
    ].filter((way) => way >= 0 && !seen.has(way));
    if (ways.length === 0) {
      trail.pop();
      continue;
    }
    const way = ways[Math.floor(random() * ways.length)]!;
    open.add(`${Math.min(cell, way)}-${Math.max(cell, way)}`);
    seen.add(way);
    trail.push(way);
  }
  const walls = ["", "", ""];
  const traps = [];
  for (let cell = 0; cell < columns * rows; cell++) {
    const [column, row] = [cell % columns, Math.floor(cell / columns)];
    const [cx, cy] = [left + column * size, from + row * size];
    const turn = random() < 0.12 ? 1 + Math.floor(random() * 2) : 0;
    if (column < columns - 1 && !open.has(`${cell}-${cell + 1}`)) walls[turn] += `M${cx + size} ${cy}v${size}`;
    if (row < rows - 1 && !open.has(`${cell}-${cell + columns}`)) walls[turn] += `M${cx} ${cy + size}h${size}`;
    const trap = random();
    const k = size / 40;
    if (trap < 0.09)
      traps.push(
        svg`<g transform=${`translate(${cx + size / 2} ${cy + size / 2}) scale(${k})`}><path class=${`dart t${cell % 3}`} d="M-14 0H8M4 -5L15 0L4 5ZM-14 0l-5 -5M-14 0l-5 5"></path></g>`,
      );
    else if (trap < 0.16)
      traps.push(
        svg`<g transform=${`translate(${cx + size / 2} ${cy + size / 2}) scale(${k})`}><path class="spikes" d="M-14 9l5 -20l5 20l5 -20l5 20l5 -20l5 20Z"></path></g>`,
      );
  }
  return svg`${traps}<path class="depth" d=${walls.join("")} transform=${`translate(0 ${size * 0.16})`}></path>
    ${walls.map((path, turn) => svg`<path class=${turn ? `maze moves m${turn}` : "maze"} d=${path}></path>`)}`;
}

/** The black flower, at the heart of it. */
function flower({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean) {
  const middle = wide ? (y - r) * 0.5 : y;
  const s = Math.max(0.05, wide ? Math.min((y - r) / 270, (right - left) / 300) : (floor - from) / 280);
  const petals = (many: number, long: number, wideness: number, turn: number) =>
    Array.from(
      { length: many },
      (_, at) =>
        svg`<path class="petal" transform=${`rotate(${(at + turn) * (360 / many)})`} d=${`M0 0C${-wideness} ${-long * 0.35} ${-wideness * 0.9} ${-long * 0.8} 0 ${-long}C${wideness * 0.9} ${-long * 0.8} ${wideness} ${-long * 0.35} 0 0Z`}></path>`,
    );
  const pillars = [0.06, 0.3, 0.7, 0.94].map((share) => {
    const at = left + (right - left) * share;
    return box(at - 11, from, at + 11, floor);
  });
  return svg`<path class="pillars" d=${pillars.join("")}></path>
    <g transform=${`translate(${x} ${middle}) scale(${s})`}><circle class="aura" r="132"></circle>
      <g class="bloom">${petals(9, 124, 34, 0)}${petals(7, 88, 28, 0.5)}${petals(5, 52, 20, 0.2)}<circle class="core" r="15"></circle></g></g>`;
}

/** Its roots, which have been under the whole of it from the start. */
function roots(width: number, height: number, wide: boolean) {
  const random = randomOf(41);
  // Along the foot of a wide map from the right, up the side of a tall one from below.
  const [long, deep] = wide ? [width, height] : [height, width];
  const point = (along: number, off: number): string =>
    wide ? `${width - along} ${height - off}` : `${off} ${height - along}`;
  const vein = (base: number, sway: number) => {
    const steps = 14;
    let path = `M${point(-10, base)}`;
    for (let at = 0; at < steps; at++) {
      const [a, b] = [(at / steps) * long, ((at + 1) / steps) * long];
      const off = base + (random() - 0.4) * sway;
      path += `Q${point((a + b) / 2, off + sway * (at % 2 ? 0.7 : -0.5))} ${point(b, off)}`;
      if (at % 2)
        path += `M${point(b, off)}Q${point(b + long * 0.02, off + sway)} ${point(b + long * 0.05, off + sway * 1.5)}M${point(b, off)}`;
    }
    return path;
  };
  const reach = deep * (wide ? 0.05 : 0.06);
  const veins = [vein(reach * 0.35, reach * 0.6), vein(reach * 0.8, reach)];
  return svg`<g class="roots">${veins.map((path, at) => svg`<path class="root" d=${path}></path><path class=${`sap t${at}`} d=${path}></path>`)}</g>`;
}

/** The way on, shut: a lacquered gate, barred, with something burning behind it. */
function gate({ left, right, from, floor }: MapFrame) {
  const [w, h] = [right - left, floor - from];
  const planks = Array.from({ length: 9 }, (_, at) => `M${left + ((at + 1) / 10) * w} ${from}V${floor}`).join("");
  const studs = [0.2, 0.8].flatMap((row) =>
    Array.from({ length: 10 }, (_, at) => ({ x: left + ((at + 0.5) / 10) * w, y: from + h * row })),
  );
  return svg`<path class="lacquer" d=${box(left, from, right, floor)}></path><path class="planks" d=${planks}></path>
    <path class="gap" d=${`M${(left + right) / 2} ${from}V${floor}`}></path>
    <path class="iron" d=${[0.2, 0.8].map((row) => box(left, from + h * row - 13, right, from + h * row + 13)).join("")}></path>
    ${studs.map(({ x, y }) => svg`<circle class="stud" cx=${x} cy=${y} r="5"></circle>`)}`;
}

/**
 * Shadowland (#1688): the Hand's fortress from the street to its heart, in three pages' worth of ink: the tenshu under
 * the moon, the labyrinth from above, and the black flower whose roots run under all of it. What is not reached is a
 * barred gate.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const { width, height, nodes } = layout;
  const wide = layout.shape === "wide";
  const edges = [0, ...nodes.slice(1, 3).map((node, at) => (node.x + nodes[at]!.x) / 2), width];
  const frames = framesOf(layout)
    .slice(0, 3)
    .map((frame, at) => ({ ...frame, left: wide ? edges[at]! : 0, right: wide ? edges[at + 1]! : width }));
  return svg`${frames.map((frame, at) => {
    const { left, right, from, floor } = frame;
    const sealed = places[at]?.look === "sealed";
    const art = at === 0 ? streets(frame, wide) : at === 1 ? labyrinth(frame) : flower(frame, wide);
    return svg`<clipPath id=${`hand-${at}`}><path d=${box(left, from, right, floor)}></path></clipPath>
      <g clip-path=${`url(#hand-${at})`}><path class=${`ground g${at}`} d=${box(left, from, right, floor)}></path>${sealed ? gate(frame) : art}</g>`;
  })}
  ${roots(width, height, wide)}
  ${frames.slice(1).map(({ left, from }) => svg`<path class="beam" d=${wide ? box(left - 8, 0, left + 8, height) : box(0, from - 6, width, from + 6)}></path>`)}`;
};

const styles = css`
  :host([setting="hand-fortress"]) {
    --space: #0d0716;
    --route: #ffe9c9;
    --flame: #ff5fe0;
  }
  :host([setting="hand-fortress"]) .stage {
    background: #0d0716;
  }
  .hand-fortress .ground.g0 {
    fill: #3b1650;
  }
  .hand-fortress .ground.g1 {
    fill: #16335c;
  }
  .hand-fortress .ground.g2 {
    fill: #2b0f33;
  }
  .hand-fortress .moon {
    fill: #ffd9c2;
  }
  .hand-fortress .wall-of {
    fill: #7a1b2c;
    stroke: #12060f;
    stroke-width: 4;
  }
  .hand-fortress .tiles {
    fill: #1b1030;
    stroke: #d63a4c;
    stroke-width: 3;
    stroke-linejoin: round;
  }
  .hand-fortress .ridge {
    fill: #ffb84d;
  }
  .hand-fortress .houses {
    fill: #1a0c26;
  }
  .hand-fortress .ninja {
    animation: hand-stir 2.6s ease-in-out var(--from, 0s) infinite alternate;
  }
  .hand-fortress .body,
  .hand-fortress .tails {
    fill: #c41f33;
    stroke: #12060f;
    stroke-width: 1.5;
  }
  .hand-fortress .blade {
    fill: none;
    stroke: #f4f7ff;
    stroke-width: 2.5;
  }
  .hand-fortress .maze,
  .hand-fortress .depth {
    fill: none;
    stroke: #7fb4e8;
    stroke-width: 7;
    stroke-linecap: square;
  }
  .hand-fortress .depth {
    stroke: #0a1730;
    stroke-width: 9;
  }
  .hand-fortress .moves {
    stroke: #c7ecff;
    animation: hand-shift 5s steps(1) infinite;
  }
  .hand-fortress .m2 {
    animation-delay: -2.5s;
  }
  .hand-fortress .dart {
    fill: #ff8b5c;
    stroke: #ff8b5c;
    stroke-width: 2.5;
    animation: hand-dart 2.4s ease-in var(--from, 0s) infinite;
  }
  .hand-fortress .spikes {
    fill: #dfe9f7;
  }
  .hand-fortress .pillars {
    fill: #5a1f4a;
    stroke: #12060f;
    stroke-width: 3;
  }
  .hand-fortress .aura {
    fill: #e84fd0;
    opacity: 0.34;
    animation: hand-pulse 3s ease-in-out infinite alternate;
  }
  .hand-fortress .bloom {
    animation: hand-pulse 6s ease-in-out infinite alternate;
  }
  .hand-fortress .petal {
    fill: #150818;
    stroke: #ff6fe3;
    stroke-width: 3;
  }
  .hand-fortress .core {
    fill: #ffd0f6;
  }
  .hand-fortress .root,
  .hand-fortress .sap {
    fill: none;
    stroke: #0b0410;
    stroke-width: 9;
    stroke-linecap: round;
  }
  .hand-fortress .sap {
    stroke: #f05fd8;
    stroke-width: 2.5;
    animation: hand-glow 2.8s ease-in-out var(--from, 0s) infinite alternate;
  }
  .hand-fortress .lacquer {
    fill: #6e1424;
  }
  .hand-fortress .planks {
    stroke: #45091a;
    stroke-width: 4;
  }
  .hand-fortress .gap {
    stroke: #ff6fe3;
    stroke-width: 5;
    animation: hand-glow 2.8s ease-in-out infinite alternate;
  }
  .hand-fortress .iron {
    fill: #1b1030;
  }
  .hand-fortress .stud {
    fill: #d99a3c;
  }
  .hand-fortress .beam {
    fill: #12060f;
  }
  @keyframes hand-stir {
    to {
      transform: translateY(-3px) rotate(3deg);
    }
  }
  @keyframes hand-shift {
    50% {
      opacity: 0;
    }
  }
  @keyframes hand-dart {
    from {
      transform: translateX(-16px);
      opacity: 0;
    }
    30% {
      opacity: 1;
    }
    to {
      transform: translateX(18px);
      opacity: 0;
    }
  }
  @keyframes hand-pulse {
    to {
      transform: scale(1.07) rotate(5deg);
    }
  }
  @keyframes hand-glow {
    from {
      opacity: 0.25;
    }
  }
`;

export const handFortress: MapSettingArt = { draw, styles };
