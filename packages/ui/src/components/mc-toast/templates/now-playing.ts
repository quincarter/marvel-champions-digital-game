import { html, svg, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import type { NowPlayingToast } from "../mc-toast.types.js";

const px = (n: number): string => `${n}px`;

const NOTE = svg`<g fill="currentColor"><ellipse cx="7" cy="18" rx="3.5" ry="2.6" /><ellipse cx="17" cy="16" rx="3.5" ry="2.6" />
  <path d="M9.6 17V6.2L19.4 4v12h-2V7.6l-5.8 1.2V17z" /></g>`;

/** "Now playing": the pill that opens out to the left of the note, or the banner that slides down on a phone. */
export function nowPlayingTemplate(toast: NowPlayingToast): TemplateResult {
  if (toast.phone) {
    return html`<div class="np banner">
      <svg class="np-note" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${NOTE}</svg>
      <div class="np-label" style=${styleMap({ left: px(14 + 22 + 14), top: px(10) })}>${toast.label}</div>
      <div class="np-name phone" style=${styleMap({ left: px(14 + 22 + 14), top: px(27), right: px(14) })}>
        ${toast.name}
      </div>
    </div>`;
  }
  const words = Math.min(1, Math.max(0, (toast.progress - 0.55) / 0.45));
  const room = toast.finalWidth - 18;
  return html`<div class="np pill ${toast.oneLine ? "one-line" : ""}">
    <div class="np-words" style=${styleMap({ right: px(6), width: px(room), opacity: String(words) })}>
      <span class="np-label">${toast.label}</span><span class="np-name">${toast.name}</span>
    </div>
  </div>`;
}
