import { css, svg, type SVGTemplateResult } from "lit";
import { panelsOf, randomOf, skylineOf, type MapPanel } from "../../../../view/campaign-map-scenery.js";
import type { MapSettingArt } from "./setting.js";

/** The six Infinity Stones: Space, Mind, Reality, Power, Time, Soul. */
const STONES = ["#4d8dff", "#ffe14d", "#ff4d4d", "#b06bff", "#4fe08a", "#ff9a3c"];
const RAINBOW = ["#ff5f6d", "#ff9a3c", "#ffe14d", "#5be08a", "#4d8dff", "#b06bff"];

function stars({ left, right, top, base }: MapPanel, seed: number, many: number) {
  const random = randomOf(seed);
  return Array.from({ length: many }, (_, index) => {
    const [x, y] = [left + random() * (right - left), top + random() * (base - top)];
    return svg`<circle class=${`star t${index % 3}`} cx=${x} cy=${y} r=${0.7 + random() * 1.5}></circle>`;
  });
}

/** Knowhere: the severed head of a Celestial, with a town lit up inside it. */
function knowhere(panel: MapPanel) {
  const { x, y, unit: u } = panel;
  const eye = (side: number) =>
    `M${x + side * 0.24 * u} ${y + 0.1 * u}L${x + side * 0.92 * u} ${y - 0.12 * u}L${x + side * 0.84 * u} ${y + 0.36 * u}L${x + side * 0.34 * u} ${y + 0.42 * u}Z`;
  const random = randomOf(5);
  const lights = Array.from({ length: 26 }, () => {
    const [across, down] = [random() * 2 - 1, random()];
    return `M${x + across * u * (1.1 - down * 0.45)} ${y - u * 0.95 + down * u * 2.3}h3v3h-3Z`;
  });
  return svg`${stars(panel, 3, 40)}
    <path class="skull" d=${`M${x - 1.35 * u} ${y}C${x - 1.5 * u} ${y - 2.1 * u} ${x + 1.5 * u} ${y - 2.1 * u} ${x + 1.35 * u} ${y}L${x + 0.95 * u} ${y + 0.75 * u}L${x + 0.72 * u} ${y + 1.6 * u}H${x - 0.72 * u}L${x - 0.95 * u} ${y + 0.75 * u}Z`}></path>
    <path class="crown" d=${`M${x - 0.16 * u} ${y - 0.1 * u}L${x - 0.3 * u} ${y - 1.5 * u}Q${x} ${y - 1.66 * u} ${x + 0.3 * u} ${y - 1.5 * u}L${x + 0.16 * u} ${y - 0.1 * u}Z`}></path>
    <path class="eye" d=${eye(-1) + eye(1)}></path>
    <path class="teeth" d=${[-0.45, -0.15, 0.15, 0.45].map((share) => `M${x + share * u} ${y + 1.02 * u}v${0.46 * u}`).join("")}></path>
    <path class="panes" d=${lights.slice(0, 20).join("")}></path><path class="panes flicker" d=${lights.slice(20).join("")}></path>`;
}

/** Avengers Tower over New York. */
function tower({ left, right, base, x, y, unit: u, node }: MapPanel) {
  const ground = { left, right, base, top: y, foot: base, node };
  const block = Math.max(26, (right - left) / 7);
  const far = skylineOf(ground, 0.9, block * 0.8, randomOf(8));
  const near = skylineOf(ground, 0.5, block, randomOf(4));
  const sign = { x: x + 0.06 * u, y: y - 0.55 * u, r: 0.34 * u };
  return svg`<path class="blocks far" d=${far.body}></path><path class="panes dim" d=${far.windows[0]}></path>
    <path class="glass" d=${`M${x - 0.62 * u} ${base}L${x - 0.52 * u} ${y - 0.7 * u}L${x - 0.2 * u} ${y - 1.45 * u}L${x + 0.3 * u} ${y - 1.65 * u}L${x + 0.6 * u} ${y - 0.9 * u}L${x + 0.7 * u} ${base}Z`}></path>
    <path class="deck" d=${`M${x - 1.35 * u} ${y + 0.1 * u}H${x + 0.6 * u}l${-0.2 * u} ${0.2 * u}H${x - 1.1 * u}Z`}></path>
    <circle class="sign" cx=${sign.x} cy=${sign.y} r=${sign.r}></circle>
    <path class="sign" d=${`M${sign.x - 0.2 * u} ${sign.y + 0.42 * u}L${sign.x + 0.08 * u} ${sign.y - 0.24 * u}V${sign.y + 0.42 * u}M${sign.x - 0.1 * u} ${sign.y + 0.14 * u}h${0.34 * u}`}></path>
    <path class="blocks" d=${near.body}></path><path class="panes" d=${near.windows[0]}></path>
    <path class="panes flicker" d=${near.windows[1]}></path>`;
}

