import { css, nothing, svg } from "lit";
import { framesOf, randomOf, type MapFrame } from "../../../../view/campaign-map-scenery.js";
import { boxPath as box, type MapSettingArt } from "./setting.js";

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Place extends Point {
  readonly r: number;
}

/** The Mojo-seum: a packed arena, and the sand in the middle of it. */
function arena({ left, right, from, floor, x, y, r }: MapFrame, wide: boolean) {
  const k = Math.max(2, wide ? Math.min(r * 1.05, (floor - y - r - 40) / 1.5) : (floor - from) / 2);
  const cy = floor - k * 0.72;
  const random = randomOf(21);
  const tiers = [
    [2.05, 1.05],
    [1.72, 0.84],
    [1.4, 0.63],
  ] as const;
  const fans = Array.from({ length: 84 }, (_, at) => {
    const angle = Math.PI * (0.98 + random() * 1.04);
    const reach = 1.32 + random() * 0.62;
    const [fx, fy] = [x + Math.cos(angle) * reach * k, cy + Math.sin(angle) * reach * k * 0.5];
    return svg`<circle class=${`fan c${at % 4} t${at % 3}`} cx=${fx} cy=${fy} r=${k * 0.055}></circle>`;
  });
  // The wall behind it, arch over arch.
  const top = wide ? y - r * 0.5 : from + k * 0.16;
  const [rows, bay] = [wide ? 3 : 1, k * 0.46];
  const tall = (cy - k * 0.5 - top) / rows;
  const arches = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: Math.ceil((right - left) / bay) }, (__, at) => {
      const [ax, foot, w] = [left + (at + 0.5) * bay, top + (row + 0.92) * tall, bay * 0.28];
      return `M${ax - w} ${foot}V${foot - tall * 0.6 + w}a${w} ${w} 0 0 1 ${2 * w} 0V${foot}Z`;
    }).join(""),
  ).join("");
  const gate = `M${x - k * 0.2} ${cy - k * 0.24}v${-k * 0.2}a${k * 0.2} ${k * 0.2} 0 0 1 ${k * 0.4} 0v${k * 0.2}Z`;
  return svg`<path class="stands" d=${box(left, top, right, floor)}></path><path class="arches" d=${arches}></path>
    ${tiers.map(([rx, ry], at) => svg`<ellipse class=${`tier r${at}`} cx=${x} cy=${cy} rx=${rx * k} ry=${ry * k * 0.62}></ellipse>`)}
    ${fans}<ellipse class="sand" cx=${x} cy=${cy} rx=${k * 1.12} ry=${k * 0.32}></ellipse><path class="gate" d=${gate}></path>
    ${[-1.55, 1.55].map((at, index) => svg`<path class=${`sign t${index}`} d=${`M${x + at * k} ${cy - k * 0.3}v${-k * 0.42}m${-k * 0.22} 0h${k * 0.44}v${-k * 0.28}h${-k * 0.44}Z`}></path>`)}`;
}

