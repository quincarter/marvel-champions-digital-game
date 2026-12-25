import { css, nothing, svg } from "lit";
import { groundsOf, randomOf, ridgeOf, skylineOf, type MapGround } from "../../../../view/campaign-map-scenery.js";
import type { MapSettingArt } from "./setting.js";

/** The size of a building on a place's ground: what fits between its caption and the foot, and across it. */
const unitOf = ({ left, right, base, top, node }: MapGround, wide: boolean): number =>
  wide ? Math.min((base - node.y - node.r - 40) / 2.9, (right - left) / 4.9) : Math.min((base - top) / 3.4, 60);

/** Washington: the Capitol, where the senator speaks. */
function capitol(ground: MapGround, wide: boolean) {
  const { left, right, base, foot, node } = ground;
  const x = wide ? node.x : (left + right) / 2;
  const u = Math.max(8, unitOf(ground, wide));
  const steps = base - 0.25 * u;
  const columns = (from: number, to: number, many: number, height: number) =>
    Array.from(
      { length: many },
      (_, i) => `M${x + u * (from + ((to - from) * i) / (many - 1))} ${steps}v${-height * u}`,
    );
  return svg`<path class="marble dim" d=${`M${x - 2.2 * u} ${steps}v${-0.85 * u}h${4.4 * u}v${0.85 * u}Z`}></path>
    <path class="marble" d=${`M${x - 0.85 * u} ${steps}v${-1.02 * u}l${0.85 * u} ${-0.34 * u}l${0.85 * u} ${0.34 * u}v${1.02 * u}ZM${x - 0.5 * u} ${steps - 1.22 * u}v${-0.42 * u}h${u}v${0.42 * u}ZM${x - 0.56 * u} ${steps - 1.62 * u}A${0.56 * u} ${0.66 * u} 0 0 1 ${x + 0.56 * u} ${steps - 1.62 * u}ZM${x - 0.1 * u} ${steps - 2.24 * u}h${0.2 * u}v${-0.22 * u}h${-0.2 * u}Z`}></path>
    <path class="columns" d=${[...columns(-2.05, -1, 6, 0.74), ...columns(-0.68, 0.68, 6, 0.94), ...columns(1, 2.05, 6, 0.74)].join("")}></path>
    <path class="flag" d=${`M${x} ${steps - 2.44 * u}v${-0.5 * u}l${0.42 * u} ${0.13 * u}l${-0.42 * u} ${0.13 * u}Z`}></path>
    <path class="lawn" d=${`M${left} ${steps}H${right}V${foot}H${left}Z`}></path>`;
}

/** A Sentinel standing over the roofs, its eyes and its chest lit. */
function sentinel(x: number, base: number, u: number, side: number) {
  const chin = base - 3 * u;
  const pad = (way: number) =>
    `M${x + way * 0.62 * u} ${chin + 0.1 * u}Q${x + way * 1.35 * u} ${chin + 0.02 * u} ${x + way * 1.34 * u} ${chin + 0.82 * u}L${x + way * 0.74 * u} ${chin + 0.72 * u}Z`;
  const arm = (way: number) =>
    `M${x + way * 0.86 * u} ${chin + 0.7 * u}H${x + way * 1.24 * u}L${x + way * 1.32 * u} ${chin + 1.8 * u}V${base}H${x + way * 0.88 * u}V${chin + 1.8 * u}Z`;
  const eye = (from: number) => `M${x + from * u} ${chin - 0.36 * u}h${0.15 * u}v${0.08 * u}h${-0.15 * u}Z`;
  return svg`<path class="sentinel limb" d=${arm(-1) + arm(1)}></path>
    <path class="sentinel trunk" d=${`M${x - 0.8 * u} ${chin + 0.12 * u}H${x + 0.8 * u}L${x + 0.5 * u} ${chin + 1.55 * u}L${x + 0.66 * u} ${base}H${x - 0.66 * u}L${x - 0.5 * u} ${chin + 1.55 * u}Z`}></path>
    <path class="sentinel" d=${pad(-1) + pad(1)}></path>
    <path class="sentinel" d=${`M${x - 0.36 * u} ${chin + 0.14 * u}L${x - 0.38 * u} ${chin - 0.5 * u}Q${x - 0.3 * u} ${chin - 0.94 * u} ${x} ${chin - 0.96 * u}Q${x + 0.3 * u} ${chin - 0.94 * u} ${x + 0.38 * u} ${chin - 0.5 * u}L${x + 0.36 * u} ${chin + 0.14 * u}Z`}></path>
    <path class="mask" d=${`M${x - 0.24 * u} ${chin - 0.46 * u}H${x + 0.24 * u}L${x + 0.2 * u} ${chin}L${x} ${chin + 0.1 * u}L${x - 0.2 * u} ${chin}Z`}></path>
    <path class="eyes" d=${eye(-0.19) + eye(0.04)}></path>
    <circle class="core" cx=${x} cy=${chin + 0.66 * u} r=${0.2 * u}></circle>
    <path class=${`scan ${side < 0 ? "left" : "right"}`} d=${`M${x} ${chin - 0.32 * u}l${side * 2.6 * u} ${2.9 * u}h${side * 1.1 * u}Z`}></path>`;
}

