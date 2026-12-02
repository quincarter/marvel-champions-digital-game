/**
 * The card hover popover for the pages the router renders, in the DOM, with no scene behind it (the Phaser `HoverPreview`,
 * `ui/card-hover-preview.ts`, stays for the table and the screens still on scene hosts).
 *
 * A card picture says "a card is here" with the composed events `@mc/ui` raises (`mc-card-hover`, `mc-card-hover-end`,
 * `watchCard`: mouse only, a finger never raises one, so the popover is desktop and mouse as the standing rule says). This
 * service listens for them on the shell, waits the same `HOVER_DELAY_MS` so sweeping across a row flashes nothing, and shows
 * the card's scan as an image beside the pointer, sized and placed by the same pure rules (`view/card-hover.ts`:
 * `hoverCardSize`, `hoverPlacement`, `hoverArea`'s desktop and setting gate, `hoverWorthShowing`). It never takes input.
 *
 * A card with no scan (a pack that ships none, a scan that does not load) shows its generated face instead
 * (`generated-face.ts`, the DOM twin of the Phaser drawing), from the card's own record.
 */
import type { AnyCard } from "@mc/content";
import type { CardHoverDetail } from "@mc/ui";
import { artFor, defaultFaceFor, type ArtSource, type CardFace } from "../../art/art-source.js";
import { faceModelOf } from "../../view/generated-face-model.js";
import { renderGeneratedFace } from "./generated-face.js";
import type { CardHoverScale } from "../../settings.js";
import { HOVER_DELAY_MS, hoverCardSize, hoverPlacement, hoverWorthShowing, type Size } from "../../view/card-hover.js";
import { zoomPlacement } from "../../view/inspect-hold.js";
import { formFactorFor, type Rect } from "../../view/layout.js";

export interface HoverDeps {
  /** The card record for an id, or undefined for one no pool knows. */
  readonly cardOf: (cardId: string) => AnyCard | undefined;
  /** The player's card hover size setting (`off` shows nothing). */
  readonly scale: () => CardHoverScale;
  readonly viewport: () => Size;
  /** Whether a popover is allowed over what is up now (an overlay or a dialog above the page closes it). */
  readonly allowed?: () => boolean;
  readonly delayMs?: number;
}

/** What a held Inspect enlarges: a card, and where its picture is drawn on screen (viewport pixels). */
export interface PinTarget {
  readonly cardId: string;
  readonly face?: unknown;
  readonly rect: Rect;
}

/**
 * The page popover as the e2e debug hooks read it (#1110): the card it shows and which build it is. A build is one
 * showing; a page redraw that left the pointer on the same picture keeps it. It shows at full strength at once (no fade).
 */
export interface PageHoverPopover {
  readonly dom: true;
  readonly key: string;
  readonly build: number;
}

/** Dev e2e hooks only: the shell's page popover (`installPageServices` puts it on the window in a test build). */
export function pageHoverPopover(): PageHoverPopover | null {
  return (
    (window as unknown as { __mcPageHoverPopover?: () => PageHoverPopover | null }).__mcPageHoverPopover?.() ?? null
  );
}

const MODIFIER_KEYS: ReadonlySet<string> = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"]);

export const HOVER_SERVICE_EVENT = "mc-hover-service";

/** The request a page raises for the shell's hover service (a held Inspect pins the popover); the shell sets `service`. */
export class HoverServiceRequest extends Event {
  service: HoverService | null = null;
  constructor() {
    super(HOVER_SERVICE_EVENT, { bubbles: true, composed: true });
  }
}

/** The hover service of the shell `from` is in, or null outside one. */
export function hoverServiceOf(from: EventTarget): HoverService | null {
  const request = new HoverServiceRequest();
  from.dispatchEvent(request);
  return request.service;
}

/**
 * A page whose pictures are art rather than the card (a scenario's villain art, a hero's tile) marks itself
 * `data-hover-large`: its pictures show the card however large they are drawn, as their scene's popover always did.
 */
export const HOVER_LARGE_ATTRIBUTE = "data-hover-large";

const showsLargeCards = (event: Event): boolean =>
  event.composedPath().some((node) => node instanceof HTMLElement && node.hasAttribute(HOVER_LARGE_ATTRIBUTE));

/** What a page knows of a card no pool has: its record and the picture to show (the Mod Store's preview, a past game's custom hero). */
export interface HoverSourced {
  readonly card?: AnyCard;
  readonly art?: ArtSource;
}

/** A page's own lookup for the cards its pictures show, read as the popover opens; undefined falls back to the pool. */
export type HoverSource = (cardId: string, face: unknown) => HoverSourced | undefined;

const SOURCES = new WeakMap<EventTarget, HoverSource>();