/** Sanctuary, Thanos's ship, with the six stones he has gathered over it. */
function sanctuary(panel: MapPanel) {
  const { x, y, unit: u } = panel;
  const keel = y + 0.5 * u;
  return svg`${stars(panel, 9, 44)}
    ${STONES.map((colour, index) => {
      const turn = Math.PI * (0.86 - (index * 0.72) / 5);
      const size = 0.15 * u;
      const [cx, cy] = [x + Math.cos(turn) * 1.15 * u, y + 0.1 * u - Math.sin(turn) * 1.2 * u];
      return svg`<path class=${`gem t${index % 3}`} fill=${colour} d=${`M${cx} ${cy - size * 1.3}l${size} ${size * 1.3}l${-size} ${size * 1.3}l${-size} ${-size * 1.3}Z`}></path>`;
    })}
    <path class="hull" d=${`M${x - 1.5 * u} ${keel + 0.1 * u}L${x - 0.35 * u} ${keel - 0.5 * u}L${x + 0.3 * u} ${keel - 0.62 * u}L${x + 1.35 * u} ${keel - 0.2 * u}L${x + 1.5 * u} ${keel + 0.12 * u}L${x + 0.2 * u} ${keel + 0.5 * u}Z`}></path>
    <path class="hull" d=${`M${x - 1.35 * u} ${keel + 0.75 * u}L${x + 0.1 * u} ${keel + 0.2 * u}L${x + 0.5 * u} ${keel + 0.45 * u}Z${`M${x - 1.1 * u} ${keel - 0.75 * u}L${x + 0.2 * u} ${keel - 0.55 * u}L${x + 0.3 * u} ${keel - 0.2 * u}Z`}`}></path>
    <path class="ports" d=${`M${x - 0.8 * u} ${keel}H${x + 1.1 * u}`}></path>
    <circle class="engine" cx=${x + 1.42 * u} cy=${keel - 0.04 * u} r=${0.2 * u}></circle>`;
}

/** Hel: ice from above and below, and Hela's horned crown against her green light, hung on the chains of her prisoner. */
function hel({ left, right, top, base, x, y, unit: u }: MapPanel) {
  const random = randomOf(6);
  const spikes = (from: number, way: number, reach: number) => {
    const step = (right - left) / 9;
    return Array.from({ length: 9 }, (_, index) => {
      const at = left + index * step;
      return `M${at - step * 0.2} ${from}L${at + step * (0.35 + random() * 0.3)} ${from + way * reach * (0.45 + random() * 0.55)}L${at + step * 1.2} ${from}Z`;
    }).join("");
  };
  const tall = base - top;
  const brow = y + 0.7 * u;
  const horn = (lean: number, length: number) => {
    const foot = x + lean * 0.42 * u;
    const tip = { x: x + lean * 1.25 * u, y: brow - length * u };
    const bend = { x: x + lean * 1.02 * u, y: brow - length * 0.42 * u };
    return `M${foot - 0.11 * u} ${brow}Q${bend.x - 0.08 * u} ${bend.y} ${tip.x} ${tip.y}Q${bend.x + 0.1 * u} ${bend.y} ${foot + 0.11 * u} ${brow}Z`;
  };
  return svg`<ellipse class="hel-light" cx=${x} cy=${y} rx=${1.7 * u} ry=${1.4 * u}></ellipse>
    <path class="ice far" d=${spikes(top, 1, tall * 0.26) + spikes(base, -1, tall * 0.42)}></path>
    <path class="chain" d=${`M${left} ${y - 0.9 * u}Q${x - 0.9 * u} ${y + 1.1 * u} ${x} ${brow + 0.2 * u}Q${x + 0.9 * u} ${y + 1.1 * u} ${right} ${y - 0.9 * u}`}></path>
    <path class="horns" d=${[-1, -0.62, -0.28, 0.28, 0.62, 1].map((lean) => horn(lean, 1.95 - Math.abs(lean) * 0.55)).join("")}></path>
    <path class="horns" d=${`M${x - 0.58 * u} ${brow - 0.12 * u}Q${x} ${brow - 0.42 * u} ${x + 0.58 * u} ${brow - 0.12 * u}L${x + 0.4 * u} ${brow + 0.34 * u}L${x} ${brow + 0.12 * u}L${x - 0.4 * u} ${brow + 0.34 * u}Z`}></path>
    <path class="ice" d=${spikes(top, 1, tall * 0.13) + spikes(base, -1, tall * 0.24)}></path>`;
}

