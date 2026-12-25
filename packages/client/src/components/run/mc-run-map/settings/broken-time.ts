import { css, nothing, svg } from "lit";
import { framesOf, randomOf, ridgeOf, type MapFrame, type MapGround } from "../../../../view/campaign-map-scenery.js";
import { starsIn, type MapSettingArt } from "./setting.js";

const box = (left: number, top: number, right: number, base: number): string =>
  `M${left} ${top}H${right}V${base}H${left}Z`;

/** Xavier's school in the wrong year: burned out, still burning, its founder's grave in front. */
function institute({ from, floor, x, y, r }: MapFrame, wide: boolean) {
  const u = Math.max(8, wide ? Math.min((floor - y - r - 40) / 2.3, r * 0.95) : (floor - from) / 3.3);
  const base = floor - u * 0.3;
  const wall = `M${x - 1.75 * u} ${base}V${base - 1.25 * u}l${0.3 * u} ${-0.24 * u}l${0.2 * u} ${0.2 * u}l${0.32 * u} ${-0.62 * u}l${0.36 * u} ${0.44 * u}l${0.26 * u} ${-0.16 * u}l${0.2 * u} ${0.42 * u}l${0.42 * u} ${-0.2 * u}l${0.3 * u} ${-0.5 * u}l${0.34 * u} ${0.5 * u}l${0.3 * u} ${-0.08 * u}l${0.2 * u} ${0.4 * u}V${base}Z`;
  const flame = (at: number, foot: number, tall: number, turn: number) => {
    const [fx, fy, h, w] = [x + at * u, base - foot * u, tall * u, tall * u * 0.34];
    const shape = (share: number) =>
      `M${fx - w * share} ${fy}Q${fx - w * 1.3 * share} ${fy - h * 0.5 * share} ${fx - w * 0.1 * share} ${fy - h * share}Q${fx + w * 0.15 * share} ${fy - h * 0.62 * share} ${fx + w * 0.55 * share} ${fy - h * 0.72 * share}Q${fx + w * 1.2 * share} ${fy - h * 0.3 * share} ${fx + w * share} ${fy}Z`;
    return svg`<g class=${`fire t${turn}`}><path class="blaze" d=${shape(1)}></path><path class="blaze core" d=${shape(0.55)}></path></g>`;
  };
  return svg`${flame(-1.15, 1.05, 1.1, 0)}${flame(0.15, 0.95, 1, 1)}${flame(1.15, 1.05, 1.15, 2)}
    <path class="ruin" d=${wall}></path>
    <path class="embers" d=${[-1.4, -0.75, 0.62, 1.25].map((at) => box(x + at * u, base - 0.82 * u, x + (at + 0.26) * u, base - 0.4 * u)).join("")}></path>
    <path class="grave" d=${`M${x - 0.34 * u} ${floor}V${base - 0.42 * u}Q${x} ${base - 0.86 * u} ${x + 0.34 * u} ${base - 0.42 * u}V${floor}Z`}></path>
    <circle class="cross" cx=${x} cy=${base - 0.24 * u} r=${0.18 * u}></circle>
    <path class="cross" d=${`M${x - 0.13 * u} ${base - 0.37 * u}l${0.26 * u} ${0.26 * u}M${x + 0.13 * u} ${base - 0.37 * u}l${-0.26 * u} ${0.26 * u}`}></path>
    ${flame(-1.75, 0, 0.7, 1)}${flame(1.7, 0, 0.8, 0)}`;
}

