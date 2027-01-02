import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { onHold, onTap } from "../../shared/tap.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-aspect-stamps/mc-aspect-stamps.js";
import "../mc-button/mc-button.js";
import "../mc-media-row/mc-media-row.js";
import "../mc-picture-tile/mc-picture-tile.js";
import { McDeckRowStyles } from "./mc-deck-row.styles.js";
import type {
  DeckInspectDetail,
  DeckOpenDetail,
  DeckPickDetail,
  DeckRowLook,
  DeckRowStatus,
  McDeckRowModel,
} from "./mc-deck-row.types.js";

const MARKS: Readonly<Record<DeckRowStatus, string>> = { ok: "✓", warning: "!", blocked: "✕", locked: "" };
const HAS_MARK = /^\s*[✓!✕]/u;
/** A deck's picture is its hero (not the alter-ego side), for the card popover. */
const HERO_FACE = { kind: "hero" } as const;
/** The hero face a deck's picture stands for: the chosen printing's, else the main one. */
const heroFaceOf = (printing: string | null | undefined) => (printing ? { kind: "hero", printing } : HERO_FACE);

/** The verdict as shown: with its mark in front, so a state is never only a colour. */
export function verdictOf(model: McDeckRowModel): { readonly status: DeckRowStatus; readonly text: string } {
  const status = model.status ?? (model.legal ? "ok" : "blocked");
  const mark = model.mark ?? MARKS[status];
  const text =
    model.verdict === "" || HAS_MARK.test(model.verdict) || mark === "" ? model.verdict : `${mark} ${model.verdict}`;
  return { status, text };
}

/**
 * # Deck row
 * One deck on a list: its hero picture (a mouse over it opens the card popover, a hold inspects), its name, aspect stamps,
 * where it came from, whether it is legal in words, and the action button. A disabled deck keeps its button, dimmed, with
 * the reason as its tooltip; pressing it does nothing. The button is the row's one focus stop, `deck:<deck id>`.
 *
 * With `model.listing` it is a list entry instead (an `mc-media-row` deck look under one press target, the stop
 * `deck:<deck id>`): a tap anywhere on it raises `mc-deck-pick`, a hold or Inspect `mc-deck-inspect`, and the picture still
 * opens the card popover.
 *
 * With `look="seat"` it is the deck part of a seat of a room: frameless, a 56px picture (a "?" frame when `blank`), an `eyebrow`
 * over the hero's name, the detail and `lines` under it, and the owner's own content in two slots, `words` (after the lines:
 * who holds it, a note) and `actions` (its buttons, at the right, in place of the action button). No verdict, no stamps.
 *
 * @element mc-deck-row
 * @attr look - row (default) | seat.
 * @prop model - The deck (`McDeckRowModel`).
 * @slot words - After the words (seat look).
 * @slot actions - At the right, in place of the action button (seat look).
 * @fires mc-deck-pick - `{ deckId }` (`DeckPickDetail`): the action button was pressed on an enabled row, or a listed row tapped.
 * @fires mc-deck-inspect - `{ deckId }` (`DeckInspectDetail`): a listed row held, or Inspect on its stop.
 * @fires mc-deck-open - `{ deckId }` (`DeckOpenDetail`): a row with `openStop` tapped anywhere but its button.
 */
export class McDeckRow extends LitElement {
  static override styles = [ThemeStyles, McDeckRowStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    look: { type: String, reflect: true },
  };

  declare model: McDeckRowModel | null;
  declare look: DeckRowLook;
  #unpress: (() => void) | null = null;
  #pressed: HTMLElement | null = null;

  constructor() {
    super();
    this.model = null;
    this.look = "row";
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unpress?.();
    this.#unpress = null;
    this.#pressed = null;
  }

  /** The route's Inspect on a listed row's stop. */
  inspect(): void {
    this.#say("mc-deck-inspect");
  }

