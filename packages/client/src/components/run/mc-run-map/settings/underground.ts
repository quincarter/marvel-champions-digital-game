import { css, nothing, svg } from "lit";
import { framesOf, randomOf, type MapFrame } from "../../../../view/campaign-map-scenery.js";
import { starsIn, type MapSettingArt } from "./setting.js";

const box = (left: number, top: number, right: number, base: number): string =>
  `M${left} ${top}H${right}V${base}H${left}Z`;

/** The roof and the floor of a room round a place: under the turf and inside the stage when the ground is cut open. */
const roomOf = ({ y, r, floor }: MapFrame, wide: boolean, surface: number): readonly [number, number] =>
  wide ? [Math.max(y - r * 1.12, surface + r * 0.16), Math.min(y + r * 1.75, floor - 6)] : [y - r * 1.38, y + r * 1.75];

/** The Morlocks' tunnels: a brick vault with its lamps, its water and whoever is watching from the dark. */
function tunnels(frame: MapFrame, wide: boolean, surface: number) {
  const { left, right, x, r } = frame;
  const [roof, floor] = roomOf(frame, wide, surface);
  const end = right - r * 0.5;
  const mouth = (floor - roof) * 0.3;
  const vault = `M${left - 20} ${roof}H${end - mouth}Q${end} ${roof} ${end} ${roof + mouth}V${floor}H${left - 20}Z`;
  const bays = wide ? 8 : 5;
  const step = (end - left) / bays;
  const ribs = Array.from({ length: bays - 1 }, (_, at) => at + 1)
    .map((at) => `M${left + at * step} ${floor}V${roof}`)
    .join("");
  const lamps = (wide ? [0.5, 3.4, 5.2, 6.7] : [0.5, 2.5, 4.4]).map((at) => left + at * step);
  const random = randomOf(31);
  const eyes = Array.from({ length: 6 }, (_, at) => {
    const [ex, ey] = [left + (at + 0.3 + random() * 0.4) * ((end - left) / 6), floor - r * (0.45 + random() * 0.5)];
    return svg`<path class=${`watcher t${at % 3}`} d=${`M${ex} ${ey}h${r * 0.07}v${r * 0.05}h${-r * 0.07}ZM${ex + r * 0.14} ${ey}h${r * 0.07}v${r * 0.05}h${-r * 0.07}Z`}></path>`;
  });
  // The way up: the manhole X-Force climbs out of.
  const hatch = end - mouth - r * 0.55;
  const rungs = Array.from(
    { length: 12 },
    (_, at) => `M${hatch - r * 0.14} ${surface + ((floor - surface) * (at + 0.5)) / 12}h${r * 0.28}`,
  );
  return svg`<path class="vault" d=${vault}></path><path class="ribs" d=${ribs}></path>
    ${lamps.map((lx) => svg`<path class="lamplight" d=${`M${lx} ${roof + r * 0.12}L${lx + r * 0.75} ${floor}H${lx - r * 0.75}Z`}></path><circle class="lamp" cx=${lx} cy=${roof + r * 0.12} r=${r * 0.09}></circle>`)}
    ${eyes}
    ${
      wide
        ? svg`<path class="vault shaft" d=${box(hatch - r * 0.24, surface, hatch + r * 0.24, roof + 2)}></path>
            <path class="ladder" d=${`M${hatch - r * 0.14} ${surface}V${floor}M${hatch + r * 0.14} ${surface}V${floor}${rungs.join("")}`}></path>`
        : nothing
    }
    <path class="water" d=${box(left, floor - r * 0.2, end, floor)}></path>
    <path class="ripple" d=${`M${left + 6} ${floor - r * 0.12}H${end - 6}`}></path>
    ${wide ? nothing : svg`<path class="pipe" d=${`M${x + r * 1.1} ${roof}V${floor - r * 0.6}`}></path>`}`;
}

