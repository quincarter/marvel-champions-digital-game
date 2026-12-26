import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { markTemplate } from "../../mc-campaign-mark/mark-template.js";
import { EntranceController } from "../../shared/entrance.controller.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { WebMomentModel, WebMomentNode } from "../../../../view/campaign-moment/moment.types.js";
import { McMomentWebStyles } from "./mc-moment-web.styles.js";

/** The strand's ends and sag, in percent of the picture; the drawn curve and every node on it use the same numbers. */
const LEFT = 6;
const WIDTH = 88;
const TOP = 34;
const SAG = 18;
/** How far the swing dips under its lower end. */
const DIP = 10;

/** Where step `n` of `max` sits on the strand. */
export function webPoint(n: number, max: number): { readonly x: number; readonly y: number } {
  const along = max > 0 ? n / max : 0;
  return { x: LEFT + WIDTH * along, y: TOP + SAG * 4 * along * (1 - along) };
}

const percent = (value: number): string => `${Math.round(value * 100) / 100}%`;
const place = (n: number, max: number) => {
  const { x, y } = webPoint(n, max);
  return styleMap({ left: percent(x), top: percent(y) });
};

/** The stretch of strand between two steps, as points for a polyline. */
function stretch(from: number, to: number, max: number): string {
  const points: string[] = [];
  const parts = 24;
  for (let part = 0; part <= parts; part++) {
    const { x, y } = webPoint(from + ((to - from) * part) / parts, max);
    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return points.join(" ");
}

/** The city under the web, drawn once: a skyline and a few lit windows. */
const SKYLINE =
  "M0 100V82H6V74H12V86H17V66H24V80H29V70H33V63H35V70H40V84H47V72H54V88H59V76H66V60H69V55H70V60H73V78H80V68H87V84H92V73H100V100Z";
const WINDOWS = [
  [8, 79],
  [20, 72],
  [20, 82],
  [31, 76],
  [43, 89],
  [50, 79],
  [62, 82],
  [69, 67],
  [69, 75],
  [83, 74],
  [95, 80],
];
/** The web hung from the two top corners: spokes, and the threads sagging between them. */
const SPOKES = [
  "M0 0L44 6",
  "M0 0L40 26",
  "M0 0L24 46",
  "M0 0L6 60",
  "M100 0L56 6",
  "M100 0L60 26",
  "M100 0L76 46",
  "M100 0L94 60",
];
const THREADS = [
  "M16 2Q11 6 14 9Q7 11 9 17Q3 16 2 21",
  "M30 4Q22 11 27 17Q15 20 17 31Q6 30 4 41",
  "M84 2Q89 6 86 9Q93 11 91 17Q97 16 98 21",
  "M70 4Q78 11 73 17Q85 20 83 31Q94 30 96 41",
];

/**
 * # Campaign moment: the city's web
 * Sinister Motives' reputation track (#1682) as a strand of web strung over the city: a node for every step, the ones
 * that give or cost something numbered, and the run's first hero swinging from the reputation before this issue to the
 * reputation after it, lighting each numbered node crossed. Under it, those nodes in words. The sentence above and the
 * picture's label say it all without the picture. A press, a key or less motion shows the end at once.
 *
 * @element mc-moment-web
 * @prop model - `WebMomentModel`.
 * @attr entering - While the swing plays, set by the entrance.
 */
export class McMomentWeb extends LitElement {
  static override styles = [EntranceStyles, McMomentWebStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: WebMomentModel | null;

  readonly #entrance = new EntranceController(this, { durationMs: 2400 });

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(): void {
    if (this.model) this.#entrance.play(this.model.reducedMotion, this.model.key);
  }

  #picture(m: WebMomentModel) {
    const from = webPoint(m.before, m.max);
    const to = webPoint(m.after, m.max);
    const swing = styleMap({
      "--from-x": percent(from.x),
      "--from-y": percent(from.y),
      "--mid-x": percent((from.x + to.x) / 2),
      "--mid-y": percent(Math.max(from.y, to.y) + (m.after === m.before ? 0 : DIP)),
      "--to-x": percent(to.x),
      "--to-y": percent(to.y),
      "--lean": m.after < m.before ? "-16deg" : "16deg",
    });
    const crossed = m.crossed.map((node) => node.at);
    const rewards = new Map(m.rewards.map((reward) => [reward.at, reward.label]));
    const steps = Array.from({ length: m.max }, (_, index) => index + 1);
    return html`<div class="stage" role="img" aria-label=${m.pictureLabel}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${[...SPOKES, ...THREADS].map((d) => svg`<path class="web" d=${d}></path>`)}
        <path class="city" d=${SKYLINE}></path>
        ${WINDOWS.map(([x, y]) => svg`<rect class="window" x=${x!} y=${y!} width="1.2" height="2.4"></rect>`)}
        <path class="strand" d="M${LEFT} ${TOP}Q50 ${TOP + SAG * 2} ${LEFT + WIDTH} ${TOP}"></path>
        ${
          m.after === m.before
            ? nothing
            : svg`<polyline class="travelled" data-way=${m.after > m.before ? "up" : "down"}
                points=${stretch(m.before, m.after, m.max)}></polyline>`
        }
      </svg>
      ${steps.map((n) => {
        const label = rewards.get(n);
        const lit = crossed.indexOf(n);
        return html`<span
          class="node"
          data-step=${n}
          ?data-reward=${label !== undefined}
          ?data-marked=${n <= m.after}
          ?data-crossed=${lit >= 0}
          style=${place(n, m.max)}
          >${
            label === undefined
              ? nothing
              : html`<span class="pin" style=${styleMap({ "--i": String(Math.max(lit, 0)) })}></span
                  ><span class="number">${label}</span>`
          }</span
        >`;
      })}
      ${m.after === m.before ? nothing : html`<span class="was" style=${place(m.before, m.max)}></span>`}
      <div class="swinger" style=${swing}>
        <span class="thread"></span>
        <span class="hero">
          ${
            m.hero.face
              ? html`<mc-picture-tile .picture=${m.hero.face} .frame=${0}></mc-picture-tile>`
              : html`<span class="initial">${m.hero.name.charAt(0)}</span>`
          }
        </span>
      </div>
    </div>`;
  }

  #node(node: WebMomentNode) {
    return html`<li>
      <h3>${node.title}</h3>
      ${node.effects.map(
        (effect) => html`<p data-tone=${effect.mark.tone}>${markTemplate(effect.mark)} <span>${effect.text}</span></p>`,
      )}
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section aria-labelledby="heading">
      <h2 id="heading">${m.heading.toLocaleUpperCase()}</h2>
      <p class="summary">${m.summary}</p>
      ${this.#picture(m)}
      ${
        m.crossed.length > 0
          ? html`<ul class="crossed mc-enter-rows">
              ${m.crossed.map((node) => this.#node(node))}
            </ul>`
          : nothing
      }
      ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
      <p class="why">${m.why}</p>
    </section>`;
  }
}
