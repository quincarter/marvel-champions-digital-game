import { css, nothing, svg } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { groundsOf, randomOf, ridgeOf, skylineOf, type MapGround } from "../../../../view/campaign-map-scenery.js";
import type { MapSettingArt } from "./setting.js";

/** Snowed peaks, one ridge behind another. */
function mountains(ground: MapGround, seed: number, peaks: number) {
  const random = randomOf(seed);
  const far = ridgeOf(ground, 0.92, peaks, random);
  const near = ridgeOf(ground, 0.5, peaks - 1, random);
  return svg`<path class="far" d=${far.body}></path><path class="snow dim" d=${far.snow}></path>
    <path class="near" d=${near.body}></path><path class="snow" d=${near.snow}></path>`;
}

/** New York; once it is reached, with a Hydra banner on its tallest roofs and searchlights after whoever still fights. */
function occupiedCity(ground: MapGround, reached: boolean) {
  const random = randomOf(3);
  const wide = ground.right - ground.left;
  const block = Math.min(64, wide / 6);
  const far = skylineOf(ground, 0.95, block * 0.8, random);
  const near = skylineOf(ground, 0.6, block, random);
  const cloth = (roof: { readonly width: number }): number => roof.width * 0.46;
  // On the tallest roofs a banner shows whole on: a far one only where no nearer building stands in front of it.
  const clear = far.roofs.filter((roof) =>
    near.roofs.every(
      (other) =>
        other.x > roof.x + roof.width || other.x + other.width < roof.x || other.y > roof.y + 6 + cloth(roof) * 2.1,
    ),
  );
  const flown = reached ? [...clear, ...near.roofs].sort((a, b) => a.y - b.y).slice(0, 3) : [];
  const beam = (ground.base - ground.top) * 1.5;
  return svg`${(reached ? [0.22, 0.78] : []).map(
    (share, index) =>
      svg`<g transform=${`translate(${ground.left + wide * share} ${ground.base})`}
        ><path class=${`beam ${index === 0 ? "left" : "right"}`} d=${`M0 0L${-beam * 0.09} ${-beam}H${beam * 0.09}Z`}></path></g>`,
  )}<path class="far" d=${far.body}></path><path class="panes" d=${far.windows[0]}></path>
    <path class="near" d=${near.body}></path><path class="panes" d=${near.windows[0]}></path>
    <path class="panes flicker" d=${near.windows[1]}></path>
    ${flown.map((roof) => {
      const wide = cloth(roof);
      const top = roof.y + 6;
      return svg`<path class="banner" d=${`M${roof.x + (roof.width - wide) / 2} ${top}h${wide}v${wide * 2.1}l${-wide / 2} ${-wide * 0.4}l${-wide / 2} ${wide * 0.4}Z`}></path>
        <circle class="crest" cx=${roof.x + roof.width / 2} cy=${top + wide * 0.75} r=${wide * 0.26}></circle>`;
    })}`;
}

/** An island in dark water; once it is reached, with Hydra's prison on it. */
function island(ground: MapGround, reached: boolean) {
  const { left, right, base, top, foot, node } = ground;
  const tall = base - top;
  const sea = base - tall * 0.3;
  const half = Math.min((right - left) * 0.42, node.r * 1.7);
  const wall = tall * 0.2;
  const rock = `M${node.x - half} ${sea + 6}L${node.x - half * 0.8} ${sea - tall * 0.13}L${node.x + half * 0.75} ${sea - tall * 0.15}L${node.x + half} ${sea + 6}Z`;
  const keep = sea - tall * 0.12;
  const tower = (x: number, width: number, height: number) =>
    `M${x} ${keep}v${-height}l${width / 2} ${-width * 0.7}l${width / 2} ${width * 0.7}v${height}Z`;
  return svg`${reached ? svg`<path class="prison" d=${`M${node.x - half * 0.7} ${keep}v${-wall}h${half * 1.4}v${wall}Z${tower(node.x - half * 0.72, half * 0.24, wall * 2.4)}${tower(node.x + half * 0.44, half * 0.28, wall * 3)}`}></path>` : nothing}
    <path class="rock" d=${rock}></path>
    <path class="sea" d=${`M${left} ${sea}H${right}V${foot}H${left}Z`}></path>
    ${[0.2, 0.45, 0.72].map(
      (share, index) =>
        svg`<path class=${`wave w${index}`} d=${`M${left} ${sea + (base - sea) * share}H${right}`}></path>`,
    )}`;
}

