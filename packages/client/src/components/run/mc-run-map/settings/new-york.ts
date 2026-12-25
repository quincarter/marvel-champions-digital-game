import { svg } from "lit";
import { groundsOf, randomOf, skylineOf, type MapGround } from "../../../../view/campaign-map-scenery.js";
import type { MapScenery } from "./setting.js";

/** A water tower on a roof. */
const tank = (x: number, y: number, size: number): string =>
  `M${x} ${y}l${size * 0.12} ${-size * 0.5}h${size * 0.76}l${size * 0.12} ${size * 0.5}h${-size * 0.12}l${-size * 0.08} ${-size * 0.4}h${-size * 0.6}l${-size * 0.08} ${size * 0.4}Z` +
  `M${x + size * 0.05} ${y - size * 0.5}v${-size * 0.6}l${size * 0.45} ${-size * 0.3}l${size * 0.45} ${size * 0.3}v${size * 0.6}Z`;

function blocks(ground: MapGround, seed: number) {
  const random = randomOf(seed);
  const block = Math.min(74, Math.max(38, (ground.right - ground.left) / 5));
  const far = skylineOf(ground, 1.02, block * 0.62, random);
  const middle = skylineOf(ground, 0.72, block * 0.85, random);
  const near = skylineOf(ground, 0.4, block * 1.25, random);
  const tanks = near.roofs
    .filter((_, index) => index % 3 === 1)
    .map(({ x, y, width }) => tank(x + width * 0.3, y, block * 0.42));
  return svg`<path class="far" d=${far.body}></path><path class="panes dim" d=${far.windows[0]}></path>
    <path class="middle" d=${middle.body}></path><path class="panes" d=${middle.windows[0]}></path>
    <path class="panes flicker" d=${middle.windows[1]}></path>
    <path class="near" d=${near.body + tanks.join("")}></path><path class="panes" d=${near.windows[0]}></path>
    <path class="panes flicker late" d=${near.windows[1]}></path>`;
}

/** One night over New York: a halftone sky, a big moon, and roof behind roof with the windows going on and off. */
export const newYork: MapScenery = (layout) => {
  const { width, height, shape } = layout;
  const wide = shape === "wide";
  const moon = wide ? { x: width * 0.5, y: height * 0.24, r: height * 0.2 } : { x: width * 0.74, y: 74, r: 54 };
  return svg`<defs>
      <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <circle cx="4.5" cy="4.5" r="2.1"></circle>
      </pattern>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0"></stop>
        <stop offset="1" stop-color="#fff"></stop>
      </linearGradient>
      <mask id="low"><rect width=${width} height=${height} fill="url(#fade)"></rect></mask>
    </defs>
    <circle class="moonlight" cx=${moon.x} cy=${moon.y} r=${moon.r * 1.7}></circle>
    <circle class="moon" cx=${moon.x} cy=${moon.y} r=${moon.r}></circle>
    <rect class="dots" width=${width} height=${height} fill="url(#dots)" mask="url(#low)"></rect>
    ${groundsOf(layout).map((ground, index) => blocks(ground, 21 + index * 4))}`;
};