/** The construction site: a crane with its load over a frame of girders. */
function yard({ left, from, x, y, r }: MapFrame, surface: number) {
  const mast = x - r * 1.62;
  const top = Math.max(from + 8, y - r * 1.5);
  const tip = Math.max(left - r, 4, mast - r * 1.5);
  const bays = Math.max(3, Math.round((surface - top) / (r * 0.34)));
  const bay = (surface - top) / bays;
  const brace = Array.from({ length: bays }, (_, at) => {
    const [a, b] = at % 2 === 0 ? [-1, 1] : [1, -1];
    return `M${mast + a! * r * 0.09} ${surface - at * bay}L${mast + b! * r * 0.09} ${surface - (at + 1) * bay}`;
  }).join("");
  const hook = tip + r * 0.42;
  const deck = (surface - y + r) / 3;
  const frame =
    [0, 1, 2, 3].map((at) => `M${x - r * 1.3 + at * r * 0.72} ${surface}V${y - r * 0.55 + (at % 2) * deck}`).join("") +
    [1, 2].map((at) => `M${x - r * 1.45} ${surface - at * deck}H${x + r * 1.05}`).join("");
  return svg`<path class="girders" d=${frame}></path>
    <path class="crane" d=${`M${mast - r * 0.09} ${surface}V${top}M${mast + r * 0.09} ${surface}V${top}${brace}M${tip} ${top + r * 0.16}H${mast + r * 0.6}M${tip} ${top + r * 0.16}L${mast} ${top - r * 0.02}L${mast + r * 0.6} ${top + r * 0.16}`}></path>
    <path class="counter" d=${box(mast + r * 0.38, top + r * 0.12, mast + r * 0.66, top + r * 0.42)}></path>
    <g class="load"><path class="cable" d=${`M${hook} ${top + r * 0.16}v${r * 0.62}l${-r * 0.24} ${r * 0.2}M${hook} ${top + r * 0.78}l${r * 0.24} ${r * 0.2}`}></path>
      <path class="beam" d=${box(hook - r * 0.36, top + r * 0.98, hook + r * 0.36, top + r * 1.1)}></path></g>`;
}

/** The State Home for Foundlings: a tidy front, one light on, and its door off the hinges. */
function home({ from, x, y, r }: MapFrame, surface: number) {
  const half = r * 1.72;
  const eaves = y - r * 0.32;
  const peak = Math.max(from + 4, y - r * 1.42);
  const pane = (at: number, row: number) => {
    const [px, py] = [x + at * r - r * 0.12, eaves + r * (0.24 + row * 0.56)];
    return py + r * 0.34 < surface ? box(px, py, px + r * 0.24, py + r * 0.34) : "";
  };
  const columns = [-1.5, -1.12, 1.12, 1.5];
  return svg`<path class="slates" d=${`M${x - half - r * 0.12} ${eaves}L${x - half + r * 0.4} ${eaves - r * 0.5}H${x + half - r * 0.4}L${x + half + r * 0.12} ${eaves}Z`}></path>
    <path class="slates stack" d=${box(x + r * 1.02, eaves - r * 0.92, x + r * 1.24, eaves - r * 0.4) + box(x - r * 1.24, eaves - r * 0.92, x - r * 1.02, eaves - r * 0.4)}></path>
    <path class="home" d=${box(x - half, eaves, x + half, surface)}></path>
    <path class="home gable" d=${`M${x - r * 0.78} ${surface}V${eaves}L${x} ${peak}L${x + r * 0.78} ${eaves}V${surface}Z`}></path>
    <circle class="round" cx=${x} cy=${(eaves + peak * 2) / 3 + r * 0.12} r=${r * 0.15}></circle>
    <path class="blind" d=${columns.map((at) => pane(at, 0) + pane(at, 1)).join("")}></path>
    <path class="panes flicker" d=${pane(1.12, 0)}></path>
    <path class="hole" d=${`M${x - r * 0.42} ${surface}l${r * 0.06} ${-r * 0.5}l${r * 0.2} ${-r * 0.16}l${r * 0.2} ${r * 0.08}l${r * 0.24} ${-r * 0.04}l${r * 0.14} ${r * 0.3}l${r * 0.02} ${r * 0.32}Z`}></path>
    ${[-0.7, 0.1, 0.75].map((at, index) => svg`<circle class=${`dust t${index}`} cx=${x + at * r} cy=${surface - r * 0.1} r=${r * 0.24}></circle>`)}`;
}

