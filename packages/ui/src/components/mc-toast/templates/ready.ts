import { html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import "../../mc-button/mc-button.js";
import type { ReadyToast, ReadyToastRow } from "../mc-toast.types.js";
import type { Say } from "./panels.js";

/** A mark per tone, drawn beside the words (which say it on their own). */
const MARKS: Record<ReadyToastRow["tone"], string> = {
  ready: "✓",
  "not-yet": "✕",
  waiting: "…",
  away: "–",
  none: "",
};

function rowTemplate(row: ReadyToastRow): TemplateResult {
  return html`<li class="ready-row ${row.tone}" data-row=${row.key}>
    <span class="mark" aria-hidden="true">${MARKS[row.tone]}</span>
    <span class="who">${row.name}</span>
    <span class="status">${row.status}</span>
  </li>`;
}

/** The heading with the time, and the detail line; a pressable bar leads its detail with a caret (down closed, up open). */
function textTemplate(toast: ReadyToast, pressable: boolean): TemplateResult {
  return html`<div class="ready-head">
      <div class="heading">${toast.heading}</div>
      ${toast.time === null ? nothing : html`<div class="ready-time">${toast.time}</div>`}
    </div>
    ${
      toast.detail === null
        ? nothing
        : html`<div class="ready-detail" id="ready-detail" title=${toast.detail}>
            ${pressable ? html`<span class="ready-caret" aria-hidden="true">${toast.expanded ? "▴" : "▾"}</span>` : nothing}${toast.detail}
          </div>`
    }`;
}

/**
 * The room's ready check: a prompt (buttons) and everyone's status (rows in a box, with the count). By default one panel that is as tall as its
 * words and scrolls its rows past its largest height; `compact` (over a game's top bar) is one fixed line with no rows.
 */
export function readyTemplate(toast: ReadyToast, say: Say): TemplateResult {
  const asks = toast.buttons.length > 0;
  return html`<div
    class="panel round ready ${toast.compact ? "compact" : ""} ${toast.closing ? "closing" : ""} ${toast.still ? "still" : ""}"
    role=${asks ? "alertdialog" : "group"}
    aria-label=${toast.heading}
    aria-describedby=${toast.detail ? "ready-detail" : nothing}
  >
    <div class="ready-body ${toast.closeName === null ? "" : "has-close"}">
      ${
        toast.expandable
          ? html`<div
              class="ready-text pressable"
              data-tap="status"
              role="button"
              aria-expanded=${toast.expanded ? "true" : "false"}
              aria-controls="ready-status-box"
            >
              ${textTemplate(toast, true)}
            </div>`
          : html`<div class="ready-text">${textTemplate(toast, false)}</div>`
      }
      ${
        toast.fraction === null
          ? nothing
          : html`<div class="ready-track" aria-hidden="true">
              <div
                class="ready-fill"
                style=${styleMap({ "--fraction": String(Math.min(1, Math.max(0, toast.fraction))) })}
              ></div>
            </div>`
      }
      ${
        toast.rows.length === 0
          ? nothing
          : html`<div class="ready-box" id="ready-status-box">
              ${
                toast.count
                  ? html`<div class="ready-count" data-ready-count aria-live="polite">${toast.count}</div>`
                  : nothing
              }
              <ul class="ready-rows" aria-live="polite">
                ${repeat(toast.rows, (row) => row.key, rowTemplate)}
              </ul>
            </div>`
      }
      ${
        asks
          ? html`<div class="ready-buttons">
              ${toast.buttons.map(
                (button) =>
                  html`<div class="ready-button">
                    <mc-button
                      kind=${button.primary ? "primary" : "secondary"}
                      plain
                      .label=${button.label}
                      ?selected=${button.selected}
                      data-action=${button.action}
                      @mc-press=${() => say(button.action)}
                    ></mc-button>
                    ${button.glyph ? html`<span class="glyph" aria-hidden="true">${button.glyph}</span>` : nothing}
                  </div>`,
              )}
            </div>`
          : nothing
      }
    </div>
    ${
      toast.closeName === null
        ? nothing
        : html`<mc-button
            class="control ready-close"
            kind="onInk"
            plain
            label="×"
            title=${toast.closeName}
            aria-label=${toast.closeName}
            @mc-press=${() => say("dismiss")}
          ></mc-button>`
    }
  </div>`;
}