/** The X-Men's headquarters: a hall cut into the rock, its lamps lit, and the wall the Horsemen came through. */
function hideout({ left, right, floor, x, y, r }: MapFrame) {
  const top = y - r * 1.42;
  const half = Math.min(r * 2, (right - left) / 2);
  const rock = `M${x - half} ${floor}L${x - half * 0.86} ${y - r * 0.2}L${x - half * 0.6} ${top + r * 0.3}L${x - half * 0.2} ${top}L${x + half * 0.28} ${top + r * 0.16}L${x + half * 0.62} ${top + r * 0.34}L${x + half * 0.9} ${y}L${x + half} ${floor}Z`;
  const arch = (at: number, foot: number) => {
    const [ax, ay, w] = [x + at * r, y + foot * r, r * 0.15];
    return `M${ax - w} ${ay}v${-r * 0.38}a${w} ${w} 0 0 1 ${2 * w} 0v${r * 0.38}Z`;
  };
  return svg`<path class="hideout" d=${rock}></path>
    <path class="facet" d=${`M${x - half * 0.2} ${top}L${x - half * 0.36} ${y}L${x - half * 0.7} ${floor}H${x - half}L${x - half * 0.86} ${y - r * 0.2}L${x - half * 0.6} ${top + r * 0.3}Z`}></path>
    <path class="lamps" d=${arch(-1.32, 0.42) + arch(1.32, 0.42) + arch(-1.42, 1.2) + arch(1.42, 1.2)}></path>
    <path class="breach" d=${`M${x + half * 0.28} ${top + r * 0.16}l${-r * 0.1} ${r * 0.32}l${r * 0.2} ${r * 0.14}l${-r * 0.12} ${r * 0.4}l${r * 0.26} ${r * 0.24}`}></path>`;
}

/** Apocalypse's citadel: a horned tower grown over old New York, its eye sweeping the ruins. */
function citadel({ from, floor, x, y, r }: MapFrame) {
  const top = Math.max(from + 4, y - r * 1.95);
  const h = floor - top;
  const horn = (way: number) =>
    `M${x + way * r * 0.5} ${floor - h * 0.3}Q${x + way * r * 1.75} ${floor - h * 0.5} ${x + way * r * 1.28} ${top + h * 0.12}Q${x + way * r * 2.15} ${floor - h * 0.42} ${x + way * r * 1.15} ${floor}H${x}Z`;
  const root = (way: number, reach: number) =>
    `M${x + way * r * 0.6} ${floor - h * 0.16}Q${x + way * r * reach * 0.8} ${floor - h * 0.22} ${x + way * r * reach} ${floor}`;
  return svg`<circle class="moon" cx=${x + r * 0.7} cy=${y - r * 0.35} r=${r * 1.45}></circle>
    <path class="sweep" d=${`M${x} ${top + r * 0.34}l${-r * 4.2} ${h * 0.62}l${r * 1.1} ${h * 0.2}Z`}></path>
    <path class="citadel horn" d=${horn(-1) + horn(1)}></path>
    <path class="citadel" d=${`M${x - r * 1.05} ${floor}Q${x - r * 0.62} ${floor - h * 0.5} ${x - r * 0.3} ${top + r * 0.42}L${x} ${top}L${x + r * 0.3} ${top + r * 0.42}Q${x + r * 0.62} ${floor - h * 0.5} ${x + r * 1.05} ${floor}Z`}></path>
    <path class="roots" d=${root(-1, 1.5) + root(1, 1.5) + root(-1, 1.95) + root(1, 1.95)}></path>
    <circle class="eye" cx=${x} cy=${top + r * 0.34} r=${r * 0.11}></circle>
    <path class="slits" d=${[-0.55, -0.2, 0.2, 0.55].map((at) => box(x + at * r - r * 0.04, floor - h * 0.17, x + at * r + r * 0.04, floor - h * 0.07)).join("")}></path>`;
}