/** The streets: roofs against the smoke, and what walks over them once the hunt is on. */
function streets(ground: MapGround, wide: boolean, reached: boolean) {
  const { left, right, base, node } = ground;
  const random = randomOf(14);
  const block = Math.max(30, (right - left) / 6);
  const far = skylineOf(ground, wide ? 0.72 : 0.9, block * 0.8, random);
  const near = skylineOf(ground, wide ? 0.42 : 0.6, block, random);
  const u = wide ? Math.min(node.r * 0.78, (base - ground.top) / 4.4) : (base - ground.top) / 3.6;
  const floor = wide ? base - (base - ground.top) * 0.18 : base;
  const [west, east] = wide ? [node.x - node.r * 1.2, node.x + node.r * 1.15] : [node.r * 0.9, ground.right / 2];
  return svg`<path class="far" d=${far.body}></path><path class="panes dim" d=${far.windows[0]}></path>
    ${reached ? svg`${sentinel(west, floor, u, wide ? -1 : 1)}${sentinel(east, floor, u * 1.12, 1)}` : nothing}
    <path class="near" d=${near.body}></path><path class="panes" d=${near.windows[0]}></path>
    <path class="panes flicker" d=${near.windows[1]}></path>`;
}

/** The factory: a saw-tooth hall with its chimneys and the row of unfinished heads inside it. */
function factory(ground: MapGround, wide: boolean, reached: boolean) {
  const { left, right, base, top, foot, node } = ground;
  if (!reached) return svg`<path class="near" d=${ridgeOf(ground, 0.4, 3, randomOf(2)).body}></path>`;
  const u = Math.max(8, unitOf(ground, wide));
  const x = wide ? node.x : (left + right) / 2;
  const roof = base - 1.75 * u;
  const teeth = 5;
  const step = (right - left) / teeth;
  const saw = Array.from({ length: teeth }, () => `v${-0.6 * u}l${step} ${0.6 * u}`).join("");
  const chimney = (at: number, height: number) => `M${at} ${roof}v${-height}h${0.32 * u}v${height}Z`;
  return svg`<path class="far" d=${chimney(left + step * 0.5, (roof - top) * 0.55) + chimney(left + step * 1.1, (roof - top) * 0.4) + chimney(right - step * 0.9, (roof - top) * 0.5)}></path>
    <path class="hall" d=${`M${left} ${foot}V${roof}${saw}V${foot}Z`}></path>
    <path class="bay" d=${`M${x - 2.1 * u} ${base - 0.2 * u}v${-1.3 * u}h${4.2 * u}v${1.3 * u}Z`}></path>
    ${[-1.4, 0, 1.4].map((share) => {
      const at = x + share * u;
      const chin = base - 0.2 * u;
      return svg`<path class="helm" d=${`M${at - 0.5 * u} ${chin}V${chin - 0.6 * u}Q${at} ${chin - 1.5 * u} ${at + 0.5 * u} ${chin - 0.6 * u}V${chin}Z`}></path>
        <path class="mask" d=${`M${at - 0.32 * u} ${chin}V${chin - 0.5 * u}H${at + 0.32 * u}V${chin}Z`}></path>
        <path class="eyes" d=${`M${at - 0.25 * u} ${chin - 0.4 * u}h${0.18 * u}v${0.1 * u}h${-0.18 * u}ZM${at + 0.07 * u} ${chin - 0.4 * u}h${0.18 * u}v${0.1 * u}h${-0.18 * u}Z`}></path>`;
    })}
    <path class="rail" d=${`M${left} ${base - 0.2 * u}H${right}`}></path>`;
}