/** Asgard on its rock, at the end of the rainbow bridge. */
function asgard({ left, x, y, unit: u }: MapPanel) {
  const floor = y + 0.75 * u;
  const spire = (across: number, width: number, height: number) =>
    `M${x + across * u} ${floor}v${-height * u}l${(width * u) / 2} ${-width * 1.5 * u}l${(width * u) / 2} ${width * 1.5 * u}v${height * u}Z`;
  // A hall with a round golden roof.
  const hall = (middle: number, width: number, height: number) =>
    `M${x + (middle - width / 2) * u} ${floor}v${-height * u}a${(width * u) / 2} ${(width * u) / 2} 0 0 1 ${width * u} 0v${height * u}Z`;
  const span = `M${left - 10} ${floor + 0.95 * u}Q${x - 1.5 * u} ${floor + 0.1 * u} ${x - 0.6 * u} ${floor + 0.04 * u}`;
  return svg`${[1.5, 2.1, 2.8].map((share, index) => svg`<circle class=${`halo t${index}`} cx=${x} cy=${floor - u * 0.6} r=${share * u}></circle>`)}
    ${RAINBOW.map((colour, index) => svg`<path class="bridge" stroke=${colour} stroke-width=${Math.max(2, u * 0.07)} transform=${`translate(0 ${index * u * 0.07})`} d=${span}></path>`)}
    <path class="glint" d=${span} stroke-width="3"></path>
    <path class="gold far" d=${[0, 1, 2, 3, 4].map((step) => spire(-0.95 + step * 0.42, 0.2, 1.15 + (2 - Math.abs(step - 2)) * 0.42)).join("")}></path>
    <path class="gold" d=${[-1, 1].map((side) => hall(side * 0.86, 0.36, 0.42) + hall(side * 0.44, 0.42, 0.82)).join("") + hall(0, 0.5, 1.3)}></path>
    <path class="door" d=${`M${x - 0.13 * u} ${floor}v${-0.4 * u}a${0.13 * u} ${0.13 * u} 0 0 1 ${0.26 * u} 0v${0.4 * u}Z`}></path>
    <path class="rock" d=${`M${x - 1.4 * u} ${floor}H${x + 1.4 * u}L${x + 0.7 * u} ${floor + 0.5 * u}L${x + 0.1 * u} ${floor + 1.05 * u}L${x - 0.6 * u} ${floor + 0.45 * u}Z`}></path>`;
}

const WORLDS: readonly ((panel: MapPanel) => SVGTemplateResult)[] = [knowhere, tower, sanctuary, hel, asgard];