/** Dark Beast's machine: a clock with no hands, open on the way back. */
function clock({ floor, x, y, r }: MapFrame, wide: boolean) {
  const rim = r * (wide ? 1.42 : 1.15);
  const ticks = Array.from({ length: 12 }, (_, at) => {
    const angle = (at * Math.PI) / 6;
    const [cx, cy] = [Math.cos(angle), Math.sin(angle)];
    return `M${x + cx * rim * 1.05} ${y + cy * rim * 1.05}L${x + cx * rim * 1.22} ${y + cy * rim * 1.22}`;
  }).join("");
  const bolt = (way: number) =>
    `M${x + way * rim * 1.2} ${y - r * 0.4}l${way * r * 0.24} ${r * 0.24}l${-way * r * 0.12} ${r * 0.08}l${way * r * 0.26} ${r * 0.36}`;
  return svg`<path class="frame" d=${`M${x - rim * 1.35} ${floor}L${x - rim * 0.95} ${y + rim * 0.7}H${x + rim * 0.95}L${x + rim * 1.35} ${floor}Z`}></path>
    <circle class="clock" cx=${x} cy=${y} r=${rim * 1.14}></circle>
    <circle class="vortex" cx=${x} cy=${y} r=${rim * 0.98}></circle>
    <path class="ticks" d=${ticks}></path>
    <circle class="swirl" cx=${x} cy=${y} r=${rim * 0.82}></circle>
    <circle class="swirl back" cx=${x} cy=${y} r=${rim * 0.55}></circle>
    <path class="bolt" d=${bolt(-1)}></path><path class="bolt late" d=${bolt(1)}></path>`;
}

