import { html, nothing } from "lit";
import type { CardRef } from "../../shared/card-events.js";
import { tapped } from "../../shared/tapped.js";
import { watchedCard } from "../../shared/watched-card.js";
import type { GameLogCard } from "../mc-game-log/mc-game-log.types.js";
import type { TableLogRow, TableLogSum, TableLogSumRow, TableLogWords } from "./mc-table-log.types.js";

/** What a row's controls ask of the log. */
export interface TableLogRowActions {
  readonly inspect: (card: CardRef) => void;
  readonly undo: (key: string) => void;
}

/** Every control answers a tap, a synthesized click (the focus route's) and Enter or Space, never a swipe's lift. */
export const PRESS = { click: true, keyboard: true } as const;

const refOf = (card: GameLogCard): CardRef =>
  card.face === undefined ? { cardId: card.cardId } : { cardId: card.cardId, face: card.face };

/** The card names that can be drawn: in order, not overlapping and inside the text. */
function usableCards(row: TableLogRow): GameLogCard[] {
  const out: GameLogCard[] = [];
  let at = 0;
  for (const card of row.cards ?? []) {
    if (card.start < at || card.end <= card.start || card.end > row.text.length) continue;
    out.push(card);
    at = card.end;
  }
  return out;
}

/**
 * A card name as a link: a span (a long name wraps with the words around it) that is a button. A mouse over it raises the
 * card hover events; a tap, a click, a hold or a right-click raises Inspect.
 */
function link(card: CardRef, name: string, actions: TableLogRowActions) {
  const inspect = (): void => actions.inspect(card);
  // No white space round the name: it would show before a full stop.
  // prettier-ignore
  return html`<span
    class="card"
    role="button"
    tabindex="0"
    aria-haspopup="dialog"
    data-control="name"
    data-card=${card.cardId}
    ${watchedCard(() => card, { inspect: false })}
    ${tapped(inspect, inspect, PRESS)}
  >${name}</span>`;
}

/** The row's words: the bold lead first, each card name as a link. A name that straddles the lead's end stays whole. */
function words(row: TableLogRow, actions: TableLogRowActions) {
  const cards = usableCards(row);
  const straddling = cards.find((card) => card.start < row.lead && card.end > row.lead);
  const lead = Math.min(straddling?.end ?? Math.max(row.lead, 0), row.text.length);
  const between = (from: number, to: number) => {
    const parts: unknown[] = [];
    let at = from;
    for (const card of cards) {
      if (card.start < from || card.end > to) continue;
      if (card.start > at) parts.push(row.text.slice(at, card.start));
      parts.push(link(refOf(card), row.text.slice(card.start, card.end), actions));
      at = card.end;
    }
    if (at < to) parts.push(row.text.slice(at, to));
    return parts;
  };
  const rest = between(lead, row.text.length);
  return lead > 0 ? html`<b class="lead">${between(0, lead)}</b>${rest}` : rest;
}

/** The arrow back, drawn: the character for it is in no font of ours, so each machine would show its own. */
const BACK_ARROW = html`<svg viewBox="0 0 20 20" aria-hidden="true">
  <path d="M4.5 11.5C5.5 7 9 5 12 5.6c3.3.6 5 3.4 4.7 7.4" fill="none" stroke="currentColor" stroke-width="2.2" />
  <path d="M1.3 7.6 10 12.3 3.200 15.6Z" fill="currentColor" />
</svg>`;

/** The square picture: a card's is a button that opens it (its hover and hold come from `mc-card-art`). */
function picture(row: TableLogRow, actions: TableLogRowActions) {
  const shown = row.picture;
  if (!shown) return nothing;
  const card = shown.card;
  if (!card) {
    return html`<span class="pic" aria-hidden="true"
      ><mc-picture-tile .picture=${shown.source} .frame=${0} ground="parchment"></mc-picture-tile
    ></span>`;
  }
  const named = usableCards(row).find((each) => each.cardId === card.cardId);
  return html`<button
    class="pic"
    type="button"
    aria-haspopup="dialog"
    aria-label=${named ? row.text.slice(named.start, named.end) : row.text}
    data-control="picture"
    data-card=${card.cardId}
    ${tapped(() => actions.inspect(card), undefined, PRESS)}
  >
    <mc-card-art .picture=${shown.source} card-id=${card.cardId} .face=${card.face} .frame=${0}></mc-card-art>
  </button>`;
}

function sumLine(line: TableLogSumRow, actions: TableLogRowActions, total = false) {
  return html`<div class=${total ? "sum-row total" : "sum-row"}>
    <span class="label">${line.card ? link(line.card, line.label, actions) : line.label}</span><b>${line.value}</b>
  </div>`;
}

function sum(added: TableLogSum, actions: TableLogRowActions) {
  return html`<div class="sum">
    ${added.rows.map((line) => sumLine(line, actions))} ${sumLine(added.total, actions, true)}
  </div>`;
}

export function tableLogRow(row: TableLogRow, panel: TableLogWords, actions: TableLogRowActions) {
  const amount = row.amount;
  const key = row.undo;
  // prettier-ignore
  return html`<article class="row" data-id=${row.id} data-voice=${row.voice}>
    <div class="line">
      ${picture(row, actions)}
      <div class="body">
        <span class="text">${words(row, actions)}</span>${row.tags.map((tag) => html` <span class="tag" data-status=${tag.status} ?data-spent=${tag.spent}>${panel.statusNames[tag.status] ?? tag.status}</span>`)}
      </div>
      ${amount
        ? html`<span class="amount" data-kind=${amount.kind} role="img" aria-label=${amount.label}>${amount.text}</span>`
        : nothing}
      ${key === null
        ? nothing
        : html`<button class="undo" type="button" data-control="undo" data-stop=${`undo:${key}`} aria-label=${panel.undo} title=${panel.undo} ${tapped(() => actions.undo(key), undefined, PRESS)}>${BACK_ARROW}</button>`}
    </div>
    ${row.sum ? sum(row.sum, actions) : nothing}
  </article>`;
}