/** Gives `page`'s pictures a card lookup of their own (null takes it away). Returns the way to take it away. */
export function setHoverSource(page: EventTarget, source: HoverSource | null): () => void {
  if (source) SOURCES.set(page, source);
  else SOURCES.delete(page);
  return () => {
    if (SOURCES.get(page) === source) SOURCES.delete(page);
  };
}

/** The nearest page lookup on the event's way up, if any. */
const sourceOf = (event: Event): HoverSource | undefined => {
  for (const node of event.composedPath()) {
    const source = SOURCES.get(node);
    if (source) return source;
  }
  return undefined;
};

export class HoverService {
  readonly #deps: HoverDeps;
  readonly #popover: HTMLDivElement;
  readonly #image: HTMLImageElement;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #pending: { readonly detail: CardHoverDetail; readonly source?: HoverSource; readonly picture?: EventTarget } | null =
    null;
  #shownFor: string | null = null;
  #cursor = { x: 0, y: 0 };
  #off: (() => void) | null = null;
  /** While Inspect is held: what the zoom shows (read again as focus moves), and it stays up through presses and keys. */
  #pinned: (() => PinTarget | null) | null = null;

  constructor(deps: HoverDeps, root: HTMLElement = document.body) {
    this.#deps = deps;
    this.#popover = document.createElement("div");
    this.#popover.className = "mc-hover-popover";
    Object.assign(this.#popover.style, {
      position: "fixed",
      pointerEvents: "none",
      display: "none",
      zIndex: "30",
      borderRadius: "6px",
      overflow: "hidden",
      boxShadow: "0 6px 24px rgba(0, 0, 0, 0.45)",
    });
    this.#image = document.createElement("img");
    this.#image.alt = "";
    Object.assign(this.#image.style, { display: "block", width: "100%", height: "100%", objectFit: "contain" });
    this.#popover.append(this.#image);
    root.append(this.#popover);
  }

  /** Listens on `shell` (where the card events bubble to) and on the window for the pointer. Returns the way to stop. */
  attach(shell: HTMLElement, win: Window = window): () => void {
    this.#off?.();
    const enter = (event: Event): void =>
      this.#enter(
        (event as CustomEvent<CardHoverDetail>).detail,
        showsLargeCards(event),
        sourceOf(event),
        event.composedPath()[0],
      );
    const leave = (): void => {
      if (this.#pinned === null) this.#clear();
    };
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      this.#cursor = { x: event.clientX, y: event.clientY };
      if (this.#shownFor !== null) this.#place();
    };
    // Anything pressed, scrolled or typed closes it, as it does on the table: a card pressed stays quiet until the mouse moves on.
    const quiet = (): void => {
      if (this.#pinned === null) this.#clear();
    };
    // A modifier alone types nothing: Shift shows the key hints, and the popover stays up through that, as on main (#1110).
    const typed = (event: KeyboardEvent): void => {
      if (!MODIFIER_KEYS.has(event.key)) quiet();
    };
    shell.addEventListener("mc-card-hover", enter);
    shell.addEventListener("mc-card-hover-end", leave);
    win.addEventListener("pointermove", move, { passive: true });
    win.addEventListener("pointerdown", quiet, { passive: true, capture: true });
    win.addEventListener("wheel", quiet, { passive: true, capture: true });
    win.addEventListener("keydown", typed, { passive: true, capture: true });
    const off = (): void => {
      shell.removeEventListener("mc-card-hover", enter);
      shell.removeEventListener("mc-card-hover-end", leave);
      win.removeEventListener("pointermove", move);
      win.removeEventListener("pointerdown", quiet, { capture: true });
      win.removeEventListener("wheel", quiet, { capture: true });
      win.removeEventListener("keydown", typed, { capture: true });
      this.#clear();
      this.#off = null;
    };
    this.#off = off;
    return off;
  }

  /** Hold Inspect: the card `read` names is shown enlarged beside its picture until `unpin`, following it as it changes. */
  pin(read: () => PinTarget | null): void {
    this.#pinned = read;
    this.refreshPin();
  }

  /** Reads the pinned card again (the focus moved while Inspect is held). */
  refreshPin(): void {
    const read = this.#pinned;
    if (!read) return;
    this.#clear();
    const target = read();
    if (!target || this.#deps.scale() === "off") return;
    const r = target.rect;
    this.#display(target.cardId, target.face, { left: r.x, top: r.y, width: r.width, height: r.height }, () =>
      zoomPlacement(r, this.#size, { x: 0, y: 0, ...this.#deps.viewport() }),
    );
  }

  unpin(): void {
    this.#pinned = null;
    this.#clear();
  }

  /** Whether the popover is showing, and for which card. */
  get shownFor(): string | null {
    return this.#shownFor;
  }

  /** The popover as the e2e debug hooks read it, or null while none shows. */
  get debugPopover(): PageHoverPopover | null {
    return this.#shownFor === null ? null : { dom: true, key: this.#shownFor, build: this.#builds };
  }

  #builds = 0;

  destroy(): void {
    this.#off?.();
    this.#popover.remove();
  }

  #enter(detail: CardHoverDetail, large = false, source?: HoverSource, picture?: EventTarget): void {
    // A held Inspect's zoom stays until its release.
    if (this.#pinned !== null) return;
    this.#clear();
    // Desktop only: a phone or tablet layout has long-press Inspect instead.
    const view = this.#deps.viewport();
    if (formFactorFor(view.width, view.height) !== "desktop" || this.#deps.scale() === "off") return;
    const rect = detail.rect;
    if (!large && !hoverWorthShowing({ x: rect.left, y: rect.top, width: rect.width, height: rect.height })) return;
    this.#cursor = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.#pending = { detail, ...(source ? { source } : {}), ...(picture ? { picture } : {}) };
    this.#timer = setTimeout(() => this.#show(), this.#deps.delayMs ?? HOVER_DELAY_MS);
  }

  #show(): void {
    this.#timer = null;
    const pending = this.#pending;
    this.#pending = null;
    if (!pending || this.#deps.allowed?.() === false) return;
    // The picture went in the delay (its page left): no popover for a screen that is gone.
    if (pending.picture instanceof Node && !pending.picture.isConnected) return;
    const { cardId, face, rect } = pending.detail;
    this.#display(
      cardId,
      face,
      rect,
      () => {
        const view = this.#deps.viewport();
        return hoverPlacement(this.#cursor, this.#size, { x: 0, y: 0, width: view.width, height: view.height });
      },
      pending.source?.(cardId, face),
    );
  }

  /** Shows `cardId`'s picture (its generated face when it has none), drawn at `rect`, placed by `at`. */
  #display(
    cardId: string,
    face: unknown,
    rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
    at: () => { x: number; y: number },
    sourced?: HoverSourced,
  ): void {
    this.#at = at;
    // The page's own record and picture first (a card no pool has), then the pool's.
    const card = sourced?.card ?? this.#deps.cardOf(cardId);
    const shownFace = (face as CardFace | undefined) ?? defaultFaceFor(card);
    const art = sourced?.art ?? artFor(card, shownFace);
    // No picture, or none that loads: the card's own generated face, when its record is known.
    const generated = (): void => {
      if (!card || this.#shownFor !== cardId) return;
      this.#image.style.display = "none";
      this.#face?.remove();
      this.#face = renderGeneratedFace(faceModelOf(card, shownFace), this.#size.width, this.#size.height);
      this.#popover.append(this.#face);
    };
    if (!art && !card) return;
    const view = this.#deps.viewport();
    const area: Rect = { x: 0, y: 0, width: view.width, height: view.height };
    const onTable: Rect = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    this.#image.onload = (): void => {
      // The scan's own shape sizes the popover, so a sideways scheme comes up sideways.
      const aspect = this.#image.naturalWidth / Math.max(1, this.#image.naturalHeight);
      this.#size = hoverCardSize(onTable, aspect, this.#deps.scale(), area);
      this.#place();
    };
    this.#size = hoverCardSize(onTable, null, this.#deps.scale(), area);
    this.#shownFor = cardId;
    this.#builds += 1;
    this.#image.style.display = "block";
    this.#image.onerror = generated;
    if (art) this.#image.src = art.url;
    else generated();
    this.#place();
  }

  #size: Size = { width: 0, height: 0 };
  #face: HTMLElement | null = null;

  /** Where the popover goes now: beside the pointer, or beside the pinned card. */
  #at: () => { x: number; y: number } = () => ({ x: 0, y: 0 });

  #place(): void {
    const at = this.#at();
    Object.assign(this.#popover.style, {
      display: "block",
      left: `${at.x}px`,
      top: `${at.y}px`,
      width: `${this.#size.width}px`,
      height: `${this.#size.height}px`,
    });
    // A generated face is laid out at the popover's size, so a resize of the popover (the scan's shape arriving) redraws it.
    if (
      this.#face &&
      (this.#face.style.width !== `${this.#size.width}px` || this.#face.style.height !== `${this.#size.height}px`)
    ) {
      this.#face.style.width = `${this.#size.width}px`;
      this.#face.style.height = `${this.#size.height}px`;
    }
  }

  #clear(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#pending = null;
    this.#shownFor = null;
    this.#face?.remove();
    this.#face = null;
    this.#image.removeAttribute("src");
    this.#popover.style.display = "none";
  }
}