/** Sinister's laboratory under the home, its tanks, and the lift that goes down to it. */
function lab(frame: MapFrame, wide: boolean, surface: number) {
  const { left, right, x, r } = frame;
  const room = { left: wide ? left : 10, right: wide ? right - r * 0.55 : right - 10 };
  const [roof, floor] = roomOf(frame, wide, surface);
  const shaft = room.left + r * 0.42;
  // Tanks along the wall, clear of the lift and of the porthole.
  const from = wide ? shaft + r * 0.6 : x - r * 1.9;
  const spots = Array.from({ length: 12 }, (_, at) => (from - x) / r + at * 0.52).filter(
    (at) => x + at * r < room.right - r * 0.25 && (!wide || Math.abs(at) > 1.2),
  );
  const tanks = spots.map((at, index) => {
    const [tx, half, lid] = [x + at * r, r * 0.17, roof + r * 0.42];
    const foot = floor - r * 0.4;
    return svg`<path class="tank" d=${`M${tx - half} ${foot}V${lid}Q${tx} ${lid - half * 1.4} ${tx + half} ${lid}V${foot}Z`}></path>
      <path class="cap" d=${box(tx - half * 1.3, foot, tx + half * 1.3, foot + r * 0.2) + box(tx - half * 0.5, roof, tx + half * 0.5, lid - half * 0.6)}></path>
      ${[0, 1, 2].map((turn) => svg`<circle class="bubble" style=${`--from: ${-(turn * 1.3 + index * 0.55)}s; --rise: ${lid - foot + half}px`} cx=${tx + (turn - 1) * half * 0.45} cy=${foot - half * 0.4} r=${r * 0.035 * (1 + turn * 0.3)}></circle>`)}`;
  });
  const depth = floor - r * 0.62 - surface;
  return svg`${wide ? svg`<path class="well" d=${box(shaft - r * 0.2, surface, shaft + r * 0.2, roof + 4)}></path>` : nothing}
    <path class="lab" d=${box(room.left, roof, room.right, floor)}></path>
    <path class="tiles" d=${`M${room.left} ${floor - r * 0.2}H${room.right}`}></path>
    ${tanks}
    ${wide ? svg`<path class="rope" d=${`M${shaft} ${surface}V${floor - r * 0.6}`}></path><path class="lift" style=${`--down: ${depth}px`} d=${box(shaft - r * 0.17, surface, shaft + r * 0.17, surface + r * 0.42)}></path>` : nothing}`;
}