/** The White House on its own shore: a dark shape until it is reached, then red, with the stone's light coming off it in rings. */
function redHouse(ground: MapGround, dusk: boolean, reached: boolean) {
  const { base, top, left, right, foot, node } = ground;
  const tall = base - top;
  const half = Math.min((right - left) * 0.44, node.r * 2);
  const lawn = base - tall * 0.1;
  const wall = Math.min(tall * 0.24, half * 0.5);
  const front = half * 0.42;
  const columns = Array.from({ length: 6 }, (_, index) => node.x - front * 0.86 + (index * front * 1.72) / 5);
  return svg`${dusk ? svg`<rect class=${reached ? "dusk" : "unseen"} x=${left} y=${top + tall * 0.2} width=${right - left} height=${foot - top}></rect>` : nothing}
    ${(reached ? [1.35, 1.8, 2.35, 3] : []).map(
      (share, index) => svg`<circle class=${`stone s${index}`} cx=${node.x} cy=${node.y} r=${node.r * share}></circle>`,
    )}
    <path class=${reached ? "wings" : "near"} d=${`M${node.x - half} ${lawn + 4}v${-wall}h${half * 2}v${wall}Z`}></path>
    <path class=${reached ? "house" : "near"} d=${`M${node.x - front} ${lawn + 4}v${-wall * 1.12}l${front} ${-wall * 0.4}l${front} ${wall * 0.4}v${wall * 1.12}Z`}></path>
    ${reached ? svg`<path class="columns" d=${columns.map((x) => `M${x} ${lawn}v${-wall * 1.02}`).join("")}></path>` : nothing}
    <path class="near" d=${`M${node.x - half * 1.5} ${foot}Q${node.x - half * 1.3} ${lawn} ${node.x - half * 0.8} ${lawn}H${right}V${foot}Z`}></path>`;
}

/** Snow over the mountains, on two sheets that fall at different speeds. */
const FLAKES = (() => {
  const random = randomOf(12);
  return Array.from({ length: 90 }, () => ({ x: random(), y: random(), r: 0.8 + random() * 1.8 }));
})();