/** The school on its hill, every window lit. */
function mansion(ground: MapGround, wide: boolean, reached: boolean) {
  const { left, right, base, top, foot, node } = ground;
  const lawn = base - (base - top) * 0.2;
  const hill = `M${left} ${foot}V${lawn + 14}Q${(left + right) / 2} ${lawn - 22} ${right} ${lawn + 14}V${foot}Z`;
  const random = randomOf(17);
  const trees = Array.from({ length: 9 }, (_, index) => {
    const at = left + ((right - left) * (index + 0.5)) / 9;
    const r = (wide ? 26 : 16) * (0.7 + random() * 0.6);
    return svg`<circle class="tree" cx=${at} cy=${lawn - r * 0.5} r=${r}></circle>`;
  });
  if (!reached) return svg`${trees}<path class="lawn night" d=${hill}></path>`;
  const x = wide ? node.x : (left + right) / 2;
  const u = wide ? Math.min((right - left) / 4.4, (lawn - node.y + node.r) / 2.1) : (base - top) / 3;
  const wall = lawn - 1.5 * u;
  const gable = (at: number, half: number, from: number, rise: number) =>
    `M${x + (at - half) * u} ${lawn}V${from}l${half * u} ${-rise * u}l${half * u} ${rise * u}V${lawn}Z`;
  const panes = [-1.7, -1.35, -0.75, 0.6, 1.2, 1.55].flatMap((share) =>
    [0.3, 0.9].map((up) => `M${x + share * u} ${lawn - up * u}h${0.17 * u}v${-0.32 * u}h${-0.17 * u}Z`),
  );
  // On a wide map the middle gable is a tower, so the school's sign stands clear of the porthole.
  const tower = wide ? Math.min(wall - 0.12 * u, node.y - node.r - 0.1 * u) : wall - 0.12 * u;
  const crest = { x, y: tower - 0.22 * u, r: 0.22 * u };
  const arm = crest.r * 0.7;
  return svg`${trees}
    <path class="chimney" d=${[-1.1, 0.95].map((share) => `M${x + share * u} ${wall}v${-0.85 * u}h${0.2 * u}v${0.85 * u}Z`).join("")}></path>
    <path class="roof" d=${`M${x - 2.1 * u} ${wall}l${0.4 * u} ${-0.5 * u}h${3.4 * u}l${0.4 * u} ${0.5 * u}Z`}></path>
    <path class="brick" d=${`M${x - 2 * u} ${lawn}V${wall}h${4 * u}V${lawn}Z`}></path>
    <path class="brick lit" d=${gable(-1.5, 0.45, wall, 0.62) + gable(1.5, 0.45, wall, 0.62) + gable(0, 0.6, tower, 0.85)}></path>
    <path class="panes" d=${panes.join("")}></path>
    <circle class="crest" cx=${crest.x} cy=${crest.y} r=${crest.r}></circle>
    <path class="crest" d=${`M${crest.x - arm} ${crest.y - arm}l${arm * 2} ${arm * 2}M${crest.x + arm} ${crest.y - arm}l${-arm * 2} ${arm * 2}`}></path>
    <path class="lawn night" d=${hill}></path>`;
}

