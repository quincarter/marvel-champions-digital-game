import { css, svg } from "lit";
import { groundsOf, randomOf, skylineOf, type MapGround } from "../../../../view/campaign-map-scenery.js";
import type { MapSettingArt } from "./setting.js";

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
const draw: MapSettingArt["draw"] = (layout) => {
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
    <rect class="dots" width=${width} height=${height} fill="url(#dots)" mask="url(#low)"></rect>
    <circle class="moonlight" cx=${moon.x} cy=${moon.y} r=${moon.r * 1.7}></circle>
    <circle class="moon" cx=${moon.x} cy=${moon.y} r=${moon.r}></circle>
    ${groundsOf(layout).map((ground, index) => blocks(ground, 21 + index * 4))}`;
};

const styles = css`
  :host([setting="new-york"]) {
    --space: #100a24;
    --route: #ffffff;
    --flame: #7fe3ff;
  }
  :host([setting="new-york"]) .stage {
    background: linear-gradient(180deg, #17104a 0%, #4a1d7c 38%, #c2356d 72%, #ff8a4c 100%);
  }
  :host([setting="new-york"]) .stage.tall {
    background: linear-gradient(180deg, #17104a 0%, #4a1d7c 40%, #8f2a75 100%);
  }
  .new-york .moon {
    fill: #fff1c9;
  }
  .new-york .moonlight {
    fill: #fff1c9;
    opacity: 0.16;
  }
  .new-york .dots {
    opacity: 0.4;
  }
  .new-york pattern circle {
    fill: #ff5f8f;
  }
  .new-york .far {
    fill: #43267a;
  }
  .new-york .middle {
    fill: #2a1a5c;
  }
  .new-york .near {
    fill: #150d33;
  }
  :host([setting="new-york"]) .trail {
    stroke-width: 7;
  }
  :host([setting="new-york"]) .flown {
    stroke-width: 3;
  }
  /* The line they swing on, up out of sight, in place of an engine. */
  :host([setting="new-york"]) .flame {
    position: absolute;
    left: 50%;
    bottom: 60%;
    z-index: -1;
    width: 3px;
    height: calc(var(--face) * 2.4);
    margin: 0;
    background: linear-gradient(0deg, #ffffff 40%, transparent);
    clip-path: none;
  }
  /* On a tall map a caption is just above them. */
  :host([setting="new-york"]) .tall .flame {
    height: calc(var(--face) * 1.1);
  }
  :host([setting="new-york"]) .ship {
    position: relative;
    transform-origin: 50% calc(var(--face) * -2.2);
  }
  :host([setting="new-york"]:not([still])) .ship {
    animation: new-york-swing 3s ease-in-out infinite alternate;
  }
  :host([setting="new-york"]:not([still])) .flame {
    animation: none;
  }
  @keyframes new-york-swing {
    from {
      transform: rotate(-5deg);
    }
    to {
      transform: rotate(5deg);
    }
  }
`;

export const newYork: MapSettingArt = { draw, styles };