/**
 * Five worlds that share no ground, so the map is a page of the comic: one slanted panel each, and the route runs across the
 * gutters. A panel is only drawn once the team has reached it; until then it is dark, and gives nothing away.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const panels = panelsOf(layout);
  return svg`<defs>
      <pattern id="screen" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <circle cx="4" cy="4" r="1.5"></circle>
      </pattern>
      ${panels.map((panel, index) => svg`<clipPath id=${`panel-${index}`}><path d=${panel.shape}></path></clipPath>`)}
    </defs>
    ${panels.map((panel, index) => {
      const world = places[index]?.look === "sealed" ? null : WORLDS[index];
      return svg`<g class=${world ? `world w${index}` : "world unseen"} clip-path=${`url(#panel-${index})`}>
        <path class="sky" d=${panel.shape}></path>
        <path class="screen" fill="url(#screen)" d=${panel.shape}></path>
        ${world?.(panel)}
      </g>`;
    })}
    <path class="gutter" d=${panels.map((panel) => panel.shape).join("")}></path>`;
};

const styles = css`
  :host([setting="five-worlds"]) {
    --space: #0c0a16;
    --route: #ffd94d;
    --flame: #ffb53c;
  }
  .five-worlds .gutter {
    fill: none;
    stroke: #f5efe2;
    stroke-width: 7;
    stroke-linejoin: round;
  }
  .five-worlds .screen {
    opacity: 0.22;
  }
  .five-worlds pattern circle {
    fill: #0c0a16;
  }
  .five-worlds .unseen .sky {
    fill: #1b1728;
  }
  .five-worlds .unseen .screen {
    opacity: 0.6;
  }
  .five-worlds .w0 .sky {
    fill: #35206e;
  }
  .five-worlds .w1 .sky {
    fill: #d8543f;
  }
  .five-worlds .w2 .sky {
    fill: #1d2c7a;
  }
  .five-worlds .w3 .sky {
    fill: #0f5a58;
  }
  .five-worlds .w4 .sky {
    fill: #d98524;
  }
  .five-worlds .star {
    fill: #fff6df;
    animation: worlds-twinkle 4s ease-in-out var(--from, 0s) infinite;
  }
  .five-worlds .t1 {
    --from: 0.9s;
  }
  .five-worlds .t2 {
    --from: 1.8s;
  }
  .five-worlds .skull {
    fill: #8a6bc9;
    stroke: #150c33;
    stroke-width: 3;
  }
  .five-worlds .crown {
    fill: #6d50ad;
  }
  .five-worlds .eye {
    fill: #150c33;
  }
  .five-worlds .teeth {
    stroke: #150c33;
    stroke-width: 3;
  }
  .five-worlds .blocks {
    fill: #3a1230;
  }
  .five-worlds .blocks.far {
    fill: #7f2440;
  }
  .five-worlds .glass {
    fill: #2d3f78;
    stroke: #1b0a1c;
    stroke-width: 3;
  }
  .five-worlds .deck {
    fill: #1b0a1c;
  }
  .five-worlds .sign {
    fill: none;
    stroke: #f2fbff;
    stroke-width: 4;
  }
  .five-worlds .hull {
    fill: #10143a;
    stroke: #6a7dff;
    stroke-width: 2;
  }
  .five-worlds .ports {
    stroke: #ffb53c;
    stroke-width: 3;
    stroke-dasharray: 3 9;
  }
  .five-worlds .engine {
    fill: #ffb53c;
    animation: worlds-twinkle 1.6s ease-in-out infinite;
  }
  .five-worlds .gem {
    stroke: #f2fbff;
    stroke-width: 1.5;
    animation: worlds-twinkle 2.8s ease-in-out var(--from, 0s) infinite;
  }
  .five-worlds .hel-light {
    fill: #4fe08a;
    opacity: 0.3;
    animation: worlds-breathe 5s ease-in-out infinite;
  }
  .five-worlds .ice {
    fill: #a9e4e6;
  }
  .five-worlds .ice.far {
    fill: #2f8f8d;
  }
  .five-worlds .chain {
    fill: none;
    stroke: #072b2b;
    stroke-width: 6;
    stroke-dasharray: 11 5;
  }
  .five-worlds .horns {
    fill: #072b2b;
    stroke: #4fe08a;
    stroke-width: 1.5;
  }
  .five-worlds .halo {
    fill: #ffe9a3;
    opacity: 0.22;
    animation: worlds-breathe 5s ease-in-out var(--from, 0s) infinite;
  }
  .five-worlds .bridge {
    fill: none;
  }
  .five-worlds .glint {
    fill: none;
    stroke: #ffffff;
    opacity: 0.7;
    stroke-dasharray: 14 86;
    stroke-linecap: round;
    animation: worlds-glint 2.6s linear infinite;
  }
  .five-worlds .gold {
    fill: #ffe07a;
    stroke: #6b3508;
    stroke-width: 2;
  }
  .five-worlds .gold.far {
    fill: #f2b23a;
  }
  .five-worlds .door,
  .five-worlds .rock {
    fill: #6b3508;
  }
  @keyframes worlds-twinkle {
    50% {
      opacity: 0.35;
    }
  }
  @keyframes worlds-breathe {
    50% {
      opacity: 0.12;
    }
  }
  @keyframes worlds-glint {
    to {
      stroke-dashoffset: -100;
    }
  }
`;

export const fiveWorlds: MapSettingArt = { draw, styles };