/** Orbit: stars, and once the team is up there the Earth below Magneto's rock. */
function orbit(ground: MapGround, wide: boolean, reached: boolean) {
  const { left, right, base, top, foot, node } = ground;
  const random = randomOf(23);
  const [from, over] = [wide ? left + (right - left) * 0.2 : left, wide ? 0 : top + (base - top) * 0.12];
  const stars = Array.from({ length: 46 }, (_, index) => {
    const [x, y] = [from + random() * (right - from), over + random() * (base - over)];
    return svg`<circle class=${`star t${index % 3}`} cx=${x} cy=${y} r=${0.7 + random() * 1.4}></circle>`;
  });
  const sky = wide
    ? nothing
    : svg`<rect class="void" x=${left} y=${over} width=${right - left} height=${foot - over}></rect>`;
  if (!reached) return svg`${sky}${stars}`;
  const u = wide ? Math.min((base - node.y - node.r - 66) / 3.4, (right - left) / 3.6) : (base - top) / 4;
  const x = wide ? node.x : (left + right) / 2;
  const y = wide ? base - 1.9 * u : base - 1.6 * u;
  const globe = (right - left) * (wide ? 1.5 : 1.1);
  return svg`${sky}${stars}
    <circle class="air" cx=${wide ? right : x} cy=${base + globe - 0.75 * u} r=${globe + 9}></circle>
    <circle class="earth" cx=${wide ? right : x} cy=${base + globe - 0.75 * u} r=${globe}></circle>
    ${[1.5, 1.85].map((share, index) => svg`<ellipse class=${`field t${index}`} cx=${x} cy=${y} rx=${share * u} ry=${share * 0.62 * u}></ellipse>`)}
    <path class="keep" d=${`M${x - 0.75 * u} ${y - 0.3 * u}L${x - 0.5 * u} ${y - 0.95 * u}L${x - 0.25 * u} ${y - 0.7 * u}L${x + 0.05 * u} ${y - 1.5 * u}L${x + 0.3 * u} ${y - 0.7 * u}L${x + 0.6 * u} ${y - 0.9 * u}L${x + 0.8 * u} ${y - 0.25 * u}Z`}></path>
    <path class="asteroid" d=${`M${x - 1.2 * u} ${y - 0.1 * u}L${x - 0.8 * u} ${y - 0.45 * u}L${x + 0.7 * u} ${y - 0.4 * u}L${x + 1.2 * u} ${y}L${x + 0.85 * u} ${y + 0.4 * u}L${x + 0.2 * u} ${y + 0.85 * u}L${x - 0.35 * u} ${y + 0.6 * u}L${x - 0.95 * u} ${y + 0.45 * u}Z`}></path>
    <path class="panes" d=${[-0.5, -0.2, 0.1, 0.4].map((share) => `M${x + share * u} ${y - 0.55 * u}h${0.1 * u}v${0.1 * u}h${-0.1 * u}Z`).join("")}></path>`;
}