/** The set Spiral left: a saloon, a haunted gate and a spaceship, all front and no back, with a camera still turning. */
function flats({ left, right, from, floor, x: middle, y, r }: MapFrame, wide: boolean, own: Place, next?: Place) {
  // Above her porthole on a wide map, on a scaffold; on a tall one beside it, and raised over the next.
  const over = y - r - 14;
  const s = wide ? Math.max(0.1, Math.min((right - left) / 540, (over - 22) / 190)) : (floor - from) / 330;
  const stage = wide
    ? over
    : Math.min(floor - (floor - from) * 0.3, Math.max(from + 156 * s, next ? next.y - next.r * 0.97 : floor));
  const x = wide ? middle : Math.max(162 * s, own.x - own.r - 164 * s);
  const half = wide ? 240 * s : 168 * s;
  const at = (cx: number, art: unknown) => svg`<g transform=${`translate(${cx} ${stage}) scale(${s})`}>${art}</g>`;
  const saloon = svg`<path class="wood" d="M-78 0V-128H-62V-150H52V-128H68V0Z"></path>
    <path class="plank" d="M-78 -100H68M-78 -72H68M-62 -128H52"></path>
    <path class="dark" d="M-24 0V-58H22V0Z"></path><path class="swing" d="M-24 -10V-46H-3V-10ZM1 -10V-46H22V-10Z"></path>
    <path class="glass" d="M-64 -24V-58H-36V-24ZM34 -24V-58H58V-24Z"></path>`;
  const gate = svg`<path class="rock" d="M-70 0V-120L-56 -150L-42 -120V-108Q0 -190 42 -108V-120L56 -150L70 -120V0H36V-70Q0 -136 -36 -70V0Z"></path>
    <path class="gloom" d="M-36 0V-70Q0 -136 36 -70V0Z"></path><circle class="full-moon" cx="8" cy="-68" r="15"></circle>`;
  const ship = svg`<path class="hull" d="M-72 0V-118Q-72 -142 -48 -142H48Q72 -142 72 -118V0Z"></path>
    <path class="void" d="M-56 -46V-112Q-56 -126 -42 -126H42Q56 -126 56 -112V-46Z"></path>
    <circle class="planet" cx="20" cy="-86" r="19"></circle>
    <path class="keys" d="M-56 -30H-30M-22 -30H0M8 -30H30M38 -30H56M-56 -14H-14M-4 -14H56"></path>`;
  const camera = (cx: number, way: number) => svg`<g transform=${`translate(${cx} ${floor}) scale(${s * way} ${s})`}>
      <path class="dolly" d="M-34 -6L0 -70L34 -6M0 -70V-6"></path>
      <g class="crane"><path class="arm" d="M-64 -50L78 -112"></path><path class="camera" d="M66 -140H118V-104H66ZM118 -130L136 -140V-104L118 -114Z"></path>
      <circle class="rec" cx="76" cy="-130" r="6"></circle></g></g>`;
  return svg`<g class="flats">
    ${wide ? svg`${at(x - 160 * s, saloon)}${at(x, gate)}${at(x + 160 * s, ship)}` : svg`${at(x - 84 * s, saloon)}${at(x + 84 * s, ship)}`}
    ${wide ? svg`<path class="scaffold" d=${[-1, -0.62, 0.62, 1].map((way) => `M${x + way * (half - 8)} ${stage}V${floor}`).join("") + [-1, 1].map((way) => `M${x + way * (half - 8)} ${stage}L${x + way * half * 0.62} ${floor}M${x + way * half * 0.62} ${stage}L${x + way * (half - 8)} ${floor}`).join("")}></path>` : nothing}
    <path class="riser" d=${box(x - half, stage, x + half, stage + 12 * s)}></path>
    ${wide ? camera(x - half * 0.8, 1) : nothing}</g>`;
}

/** Mojo's own room: rings of screens round him, never all showing the same thing. */
function screens(centre: Point, r: number, reach: number) {
  const random = randomOf(33);
  const ring = (inner: number, outer: number, many: number, turn: number) =>
    Array.from({ length: many }, (_, index) => {
      const [a, b] = [index + turn + 0.05, index + turn + 0.95].map((share) => (share / many) * 2 * Math.PI) as [
        number,
        number,
      ];
      const point = (angle: number, far: number) =>
        `${centre.x + Math.cos(angle) * far} ${centre.y + Math.sin(angle) * far}`;
      const look = Math.floor(random() * 5);
      const live = random() < 0.35 ? " live" : "";
      return svg`<path class=${`screen k${look}${live} t${Math.floor(random() * 3)}`} d=${`M${point(a, inner)}L${point(a, outer)}L${point(b, outer)}L${point(b, inner)}Z`}></path>`;
    });
  const rings = [];
  // Never so thin that a very short map is all rings.
  const step = Math.max(r * 0.52, reach / 8);
  for (let inner = r * 1.14, index = 0; inner < reach; inner += step, index++)
    rings.push(ring(inner, inner + step * 0.88, 11 + index * 4, index * 0.5));
  return svg`<g class="screens">${rings}</g>`;
}

/** The curtain in front of a set the show has not got to. */
function curtain(left: number, right: number, from: number, floor: number) {
  const many = Math.max(6, Math.round((right - left) / 46));
  const fold = (right - left) / many;
  const folds = Array.from({ length: many }, (_, at) =>
    box(left + at * fold, from, left + (at + 0.45) * fold, floor),
  ).join("");
  const hem = floor - Math.min(16, (floor - from) * 0.06);
  return svg`<g class="curtain"><path class="cloth" d=${box(left, from, right, floor)}></path><path class="folds" d=${folds}></path>
    <path class="hem" d=${box(left, hem, right, floor)}></path></g>`;
}