/** Stryfe's own time: the ground torn away to a far future, his stronghold in it. */
function rift({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean) {
  const random = randomOf(7);
  const edge = left + r * 0.55;
  const teeth = 9;
  const torn = Array.from(
    { length: teeth + 1 },
    (_, at) => `L${edge + (at % 2 ? 1 : -1) * r * (0.1 + random() * 0.24)} ${floor - ((floor - from) * at) / teeth}`,
  );
  const tear = wide ? `M${right} ${floor}${torn.join("")}V${from}H${right}Z` : box(left, from, right, floor);
  const u = wide ? Math.min((floor - y - r) / 2.6, (right - edge) / 4) : r * 0.95;
  const spire = (at: number, tall: number, half: number) =>
    `M${x + (at - half) * u} ${floor}L${x + (at - half * 0.7) * u} ${floor - tall * u * 0.72}L${x + at * u} ${floor - tall * u}L${x + (at + half * 0.7) * u} ${floor - tall * u * 0.72}L${x + (at + half) * u} ${floor}Z`;
  const rings = wide ? [1.28, 1.5, 1.74] : [1, 1.35, 1.7];
  return svg`<path class="rift" d=${tear}></path>
    ${rings.map((share, at) => svg`<ellipse class=${`ring t${at}`} cx=${x} cy=${y} rx=${share * r} ry=${share * r * (wide ? 1 : 0.8)}></ellipse>`)}
    <path class="hold back" d=${spire(-1.35, 1.7, 0.32) + spire(1.35, 1.8, 0.32) + spire(-0.7, 2.1, 0.3) + spire(0.75, 2, 0.3)}></path>
    <path class="hold" d=${spire(0, 2.3, 0.5) + spire(-1, 1.25, 0.42) + spire(1.05, 1.3, 0.42)}></path>
    <path class="slits" d=${[-1, 0, 1.05].map((at) => box(x + (at - 0.05) * u, floor - u * 0.95, x + (at + 0.05) * u, floor - u * 0.45)).join("")}></path>`;
}

/**
 * NeXt Evolution (#1688): the ground cut open. The Morlocks' tunnels and Sinister's laboratory are down in it, the construction
 * site and the orphanage stand on it, and past the last of it is the portal Stryfe left through. A place not reached yet is
 * only earth and night sky.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const frames = framesOf(layout);
  const [deep, site, orphans, cellar, future] = frames;
  if (!deep || !site || !orphans || !cellar || !future) return svg``;
  const { width, height } = layout;
  const wide = layout.shape === "wide";
  const reached = (index: number): boolean => places[index]?.look !== "sealed";
  const random = randomOf(12);
  const earth = (top: number, base: number) => {
    const seams = [0.3, 0.55, 0.8].map((share) => {
      const at = top + (base - top) * share;
      return `M0 ${at}Q${width * 0.25} ${at - 12} ${width * 0.5} ${at + 5}T${width} ${at - 4}`;
    });
    const stones = Array.from(
      { length: 16 },
      () =>
        svg`<circle class="pebble" cx=${random() * width} cy=${top + 10 + random() * (base - top - 14)} r=${1.5 + random() * 4}></circle>`,
    );
    return svg`<path class="earth" d=${box(0, top, width, base)}></path><path class="seam" d=${seams.join("")}></path>${stones}<path class="turf" d=${`M0 ${top}H${width}`}></path>`;
  };
  if (wide) {
    const surface = height * 0.5;
    return svg`${starsIn({ left: 0, right: width, top: 0, base: surface }, 41, 60)}
      ${reached(1) ? yard(site, surface) : nothing}${reached(2) ? home(orphans, surface) : nothing}
      ${earth(surface, height)}${tunnels({ ...deep, right: site.x + site.r * 1.9 }, wide, surface)}
      ${reached(3) ? lab({ ...cellar, left: orphans.x - orphans.r * 0.5 }, wide, surface) : nothing}${reached(4) ? rift(future, wide) : nothing}`;
  }
  const night = (frame: MapFrame, seed: number) =>
    svg`<path class="night" d=${box(0, frame.from, width, frame.floor)}></path>${starsIn({ left: 0, right: width, top: frame.from, base: frame.floor }, seed, 18)}`;
  return svg`${earth(deep.from, deep.floor)}${tunnels(deep, wide, deep.from)}
    ${night(site, 41)}${reached(1) ? yard(site, site.floor) : nothing}
    ${night(orphans, 42)}${reached(2) ? home(orphans, orphans.floor) : nothing}
    ${earth(cellar.from, cellar.floor)}${reached(3) ? lab(cellar, wide, cellar.from) : nothing}
    ${night(future, 43)}${reached(4) ? rift(future, wide) : nothing}`;
};

const styles = css`
  :host([setting="underground"]) {
    --space: #0b0f1c;
    --route: #ffd23c;
    --flame: #ffb52e;
  }
  :host([setting="underground"]) .stage {
    background: linear-gradient(180deg, #101a3c 0%, #24406f 32%, #4a6a8f 50%, #2a1c16 50%);
  }
  .underground .night {
    fill: #1a2c56;
  }
  .underground .earth {
    fill: #38261d;
  }
  .underground .seam {
    fill: none;
    stroke: #4b3427;
    stroke-width: 5;
  }
  .underground .pebble {
    fill: #573d2d;
  }
  .underground .turf {
    stroke: #6d8a4a;
    stroke-width: 7;
  }
  .underground .vault {
    fill: #16232b;
    stroke: #9a5a3c;
    stroke-width: 9;
    stroke-dasharray: 17 3;
  }
  .underground .shaft {
    stroke-width: 5;
  }
  .underground .ribs {
    stroke: #24363f;
    stroke-width: 9;
  }
  .underground .lamp {
    fill: #ffe39a;
  }
  .underground .lamplight {
    fill: #ffd98a;
    opacity: 0.13;
    animation: under-lamplight 5s steps(1) infinite;
  }
  .underground .watcher {
    fill: #d8ff7a;
    animation: under-blink 5s steps(1) var(--from, 0s) infinite;
  }
  .underground .ladder {
    fill: none;
    stroke: #8b98a0;
    stroke-width: 3;
  }
  .underground .water {
    fill: #2f7a72;
  }
  .underground .ripple {
    stroke: #9be8d6;
    stroke-width: 2;
    stroke-dasharray: 26 34;
    animation: under-flow 4s linear infinite;
  }
  .underground .pipe {
    stroke: #6b7a80;
    stroke-width: 7;
  }
  .underground .girders {
    fill: none;
    stroke: #b4532e;
    stroke-width: 7;
  }
  .underground .crane {
    fill: none;
    stroke: #ffc02e;
    stroke-width: 3.5;
  }
  .underground .counter {
    fill: #55606c;
  }
  .underground .load {
    transform-box: fill-box;
    transform-origin: 50% 0;
    animation: under-swing 5s ease-in-out infinite alternate;
  }
  .underground .cable {
    fill: none;
    stroke: #d5dde6;
    stroke-width: 2;
  }
  .underground .beam {
    fill: #d8683a;
    stroke: #2a120b;
    stroke-width: 2;
  }
  .underground .slates {
    fill: #2c2a3d;
    stroke: #12101d;
    stroke-width: 2;
  }
  .underground .home {
    fill: #b9a184;
    stroke: #2d2018;
    stroke-width: 2.5;
  }
  .underground .home.gable {
    fill: #d2bb9b;
  }
  .underground .blind {
    fill: #2b3450;
    stroke: #f3e6cf;
    stroke-width: 2;
  }
  .underground .round {
    fill: #2b3450;
    stroke: #f3e6cf;
    stroke-width: 3;
  }
  .underground .hole {
    fill: #1a0d0a;
    stroke: #ff8a2e;
    stroke-width: 3;
  }
  .underground .dust {
    fill: #ffb25e;
    opacity: 0.4;
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: under-billow 4s ease-in-out var(--from, 0s) infinite;
  }
  .underground .well {
    fill: #0f1a14;
    stroke: #5b6b66;
    stroke-width: 4;
  }
  .underground .lab {
    fill: #1f6b3a;
    stroke: #8d9b98;
    stroke-width: 7;
  }
  .underground .tiles {
    stroke: #123f25;
    stroke-width: 8;
  }
  .underground .tank {
    fill: #7dff6a;
    fill-opacity: 0.55;
    stroke: #d6ffc9;
    stroke-width: 2.5;
  }
  .underground .cap {
    fill: #55636a;
    stroke: #14211c;
    stroke-width: 2;
  }
  .underground .bubble {
    fill: #f0ffe9;
    animation: under-rise 4s linear var(--from) infinite;
  }
  .underground .rope {
    stroke: #aebab5;
    stroke-width: 2;
  }
  .underground .lift {
    fill: #ffe39a;
    stroke: #14211c;
    stroke-width: 2.5;
    animation: under-lift 9s ease-in-out infinite alternate;
  }
  .underground .rift {
    fill: #6b1a7a;
    stroke: #ff7af0;
    stroke-width: 5;
  }
  .underground .ring {
    fill: none;
    stroke: #ff6fe6;
    stroke-width: 5;
    stroke-dasharray: 46 16;
    animation: under-warp 3.2s ease-in-out var(--from, 0s) infinite;
    transform-box: fill-box;
    transform-origin: center;
  }
  .underground .hold {
    fill: #59607a;
    stroke: #160a20;
    stroke-width: 2.5;
  }
  .underground .hold.back {
    fill: #3c2f5c;
  }
  .underground .slits {
    fill: #ff9af2;
  }
  @keyframes under-lamplight {
    46% {
      opacity: 0.13;
    }
    48% {
      opacity: 0.03;
    }
    51% {
      opacity: 0.13;
    }
  }
  @keyframes under-blink {
    70% {
      opacity: 0;
    }
    76% {
      opacity: 1;
    }
  }
  @keyframes under-flow {
    to {
      stroke-dashoffset: -60;
    }
  }
  @keyframes under-swing {
    from {
      transform: rotate(-5deg);
    }
    to {
      transform: rotate(5deg);
    }
  }
  @keyframes under-billow {
    50% {
      transform: scale(1.35);
      opacity: 0.2;
    }
  }
  @keyframes under-rise {
    to {
      transform: translateY(var(--rise));
    }
  }
  @keyframes under-lift {
    15% {
      transform: none;
    }
    85%,
    100% {
      transform: translateY(var(--down));
    }
  }
  @keyframes under-warp {
    50% {
      transform: scale(1.07) rotate(14deg);
      opacity: 0.5;
    }
  }
`;

export const underground: MapSettingArt = { draw, styles };