/**
 * From a sunset in Washington, through the smoke the Sentinels leave, down to where they are made, home to the school and out
 * into the dark above the Earth. What a place really is only shows once the team is there: before that there are roofs,
 * hills, trees and stars.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const [mall, hunt, works, school, sky] = groundsOf(layout);
  if (!mall || !hunt || !works || !school || !sky) return svg``;
  const wide = layout.shape === "wide";
  const reached = (index: number): boolean => places[index]?.look !== "sealed";
  // A wide map's factory takes its full stretch, up to where the school's hill starts.
  const half = layout.width * 0.105;
  const hall = wide ? { ...works, left: works.node.x - half, right: works.node.x + half } : works;
  const parts = [
    capitol(mall, wide),
    streets(hunt, wide, reached(1)),
    factory(hall, wide, reached(2)),
    mansion(wide ? { ...school, left: hall.right } : school, wide, reached(3)),
    orbit(sky, wide, reached(4)),
  ];
  // The sky is behind everything on a wide map; a tall one comes nearer down the page.
  return svg`${wide ? [parts[4], ...parts.slice(0, 4)] : parts}`;
};

const styles = css`
  :host([setting="mutant-america"]) {
    --space: #0a0c18;
    --route: #ffe14d;
    --flame: #59c8ff;
  }
  :host([setting="mutant-america"]) .stage {
    background: linear-gradient(95deg, #ffb45c 0%, #e8693f 17%, #7f3158 35%, #27526b 54%, #27407e 71%, #070918 85%);
  }
  :host([setting="mutant-america"]) .stage.tall {
    background: linear-gradient(180deg, #ffb45c 0%, #e8693f 18%, #7f3158 36%, #27526b 56%, #27407e 76%, #070918 90%);
  }
  .mutant-america .marble {
    fill: #fff0d4;
    stroke: #7a3a2a;
    stroke-width: 2;
  }
  .mutant-america .marble.dim {
    fill: #f0cfa4;
  }
  .mutant-america .columns {
    stroke: #b3714c;
    stroke-width: 3;
  }
  .mutant-america .flag {
    fill: #c8324a;
    stroke: #7a3a2a;
    stroke-width: 2;
  }
  .mutant-america .lawn {
    fill: #7a3a2a;
  }
  .mutant-america .lawn.night {
    fill: #122a3d;
  }
  .mutant-america .far {
    fill: #5e2347;
  }
  .mutant-america .near {
    fill: #2c1230;
  }
  .mutant-america .sentinel,
  .mutant-america .helm {
    fill: #7a3f9e;
    stroke: #1d0b26;
    stroke-width: 2.5;
  }
  .mutant-america .sentinel.trunk {
    fill: #3d3f8f;
  }
  .mutant-america .sentinel.limb {
    fill: #5a3488;
  }
  .mutant-america .mask {
    fill: #aeb7d6;
  }
  .mutant-america .eyes {
    fill: #ff2f3f;
  }
  .mutant-america .core {
    fill: #ffb02e;
    animation: mutant-pulse 2.4s ease-in-out infinite;
  }
  .mutant-america .scan {
    fill: #ff5f8f;
    opacity: 0.28;
    transform-box: fill-box;
  }
  .mutant-america .scan.left {
    transform-origin: 100% 0;
    animation: mutant-scan 5s ease-in-out infinite alternate;
  }
  .mutant-america .scan.right {
    transform-origin: 0 0;
    animation: mutant-scan 6s ease-in-out infinite alternate-reverse;
  }
  .mutant-america .hall {
    fill: #153445;
  }
  .mutant-america .bay {
    fill: #59c8d8;
  }
  .mutant-america .rail {
    stroke: #0a1c27;
    stroke-width: 6;
  }
  .mutant-america .tree {
    fill: #1b3d4c;
  }
  .mutant-america .brick {
    fill: #8c3a34;
    stroke: #2b0f14;
    stroke-width: 2;
  }
  .mutant-america .brick.lit {
    fill: #b04e3f;
  }
  .mutant-america .roof,
  .mutant-america .chimney {
    fill: #3a1d2e;
  }
  .mutant-america .crest {
    fill: none;
    stroke: #ffe14d;
    stroke-width: 4;
  }
  .mutant-america .void {
    fill: #070918;
  }
  .mutant-america .star {
    fill: #fff6df;
    animation: mutant-twinkle 4s ease-in-out var(--from, 0s) infinite;
  }
  .mutant-america .t1 {
    --from: 0.9s;
  }
  .mutant-america .t2 {
    --from: 1.8s;
  }
  .mutant-america .air {
    fill: #7fd8ff;
    opacity: 0.45;
  }
  .mutant-america .earth {
    fill: #1f6fb8;
  }
  .mutant-america .field {
    fill: none;
    stroke: #ff4fa0;
    stroke-width: 3;
    animation: mutant-pulse 2.8s ease-in-out var(--from, 0s) infinite;
  }
  .mutant-america .asteroid {
    fill: #6b5a68;
    stroke: #1d1420;
    stroke-width: 2.5;
  }
  .mutant-america .keep {
    fill: #a83a6a;
    stroke: #1d1420;
    stroke-width: 2.5;
  }
  :host([setting="mutant-america"]) .flame {
    background: linear-gradient(90deg, transparent, var(--flame) 50%, #ffffff);
  }
  @keyframes mutant-pulse {
    50% {
      opacity: 0.35;
    }
  }
  @keyframes mutant-scan {
    to {
      transform: rotate(-16deg);
    }
  }
  @keyframes mutant-twinkle {
    50% {
      opacity: 0.3;
    }
  }
`;

export const mutantAmerica: MapSettingArt = { draw, styles };