/**
 * America as Hydra remakes it: cold mountains where the stone is taken, then New York under its flag, the island where Zola
 * works and the Red House. The sky turns from winter blue to red on the way. What Hydra did to a place shows once the team is
 * there: a sealed place's words give nothing away, and neither does its ground.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const grounds = groundsOf(layout);
  const [lab, road, city, prison, house] = grounds;
  if (!lab || !road || !city || !prison || !house) return svg``;
  const wide = layout.shape === "wide";
  const reached = (index: number): boolean => places[index]?.look !== "sealed";
  const snowed = wide ? { width: road.right, height: layout.height } : { width: layout.width, height: road.base };
  const sheet = (turn: number) =>
    FLAKES.filter((_, index) => index % 2 === turn).flatMap((flake) =>
      // Drawn twice, one sheet above the other, so the fall has no end.
      [0, -1].map(
        (over) =>
          svg`<circle cx=${flake.x * snowed.width} cy=${(flake.y + over) * snowed.height} r=${flake.r}></circle>`,
      ),
    );
  // Far to near: a tall map's places come nearer down the page, a wide one's city stands in front of its neighbours.
  const ground = wide
    ? [
        island({ ...prison, right: house.right }, reached(3)),
        redHouse(house, false, reached(4)),
        mountains({ ...lab, right: road.right }, 7, 5),
        occupiedCity(city, reached(2)),
      ]
    : [
        mountains(lab, 7, 3),
        mountains(road, 11, 3),
        occupiedCity(city, reached(2)),
        island(prison, reached(3)),
        redHouse(house, true, reached(4)),
      ];
  const fall = styleMap({ "--fall": `${snowed.height}px` });
  return svg`${ground}
    <clipPath id="snowed"><rect width=${snowed.width} height=${snowed.height}></rect></clipPath>
    <g clip-path="url(#snowed)">
      <g class="flakes slow" style=${fall}>${sheet(0)}</g>
      <g class="flakes" style=${fall}>${sheet(1)}</g>
    </g>`;
};

const styles = css`
  :host([setting="hydra-america"]) {
    --space: #0b0d16;
    --route: #f3f7ff;
    --flame: #6fc3ff;
  }
  :host([setting="hydra-america"]) .stage {
    background: linear-gradient(105deg, #18406b 0%, #3a4a78 30%, #6b2f4a 56%, #7d1622 78%, #3c0710 100%);
  }
  :host([setting="hydra-america"]) .stage.tall {
    background: linear-gradient(180deg, #18406b 0%, #3a4a78 34%, #6b2f4a 56%, #7d1622 78%, #3c0710 100%);
  }
  .hydra-america .far {
    fill: #1f2744;
  }
  .hydra-america .near {
    fill: #0f1428;
  }
  .hydra-america .snow {
    fill: #dfeeff;
  }
  .hydra-america .snow.dim {
    opacity: 0.45;
  }
  .hydra-america .flakes {
    fill: #ffffff;
    opacity: 0.75;
  }
  .hydra-america .beam {
    fill: #ffe9b0;
    opacity: 0.16;
  }
  .hydra-america .beam.left {
    transform: rotate(-24deg);
  }
  .hydra-america .beam.right {
    transform: rotate(20deg);
  }
  .hydra-america .banner {
    fill: #1f7a3c;
    stroke: #0b0d16;
    stroke-width: 1.5;
  }
  .hydra-america .crest {
    fill: #ffd23c;
  }
  .hydra-america .prison {
    fill: #3c4a7a;
  }
  .hydra-america .rock {
    fill: #26305a;
  }
  .hydra-america .sea {
    fill: #0c1a33;
  }
  .hydra-america .wave {
    fill: none;
    stroke: #6f8fc4;
    stroke-width: 2;
    stroke-dasharray: 26 40 10 54;
    opacity: 0.5;
  }
  .hydra-america .dusk {
    fill: #6a1220;
  }
  .hydra-america .wings {
    fill: #7a1524;
  }
  .hydra-america .house {
    fill: #a81c30;
  }
  /* Not reached yet: a shape on the skyline that says nothing. */
  .hydra-america .unseen {
    fill: #1c1526;
  }
  .hydra-america .stone {
    fill: none;
    stroke: #ff5a6c;
    stroke-width: 3;
    opacity: 0.32;
  }
  .hydra-america .stone.s1 {
    --pulse-from: 0.4s;
  }
  .hydra-america .stone.s2 {
    --pulse-from: 0.8s;
  }
  .hydra-america .stone.s3 {
    --pulse-from: 1.2s;
  }
  .hydra-america .columns {
    stroke: #ffb3ba;
    stroke-width: 3;
    opacity: 0.7;
  }
  :host([setting="hydra-america"]) .flame {
    background: linear-gradient(90deg, transparent, var(--flame) 60%, #ffffff);
  }
  .hydra-america .flakes {
    animation: hydra-snow 14s linear infinite;
  }
  .hydra-america .flakes.slow {
    animation-duration: 23s;
  }
  .hydra-america .beam.left {
    animation: hydra-sweep-left 9s ease-in-out infinite alternate;
  }
  .hydra-america .beam.right {
    animation: hydra-sweep-right 11s ease-in-out infinite alternate;
  }
  .hydra-america .wave {
    animation: hydra-wave 7s linear infinite;
  }
  .hydra-america .stone {
    animation: hydra-pulse 3.4s ease-in-out var(--pulse-from, 0s) infinite;
  }
  @keyframes hydra-snow {
    to {
      transform: translateY(var(--fall));
    }
  }
  @keyframes hydra-sweep-left {
    to {
      transform: rotate(14deg);
    }
  }
  @keyframes hydra-sweep-right {
    to {
      transform: rotate(-16deg);
    }
  }
  @keyframes hydra-wave {
    to {
      stroke-dashoffset: -130;
    }
  }
  @keyframes hydra-pulse {
    50% {
      opacity: 0.85;
    }
  }
`;

export const hydraAmerica: MapSettingArt = { draw, styles };