  #say(name: "mc-deck-pick" | "mc-deck-inspect" | "mc-deck-open", extra: { readonly disabled?: boolean } = {}): void {
    const deckId = this.model?.deckId;
    if (deckId === undefined) return;
    this.dispatchEvent(
      new CustomEvent<DeckPickDetail | DeckInspectDetail | DeckOpenDetail>(name, {
        detail: { deckId, ...extra },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** A listed row's press target, bound once per element (`render` keeps it while the row is listed). */
  #bindListing(): void {
    const target = this.renderRoot.querySelector<HTMLElement>(".listing, .row[data-open]");
    if (target === this.#pressed) return;
    this.#unpress?.();
    this.#unpress = null;
    this.#pressed = target;
    if (!target) return;
    const opens = target.classList.contains("row");
    const stopTap = onTap(target, (event) => {
      // A press on the action button is the button's own, never also a tap on the row.
      if (opens && event.composedPath().some((node) => node instanceof Element && node.classList.contains("act")))
        return;
      this.#say(opens ? "mc-deck-open" : "mc-deck-pick");
    });
    const stopHold = opens ? () => undefined : onHold(target, () => this.#say("mc-deck-inspect"));
    // `click()` from the focus route (Enter on the stop) has no pointer behind it (`detail` 0): it presses.
    const click = (event: MouseEvent): void => {
      if (event.detail === 0 && event.target === target) this.#say(opens ? "mc-deck-open" : "mc-deck-pick");
    };
    target.addEventListener("click", click);
    this.#unpress = () => {
      stopTap();
      stopHold();
      target.removeEventListener("click", click);
    };
  }

  protected override updated(): void {
    this.#bindListing();
  }

  #press = (event: Event): void => {
    event.stopPropagation();
    const row = this.model;
    if (!row) return;
    if (row.disabled !== null) {
      if (row.pickWhenDisabled) this.#say("mc-deck-pick", { disabled: true });
      return;
    }
    this.#say("mc-deck-pick");
  };

  #listing(row: McDeckRowModel) {
    const media = row.listing!;
    return html`<div class="listing" role="button" tabindex="-1" data-stop=${`deck:${row.deckId}`}>
      <mc-media-row
        look="deck"
        .heading=${media.heading}
        .meta=${media.meta ?? ""}
        .foot=${media.foot ?? ""}
        .footNote=${media.footNote ?? ""}
        .badge=${media.badge ?? ""}
        .src=${media.src ?? ""}
        .retry=${media.retry ?? ""}
        .focusX=${media.focusX ?? 0.5}
        .focusY=${media.focusY ?? 0.3}
        .focusCentered=${media.focusCentered ?? false}
        .artWidth=${media.artWidth ?? 0}
        .stamps=${media.stamps ?? []}
        .cardId=${row.cardId ?? ""}
        .cardFace=${heroFaceOf(row.identityPrinting)}
        .group=${media.group ?? ""}
        .groupHeight=${media.groupHeight ?? 16}
        .selected=${media.selected ?? false}
        .alert=${media.alert ?? false}
        .dim=${media.dim ?? false}
      ></mc-media-row>
    </div>`;
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    if (row.listing) return this.#listing(row);
    const verdict = verdictOf(row);
    const open = row.openStop !== undefined;
    const seat = this.look === "seat";
    return html`<div
      class="row"
      ?data-open=${open}
      ?data-heavy=${row.heavy === true}
      data-stop=${row.openStop ?? nothing}
      role=${open ? "button" : nothing}
      tabindex=${open ? "-1" : nothing}
    >
      ${
        row.blank
          ? html`<div class="thumb blank" aria-hidden="true">${row.blank}</div>`
          : html`<mc-picture-tile
              class="thumb"
              .picture=${row.picture}
              .ground=${seat ? "spent" : "parchment"}
              .cardId=${row.cardId ?? ""}
              .cardFace=${seat ? undefined : heroFaceOf(row.identityPrinting)}
            ></mc-picture-tile>`
      }
      <div class="words">
        ${row.eyebrow ? html`<span class="eyebrow">${row.eyebrow}</span>` : nothing}
        <span class="name" ?data-dim=${row.dim === true}>${row.name}</span>
        ${row.stamps.length > 0 ? html`<mc-aspect-stamps .stamps=${row.stamps}></mc-aspect-stamps>` : nothing}
        ${row.source ? html`<span class="source">${row.source}</span>` : nothing}
        ${(row.lines ?? []).map((line) => html`<span class="source">${line}</span>`)}
        ${verdict.text === "" ? nothing : html`<span class="verdict" data-status=${verdict.status}>${verdict.text}</span>`}
        <slot name="words"></slot>
      </div>
      ${
        seat
          ? html`<slot name="actions"></slot>`
          : html`<mc-button
              class="act"
              kind=${row.disabled === null ? "primary" : "secondary"}
              label=${row.seatLabel}
              ?disabled=${row.disabled !== null}
              ?pressable=${row.disabled !== null && row.pickWhenDisabled === true}
              reason=${row.disabled ?? ""}
              data-stop=${row.pickStop ?? `deck:${row.deckId}`}
              @mc-press=${this.#press}
            ></mc-button>`
      }
    </div>`;
  }
}