/** Cairo, years ago: a piece of broad daylight broken into the dark, and the pyramid he sleeps under. */
function cairo({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean) {
  const edge = left + r * 0.7;
  const height = floor - from;
  const day = wide
    ? `M${right} ${from}H${edge + r * 0.5}L${edge - r * 0.1} ${from + height * 0.22}L${edge + r * 0.3} ${from + height * 0.4}L${edge - r * 0.35} ${from + height * 0.63}L${edge + r * 0.05} ${from + height * 0.8}L${edge - r * 0.2} ${floor}H${right}Z`
    : box(left, from, right, floor);
  const start = wide ? edge - r * 0.2 : left;
  const u = wide ? Math.min((floor - y - r - 44) / 1.7, (right - edge) / 3.1) : height / 1.75;
  const sand = floor - height * (wide ? 0.07 : 0.16);
  const px = wide ? x + r * 0.1 : x;
  const pyramid = (at: number, size: number) => {
    const [cx, w, h] = [px + at * u, size * 1.25 * u, size * 1.2 * u];
    return svg`<path class="pyramid" d=${`M${cx - w} ${sand}L${cx} ${sand - h}L${cx + w} ${sand}Z`}></path>
      <path class="pyramid shade" d=${`M${cx} ${sand - h}L${cx + w} ${sand}H${cx + w * 0.22}Z`}></path>`;
  };
  const shards = wide
    ? [
        [-0.55, 0.1, 0.2],
        [-0.35, 0.31, 0.15],
        [-1.15, 0.2, 0.13],
      ].map(([at, share, size], index) => {
        const [sx, sy, s] = [edge + at! * r, from + share! * height, size! * r];
        return svg`<path class=${`shard t${index % 3}`} d=${`M${sx} ${sy - s}l${s * 0.8} ${s * 0.7}l${-s * 0.5} ${s * 1.1}l${-s * 0.7} ${-s * 0.8}Z`}></path>`;
      })
    : nothing;
  return svg`${shards}<clipPath id="day"><path d=${day}></path></clipPath><path class="day" d=${day}></path>
    <g clip-path="url(#day)">
    <circle class="sun halo" cx=${x + r * 0.55} cy=${y - r * 0.55} r=${r * (wide ? 1.75 : 0.8)}></circle>
    <circle class="sun" cx=${x + r * 0.55} cy=${y - r * 0.55} r=${r * (wide ? 1.25 : 0.5)}></circle>
    </g>
    ${pyramid(1.15, 0.5)}${pyramid(0, 1)}
    <path class="dune" d=${`M${start} ${floor}V${sand + 4}Q${(start + right) / 2} ${sand - height * 0.05} ${right} ${sand + 6}V${floor}Z`}></path>`;
}

/**
 * Age of Apocalypse (#1688): the time that should not be. A burning school, a hall in the rock and a horned citadel under one
 * red sky, the machine beneath them, and past the break the day in Cairo that can undo it all. Until the crew gets there a
 * place is only rubble.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const frames = framesOf(layout);
  const [school, hall, tower, machine, egypt] = frames;
  if (!school || !hall || !tower || !machine || !egypt) return svg``;
  const { width, height } = layout;
  const wide = layout.shape === "wide";
  const reached = (index: number): boolean => places[index]?.look !== "sealed";
  const rubble = (
    frame: Pick<MapFrame, "left" | "right" | "from" | "floor">,
    reach: number,
    peaks: number,
    seed: number,
  ) =>
    ridgeOf(
      { left: frame.left, right: frame.right, base: frame.floor, top: frame.from, foot: frame.floor } as MapGround,
      reach,
      peaks,
      randomOf(seed),
    ).body;
  if (wide) {
    const all = { left: 0, right: width, from: 0, floor: height };
    const random = randomOf(5);
    const ash = Array.from(
      { length: 26 },
      (_, at) =>
        svg`<circle class=${`ash t${at % 3}`} cx=${random() * width * 0.8} cy=${random() * height} r=${1 + random() * 2}></circle>`,
    );
    return svg`${starsIn({ left: machine.left, right: width, top: 0, base: height * 0.7 }, 9, 34)}
      <path class="rubble far" d=${rubble(all, 0.42, 14, 3)}></path>
      ${reached(2) ? citadel(tower) : nothing}${reached(1) ? hideout(hall) : nothing}
      <path class="rubble" d=${rubble(all, 0.2, 19, 8)}></path>
      ${reached(3) ? clock(machine, wide) : nothing}${institute(school, wide)}
      ${reached(4) ? cairo(egypt, wide) : nothing}${ash}`;
  }
  const strip = (frame: MapFrame, index: number, art: unknown) =>
    svg`<path class=${`strip s${index}`} d=${box(0, frame.from, width, frame.floor)}></path>
      <path class="rubble far" d=${rubble(frame, 0.5, 6, index + 3)}></path>${art}`;
  return svg`${strip(school, 0, institute(school, wide))}
    ${strip(hall, 1, reached(1) ? hideout(hall) : nothing)}
    ${strip(tower, 2, reached(2) ? citadel(tower) : nothing)}
    ${strip(machine, 3, reached(3) ? clock(machine, wide) : nothing)}
    ${strip(egypt, 4, reached(4) ? cairo(egypt, wide) : nothing)}`;
};

const styles = css`
  :host([setting="broken-time"]) {
    --space: #14060c;
    --route: #7fe9ff;
    --flame: #59d8ff;
  }
  :host([setting="broken-time"]) .stage {
    background: linear-gradient(100deg, #ff9a3c 0%, #d9432c 20%, #8a1d2e 42%, #3c1230 60%, #0c1c3a 78%, #0a1024 100%);
  }
  :host([setting="broken-time"]) .stage.tall {
    background: #14060c;
  }
  .broken-time .strip.s0 {
    fill: #e0602f;
  }
  .broken-time .strip.s1 {
    fill: #a92c30;
  }
  .broken-time .strip.s2 {
    fill: #6d1833;
  }
  .broken-time .strip.s3 {
    fill: #10264a;
  }
  .broken-time .strip.s4 {
    fill: #0a1024;
  }
  .broken-time .rubble {
    fill: #1c0a12;
  }
  .broken-time .rubble.far {
    fill: #3f1220;
    opacity: 0.75;
  }
  .broken-time .ash {
    fill: #ffcf8a;
    animation: broken-ash 7s linear var(--from, 0s) infinite;
  }
  .broken-time .ruin {
    fill: #4a1d1c;
    stroke: #17070a;
    stroke-width: 3;
  }
  .broken-time .embers {
    fill: #ffb52e;
    stroke: #17070a;
    stroke-width: 2;
    animation: map-flicker 4s steps(1) infinite;
  }
  .broken-time .fire {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: broken-burn 0.9s ease-in-out var(--from, 0s) infinite alternate;
  }
  .broken-time .blaze {
    fill: #ff7a1e;
    stroke: #7a1a10;
    stroke-width: 2;
  }
  .broken-time .blaze.core {
    fill: #ffe25a;
    stroke: none;
  }
  .broken-time .grave {
    fill: #b8b3bd;
    stroke: #17070a;
    stroke-width: 3;
  }
  .broken-time .cross {
    fill: none;
    stroke: #4d4756;
    stroke-width: 3;
  }
  .broken-time .hideout {
    fill: #6d6672;
    stroke: #17070a;
    stroke-width: 3;
  }
  .broken-time .facet {
    fill: #4c4655;
  }
  .broken-time .lamps {
    fill: #ffd98a;
    stroke: #241a24;
    stroke-width: 3;
  }
  .broken-time .breach {
    fill: none;
    stroke: #17070a;
    stroke-width: 5;
    stroke-linejoin: bevel;
  }
  .broken-time .moon {
    fill: #f0d9c4;
    opacity: 0.55;
  }
  .broken-time .sweep {
    fill: #7dffce;
    opacity: 0.22;
    transform-box: fill-box;
    transform-origin: 100% 0;
    animation: broken-sweep 6s ease-in-out infinite alternate;
  }
  .broken-time .citadel {
    fill: #1f7a68;
    stroke: #06201d;
    stroke-width: 3;
  }
  .broken-time .citadel.horn {
    fill: #12564c;
  }
  .broken-time .roots {
    fill: none;
    stroke: #2fa38a;
    stroke-width: 5;
  }
  .broken-time .eye {
    fill: #eafff4;
    stroke: #06201d;
    stroke-width: 2;
  }
  .broken-time .slits {
    fill: #a8ffd9;
  }
  .broken-time .frame {
    fill: #2e5a63;
    stroke: #06131f;
    stroke-width: 3;
  }
  .broken-time .clock {
    fill: #3f7d86;
    stroke: #06131f;
    stroke-width: 3;
  }
  .broken-time .vortex {
    fill: #0f5fc4;
  }
  .broken-time .ticks {
    stroke: #d9fbff;
    stroke-width: 4;
  }
  .broken-time .swirl {
    fill: none;
    stroke: #8ff0ff;
    stroke-width: 7;
    stroke-dasharray: 70 38;
    transform-box: fill-box;
    transform-origin: center;
    animation: broken-turn 9s linear infinite;
  }
  .broken-time .swirl.back {
    animation-direction: reverse;
  }
  .broken-time .bolt {
    fill: none;
    stroke: #d9fbff;
    stroke-width: 3;
    animation: map-flicker 1.7s steps(1) infinite;
  }
  .broken-time .bolt.late {
    animation-duration: 2.3s;
  }
  .broken-time .day {
    fill: #4fb4ea;
    stroke: #f4fdff;
    stroke-width: 5;
  }
  .broken-time .shard {
    fill: #8fd6f5;
    stroke: #f4fdff;
    stroke-width: 2;
    animation: broken-drift 5s ease-in-out var(--from, 0s) infinite alternate;
  }
  .broken-time .sun {
    fill: #fff0a8;
  }
  .broken-time .sun.halo {
    opacity: 0.35;
    transform-box: fill-box;
    transform-origin: center;
    animation: broken-shine 5s ease-in-out infinite;
  }
  .broken-time .pyramid {
    fill: #f0b04a;
    stroke: #6a3a12;
    stroke-width: 2.5;
  }
  .broken-time .pyramid.shade {
    fill: #b9732a;
  }
  .broken-time .dune {
    fill: #e8c27a;
  }
  @keyframes broken-ash {
    from {
      transform: translate(0, 30px);
      opacity: 0;
    }
    30% {
      opacity: 0.9;
    }
    to {
      transform: translate(40px, -90px);
      opacity: 0;
    }
  }
  @keyframes broken-burn {
    from {
      transform: scale(0.94, 0.88);
    }
    to {
      transform: scale(1.04, 1.12) skewX(-4deg);
    }
  }
  @keyframes broken-sweep {
    from {
      transform: rotate(-7deg);
    }
    to {
      transform: rotate(9deg);
    }
  }
  @keyframes broken-turn {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes broken-drift {
    to {
      transform: translate(-7px, -12px) rotate(9deg);
    }
  }
  @keyframes broken-shine {
    50% {
      transform: scale(1.09);
    }
  }
`;

export const brokenTime: MapSettingArt = { draw, styles };
