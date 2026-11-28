import { html, svg, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import "../../mc-button/mc-button.js";
import type {
  BackfillToast,
  LineToast,
  NoticeToast,
  PadToast,
  RoomToast,
  ToastActionDetail,
} from "../mc-toast.types.js";

const px = (n: number): string => `${n}px`;

/** Raises the toast's own action; the toast element turns it into `mc-toast-action`. */
export type Say = (action: ToastActionDetail["action"]) => void;

/** A controller outline in paper strokes: body, D-pad and buttons. Slashed through when `off`. */
function controller(off: boolean): TemplateResult {
  const size = 52;
  const w = size;
  const h = size * 0.62;
  const top = (size - h) / 2;
  const dx = w * 0.26;
  const dy = top + h * 0.45;
  const arm = h * 0.14;
  return html`<svg class="controller" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    ${svg`<g fill="none" stroke="var(--mc-line-paper)" stroke-width="2">
      <rect x=${w * 0.04} y=${top} width=${w * 0.92} height=${h} rx=${h * 0.42} />
      <path d="M${dx - arm} ${dy}H${dx + arm}M${dx} ${dy - arm}V${dy + arm}" />
      <circle cx=${w * 0.76} cy=${dy - h * 0.12} r=${h * 0.07} />
      <circle cx=${w * 0.67} cy=${dy + h * 0.08} r=${h * 0.07} />
      <circle cx=${w * 0.55} cy=${top + h * 0.7} r=${h * 0.1} />
    </g>`}
    ${off ? svg`<path d="M2 ${size - 4}L${size - 2} 4" stroke="var(--mc-line-caution)" stroke-width="3" />` : null}
  </svg>`;
}

export function padTemplate(toast: PadToast, say: Say): TemplateResult {
  const { width, height } = toast.box;
  const button = toast.button;
  const right = 14 + (button && !button.stacked ? 106 : 0);
  const area = button
    ? button.stacked
      ? { left: 14, top: height - 14 - 40, width: width - 28, height: 40 }
      : { left: width - 14 - 96, top: (height - 40) / 2, width: 96, height: 40 }
    : null;
  return html`<div class="panel round">
    ${controller(toast.off)}
    <div class="heading" style=${styleMap({ left: px(80), top: px(13), right: px(right) })}>${toast.heading}</div>
    ${
      toast.detail
        ? html`<div class="detail" style=${styleMap({ left: px(80), top: px(31), right: px(right) })}>
            ${toast.detail}
          </div>`
        : null
    }
    ${
      button && area
        ? html`<mc-button
            class="control"
            kind="secondary"
            plain
            .label=${button.label}
            style=${styleMap({
              left: px(area.left),
              top: px(area.top),
              width: px(area.width),
              height: px(area.height),
            })}
            @mc-press=${() => say("controls")}
          ></mc-button>`
        : null
    }
  </div>`;
}

export function roomTemplate(toast: RoomToast, say: Say): TemplateResult {
  const { width, height } = toast.box;
  const size = 44;
  const textRight = size + 14;
  return html`<div class="panel round">
    <div
      class="stripe ${toast.joined ? "joined" : "left"}"
      style=${styleMap({ left: px(6), top: px(10), height: px(height - 20) })}
    ></div>
    <div class="line" style=${styleMap({ left: px(22), top: px(toast.detail ? 10 : 20), right: px(textRight) })}>
      ${toast.line}
    </div>
    ${
      toast.detail
        ? html`<div class="note-line" style=${styleMap({ left: px(22), top: px(32), right: px(textRight) })}>
            ${toast.detail}
          </div>`
        : null
    }
    <mc-button
      class="control"
      kind="onInk"
      plain
      label="×"
      title=${toast.closeName}
      aria-label=${toast.closeName}
      style=${styleMap({ left: px(width - size - 8), top: px((height - size) / 2), width: px(size), height: px(size) })}
      @mc-press=${() => say("dismiss")}
    ></mc-button>
  </div>`;
}

export function backfillTemplate(toast: BackfillToast, say: Say): TemplateResult {
  const { width } = toast.box;
  const pad = 14;
  const size = 44;
  const inner = width - pad * 2 - size - 8;
  const track = width - pad * 2;
  return html`<div class="panel square backfill">
    <div class="title" style=${styleMap({ left: px(pad), top: px(10), width: px(inner) })}>${toast.title}</div>
    <div class="count" style=${styleMap({ left: px(pad), top: px(32), width: px(inner) })}>${toast.count}</div>
    <div class="track" style=${styleMap({ left: px(pad), top: px(52), width: px(track) })}>
      ${
        toast.fraction > 0
          ? html`<div class="fill" style=${styleMap({ width: px(Math.max(2, (track - 4) * toast.fraction)) })}></div>`
          : null
      }
    </div>
    <div class="fine" style=${styleMap({ left: px(pad), top: px(68), width: px(track) })}>${toast.note}</div>
    <mc-button
      class="control"
      kind="onInk"
      plain
      label="✕"
      title=${toast.closeName}
      aria-label=${toast.closeName}
      style=${styleMap({ left: px(width - pad - size + 6), top: px(4), width: px(size), height: px(size) })}
      @mc-press=${() => say("dismiss")}
    ></mc-button>
  </div>`;
}

/** A battery on its side, low (one bar) while saving, full otherwise. */
function battery(low: boolean): TemplateResult {
  const w = 24;
  const h = w * 0.52;
  const inner = w - 3 - 6;
  return html`<svg
    class="battery"
    viewBox="0 0 ${w} ${h}"
    width=${w}
    height=${h}
    aria-hidden="true"
    style=${styleMap({ left: px(34 - w / 2), top: "50%", translate: `0 -50%` })}
  >
    ${svg`<rect x="1" y="1" width=${w - 3 - 2} height=${h - 2} fill="none" stroke="currentColor" stroke-width="2" />
      <rect x=${w - 3} y=${h / 2 - h / 5} width="3" height=${(h * 2) / 5} fill="currentColor" />
      <rect x="3" y="3" width=${low ? inner / 4 : inner} height=${h - 6} fill="currentColor" />`}
  </svg>`;
}

export function noticeTemplate(toast: NoticeToast): TemplateResult {
  const icon = toast.icon;
  const textX = icon ? 60 : 22;
  return html`<div class="panel square notice ${toast.accent}" style=${styleMap({ "--tx": px(textX) })}>
    <div class="stripe-edge"></div>
    ${icon ? battery(icon === "battery-low") : null}
    <div class="notice-text">
      <div class="notice-heading">${toast.heading}</div>
      <div class="notice-body ${toast.phone ? "phone" : ""}">${toast.body}</div>
    </div>
  </div>`;
}

export function lineTemplate(toast: LineToast): TemplateResult {
  return html`<div class="line-note">${toast.text}</div>`;
}