/**
 * MojoMania (#1688): a studio with three sets under one lighting rig. The cameras are live on the ones the team has played or
 * is about to; the curtain is down on the rest.
 */
const draw: MapSettingArt["draw"] = (layout, places) => {
  const { width, height, nodes } = layout;
  const wide = layout.shape === "wide";
  const sets = framesOf(layout).slice(0, 3);
  // Set against set, where a frame would reach into the next.
  const edges = [0, ...nodes.slice(1, 3).map((node, at) => (node.x + nodes[at]!.x) / 2), width];
  return svg`${sets.map((frame, index) => {
    const [left, right] = wide ? [edges[index]!, edges[index + 1]!] : [0, width];
    const { from, floor } = frame;
    const set = { ...frame, left, right };
    if (places[index]?.look === "sealed") return curtain(left, right, from, floor);
    const node = nodes[index]!;
    const art =
      index === 0
        ? arena(set, wide)
        : index === 1
          ? flats(set, wide, node, nodes[index + 1])
          : screens(
              node,
              node.r,
              Math.hypot(Math.max(node.x - left, right - node.x), Math.max(node.y - from, floor - node.y)),
            );
    const lights = [0.2, 0.8].map((share, at) => {
      const x = left + (right - left) * share;
      const long = (floor - from) * 0.82;
      const spread = Math.min(70, long * 0.2);
      return svg`<g transform=${`translate(${x} ${from})`}><g class=${`light t${at + index}`}>
        <path class="beam" d=${`M-6 14L${-spread} ${long}H${spread}L6 14Z`}></path><path class="can" d="M-10 0H10L14 18H-14Z"></path></g></g>`;
    });
    return svg`<clipPath id=${`set-${index}`}><path d=${box(left, from, right, floor)}></path></clipPath>
      <g clip-path=${`url(#set-${index})`}><path class=${`wall w${index}`} d=${box(left, from, right, floor)}></path>
      ${index < 2 && wide ? svg`<path class="boards" d=${box(left, floor - (floor - from) * 0.16, right, floor)}></path>` : nothing}
      ${art}${index < 2 ? lights : nothing}</g>`;
  })}
  ${wide ? svg`<path class="rig" d=${`M0 5H${width}M0 17H${width}` + Array.from({ length: Math.ceil(width / 24) }, (_, at) => `M${at * 24} ${at % 2 ? 5 : 17}L${at * 24 + 24} ${at % 2 ? 17 : 5}`).join("")}></path>` : nothing}
  ${wide ? edges.slice(1, 3).map((x) => svg`<path class="post" d=${box(x - 5, 0, x + 5, height)}></path>`) : nothing}`;
};

