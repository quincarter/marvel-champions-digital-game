import { html, svg, type SVGTemplateResult, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import "../../mc-button/mc-button.js";
import type { AchievementListToast, AchievementMotionToast, AchievementToast } from "../mc-toast.types.js";
import type { Say } from "./panels.js";

const px = (n: number): string => `${n}px`;
const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** An ink trophy filling a badge of radius 1 at the origin: bowl, two handles, stem and foot. */
function trophy(r: number): SVGTemplateResult {
  const handle = Math.max(2 / r, 0.06);
  return svg`<g fill="var(--mc-fill-ink-on-hue)" stroke="none">
    <polygon points="-0.32,-0.36 0.32,-0.36 0.32,-0.08 0.22,0.08 0.08,0.16 -0.08,0.16 -0.22,0.08 -0.32,-0.08" />
    <rect x="-0.05" y="0.15" width="0.1" height="0.12" />
    <rect x="-0.2" y="0.26" width="0.4" height="0.1" />
  </g>
  <g fill="none" stroke="var(--mc-line-ink-on-hue)" stroke-width=${handle}>
    <path d="M-0.32 -0.11A0.11 0.11 0 0 1 -0.32 -0.33" />
    <path d="M0.32 -0.33A0.11 0.11 0 0 1 0.32 -0.11" />
  </g>`;
}

/** The note the music badge draws, in a 24-unit box centred on the origin. */
const NOTE = svg`<g fill="var(--mc-fill-ink-on-hue)" transform="translate(-12 -12)">
  <ellipse cx="7" cy="18" rx="3.5" ry="2.6" /><ellipse cx="17" cy="16" rx="3.5" ry="2.6" />
  <path d="M9.6 17V6.2L19.4 4v12h-2V7.6l-5.8 1.2V17z" />
</g>`;

/** A five-pointed star's corners around the origin, in units of the badge's radius. */
const STAR = Array.from({ length: 10 }, (_, index) => {
  const radius = index % 2 === 0 ? 0.62 : 0.27;
  const angle = -Math.PI / 2 + (index * Math.PI) / 5;
  return `${Math.cos(angle) * radius},${Math.sin(angle) * radius}`;
}).join(" ");

export function achievementTemplate(toast: AchievementToast): TemplateResult {
  const { box, bar, badge, badgeScale, open } = toast;
  const radius = badge.r * badgeScale;
  const textAlpha = clamp01((open - 0.8) / 0.2);
  const words = (top: number) => ({ top: px(top - box.y), opacity: String(textAlpha) });
  const textWidth = box.x + box.width - toast.textX - (box.width - (toast.rightX - box.x));
  return html`<svg class="art" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" aria-hidden="true">
      ${
        open > 0
          ? svg`<rect x=${bar.x} y=${bar.y} width=${bar.width} height=${bar.height} rx=${bar.height / 2}
              fill="var(--mc-fill-ink)" />
            <rect x=${bar.x + 1} y=${bar.y + 1} width=${bar.width - 2} height=${bar.height - 2}
              rx=${bar.height / 2 - 1} fill="none" stroke="var(--mc-line-caution)" stroke-width="2" />`
          : null
      }
      ${
        radius > 0.5
          ? svg`<circle cx=${badge.cx} cy=${badge.cy} r=${radius} fill="var(--mc-fill-caution)" />
            <circle cx=${badge.cx} cy=${badge.cy} r=${radius - 1.5} fill="none" stroke="var(--mc-line-ink-on-hue)"
              stroke-width="3" />
            <g transform="translate(${badge.cx} ${badge.cy}) scale(${radius})">
              ${
                toast.badgeKind === "trophy"
                  ? trophy(radius)
                  : toast.badgeKind === "music"
                    ? svg`<g transform="scale(${1.1 / 24})">${NOTE}</g>`
                    : svg`<polygon points=${STAR} fill="var(--mc-fill-ink)" />`
              }
            </g>`
          : null
      }
    </svg>
    ${
      toast.monogram && radius > 4 && toast.badgeKind === "trophy"
        ? html`<div
            class="monogram"
            style=${styleMap({
              left: px(toast.monogram.cx - box.x),
              top: px(toast.monogram.cy - box.y),
              "font-size": px(toast.monogram.size),
              transform: `translate(-50%, -50%) scale(${badgeScale})`,
            })}
          >
            MC
          </div>`
        : null
    }
    <div
      class="a-heading"
      style=${styleMap({
        ...words(toast.headingY),
        left: px(toast.textX - box.x),
        "font-size": px(toast.labelSize),
        "max-width": px(Math.max(40, textWidth - 60)),
      })}
    >
      ${toast.heading}
    </div>
    <div
      class="a-title"
      style=${styleMap({
        ...words(toast.titleY),
        left: px(toast.textX - box.x),
        "font-size": px(toast.titleSize),
        "max-width": px(textWidth),
      })}
    >
      ${toast.title}
    </div>
    <div
      class="a-reward"
      style=${styleMap({
        ...words(toast.headingY),
        right: px(box.x + box.width - toast.rightX),
        "font-size": px(toast.labelSize),
      })}
    >
      ${toast.reward}
    </div>`;
}

/** The panel of a stack on its way to or from its list, with the screen dimming in step. */
export function achievementMotionTemplate(toast: AchievementMotionToast): TemplateResult {
  const { panel, dim } = toast;
  return html`<div class="dim" style=${styleMap({ opacity: String(0.6 * dim) })}></div>
    <div
      class="motion-panel"
      style=${styleMap({ left: px(panel.x), top: px(panel.y), width: px(panel.width), height: px(panel.height) })}
    ></div>`;
}

/** An opened stack: every line, with Collapse and Dismiss. */
export function achievementListTemplate(toast: AchievementListToast, say: Say): TemplateResult {
  const at = (b: { x: number; y: number; width: number; height: number }) => ({
    left: px(b.x),
    top: px(b.y),
    width: px(b.width),
    height: px(b.height),
  });
  return html`<div class="dim list-dim" data-tap="scrim" style=${styleMap({ opacity: "0.6" })}></div>
    <div class="list-panel" style=${styleMap(at(toast.panel))}></div>
    <div class="list-heading" style=${styleMap(at(toast.heading.box))}>${toast.heading.text}</div>
    ${toast.rows.map(
      (row) =>
        html`<div class="list-row" style=${styleMap(at(row.box))}>
          <span class="row-title">${row.title}</span><span class="row-detail">${row.detail}</span>
        </div>`,
    )}
    ${toast.more ? html`<div class="list-more" style=${styleMap(at(toast.more.box))}>${toast.more.text}</div>` : null}
    <mc-button
      class="control"
      kind="secondary"
      plain
      .label=${toast.collapse.label}
      style=${styleMap(at(toast.collapse.box))}
      @mc-press=${() => say("collapse")}
    ></mc-button>
    <mc-button
      class="control"
      kind="primary"
      plain
      .label=${toast.dismiss.label}
      style=${styleMap(at(toast.dismiss.box))}
      @mc-press=${() => say("dismiss")}
    ></mc-button>`;
}