const styles = css`
  :host([setting="on-air"]) {
    --space: #0d0820;
    --route: #ff4fc3;
    --flame: #ffd23c;
  }
  :host([setting="on-air"]) .stage {
    background: #0d0820;
  }
  .on-air .wall.w0 {
    fill: #5a2391;
  }
  .on-air .wall.w1 {
    fill: #1f3b8f;
  }
  .on-air .wall.w2 {
    fill: #0b1c3f;
  }
  .on-air .boards {
    fill: #241246;
  }
  .on-air .stands {
    fill: #7a35b0;
    stroke: #1a0a33;
    stroke-width: 3;
  }
  .on-air .arches {
    fill: #ffb84d;
    stroke: #1a0a33;
    stroke-width: 3;
  }
  .on-air .tier {
    stroke: #1a0a33;
    stroke-width: 3;
    fill: #e0503c;
  }
  .on-air .tier.r1 {
    fill: #c23a4d;
  }
  .on-air .tier.r2 {
    fill: #8f2a5c;
  }
  .on-air .sand {
    fill: #f7cf6b;
    stroke: #1a0a33;
    stroke-width: 3;
  }
  .on-air .gate {
    fill: #1a0a33;
  }
  .on-air .fan {
    fill: #8fe36b;
    stroke: #1a0a33;
    stroke-width: 1.2;
    animation: air-cheer 0.7s ease-in-out var(--from, 0s) infinite alternate;
  }
  .on-air .fan.c1 {
    fill: #ffd23c;
  }
  .on-air .fan.c2 {
    fill: #6be8ff;
  }
  .on-air .fan.c3 {
    fill: #ffb3e4;
  }
  .on-air .sign {
    fill: #fff6df;
    stroke: #1a0a33;
    stroke-width: 3;
    animation: air-cheer 0.9s ease-in-out var(--from, 0s) infinite alternate;
  }
  .on-air .flats path,
  .on-air .flats circle {
    stroke-linejoin: round;
  }
  .on-air .wood {
    fill: #d9873c;
    stroke: #2a1408;
    stroke-width: 3;
  }
  .on-air .plank {
    stroke: #8f4f1d;
    stroke-width: 3;
  }
  .on-air .dark {
    fill: #2a1408;
  }
  .on-air .swing {
    fill: #a85a24;
  }
  .on-air .glass {
    fill: #ffe08a;
    stroke: #2a1408;
    stroke-width: 3;
  }
  .on-air .rock {
    fill: #8b8aa8;
    stroke: #14122b;
    stroke-width: 3;
  }
  .on-air .gloom {
    fill: #272a63;
  }
  .on-air .full-moon {
    fill: #f2efcf;
  }
  .on-air .hull {
    fill: #c7d6e8;
    stroke: #0e1a33;
    stroke-width: 3;
  }
  .on-air .void {
    fill: #101a4a;
  }
  .on-air .planet {
    fill: #ff8a5c;
  }
  .on-air .keys {
    stroke: #ff4fc3;
    stroke-width: 9;
    animation: map-flicker 3s steps(1) infinite;
  }
  .on-air .riser {
    fill: #0d0820;
  }
  .on-air .scaffold {
    fill: none;
    stroke: #6b7fc4;
    stroke-width: 4;
  }
  .on-air .dolly,
  .on-air .arm {
    fill: none;
    stroke: #0d0820;
    stroke-width: 8;
  }
  .on-air .arm {
    stroke: #59617f;
  }
  .on-air .camera {
    fill: #2a2f47;
    stroke: #0d0820;
    stroke-width: 3;
  }
  .on-air .crane {
    transform-origin: 0 -70px;
    animation: air-crane 6s ease-in-out infinite alternate;
  }
  .on-air .rec {
    fill: #ff3b30;
    animation: air-blink 1.2s steps(1) infinite;
  }
  .on-air .screen {
    fill: #2fa8d8;
    stroke: #050b1c;
    stroke-width: 2;
  }
  .on-air .screen.live {
    animation: air-screen 4s steps(1) var(--from, 0s) infinite;
  }
  .on-air .screen.k1 {
    fill: #7fe6ff;
  }
  .on-air .screen.k2 {
    fill: #ff5fb8;
  }
  .on-air .screen.k3 {
    fill: #ffd23c;
  }
  .on-air .screen.k4 {
    fill: #1b5f9c;
  }
  .on-air .cloth {
    fill: #b3182f;
  }
  .on-air .folds {
    fill: #7f0d22;
  }
  .on-air .hem {
    fill: #f0b83c;
  }
  .on-air .light {
    animation: air-sweep 4.5s ease-in-out var(--from, 0s) infinite alternate;
  }
  .on-air .beam {
    fill: #fff3b0;
    opacity: 0.24;
  }
  .on-air .can {
    fill: #0d0820;
  }
  .on-air .rig {
    fill: none;
    stroke: #6b6f8f;
    stroke-width: 2.5;
  }
  .on-air .post {
    fill: #0d0820;
  }
  @keyframes air-cheer {
    to {
      transform: translateY(-5px);
    }
  }
  @keyframes air-crane {
    from {
      transform: rotate(6deg);
    }
    to {
      transform: rotate(-10deg);
    }
  }
  @keyframes air-blink {
    50% {
      opacity: 0.15;
    }
  }
  @keyframes air-screen {
    30% {
      opacity: 0.3;
    }
    45% {
      opacity: 0.75;
    }
    55% {
      opacity: 0.45;
    }
  }
  @keyframes air-sweep {
    from {
      transform: rotate(-14deg);
    }
    to {
      transform: rotate(16deg);
    }
  }
`;

export const onAir: MapSettingArt = { draw, styles };
