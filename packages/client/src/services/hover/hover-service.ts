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
 *
 * The popover opens only once its scan is loaded and decoded (#1138): never as an empty box the picture pops into. The
 * scan starts loading once the mouse has rested `HOVER_PREFETCH_MS` on the card, so it is usually in by the end of the
 * delay; one slower than `HOVER_SCAN_WAIT_MS` shows the generated face until it arrives.
 */
import type { AnyCard } from "@mc/content";
import type { CardHoverDetail } from "@mc/ui";
import { artFor, defaultFaceFor, type ArtSource, type CardFace } from "../../art/art-source.js";
import { cardForFace } from "../../view/identity-printing-face.js";
import { faceModelOf } from "../../view/generated-face-model.js";
import { renderGeneratedFace } from "./generated-face.js";
import type { CardHoverScale } from "../../settings.js";
import {
  HOVER_DELAY_MS,
  HOVER_PREFETCH_MS,
  HOVER_SCAN_WAIT_MS,
  hoverCardSize,
  hoverPlacement,
  hoverWorthShowing,
  type Size,
} from "../../view/card-hover.js";
import { zoomPlacement } from "../../view/inspect-hold.js";
import { formFactorFor, type Rect } from "../../view/layout.js";

export interface HoverDeps {
  /** The card record for an id, or undefined for one no pool knows. */
  readonly cardOf: (cardId: string) => AnyCard | undefined;
  /** The player's card hover size setting (`off` shows nothing). */
  readonly scale: () => CardHoverScale;
  readonly viewport: () => Size;
  /**
   * Screen pixels to one layout pixel of the pages the pictures are in (couch mode scales them up), 1 when absent. The
   * popover is sized and placed in layout pixels and drawn at this scale, as the canvas one is.
   */
  readonly pageScale?: () => number;
  /** Whether a popover is allowed over what is up now (an overlay or a dialog above the page closes it). */
  readonly allowed?: () => boolean;
  readonly delayMs?: number;
  /** The popover element's class: `mc-hover-popover` for the page's, another for a second service (#1149). */
  readonly popoverClass?: string;
  /** Whether the player wants a popover for this card at all (the Hero and Villain card popover settings). */
  readonly shows?: (card: AnyCard | undefined) => boolean;
  /** Show the card however large its picture is drawn, as if every picture were in a `data-hover-large` page. */
  readonly anySize?: boolean;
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
    this.#popover.className = deps.popoverClass ?? "mc-hover-popover";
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

  /** A screen box in the pages' layout pixels. */
  #inPage(box: Rect): Rect {
    const scale = this.#pageScale();
    return { x: box.x / scale, y: box.y / scale, width: box.width / scale, height: box.height / scale };
  }

  #pageScale(): number {
    return this.#deps.pageScale?.() || 1;
  }

  /** The window in the pages' layout pixels: what the popover has to fit. */
  #area(): Rect {
    return this.#inPage({ x: 0, y: 0, ...this.#deps.viewport() });
  }

  /** Closes the popover (and any hover waiting to open) unless a held Inspect pins it: its panel closed or was covered. */
  dismiss(): void {
    if (this.#pinned === null) this.#clear();
  }

  /** Listens on `shell` (where the card events bubble to) and on the window for the pointer. Returns the way to stop. */
  attach(shell: HTMLElement, win: Window = window): () => void {
    this.#off?.();
    const enter = (event: Event): void =>
      this.#enter(
        (event as CustomEvent<CardHoverDetail>).detail,
        this.#deps.anySize === true || showsLargeCards(event),
        sourceOf(event),
        event.composedPath()[0],
      );
    const leave = (): void => {
      if (this.#pinned === null) this.#clear();
    };
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      this.#cursor = { x: event.clientX, y: event.clientY };
      if (this.#shownFor !== null && this.#ready) this.#place();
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
    const target = read();
    // The same card in the same place (the page rewired around it): the zoom stays up rather than reloading its scan.
    const same =
      target !== null &&
      this.#pinShown !== null &&
      this.#shownFor === target.cardId &&
      this.#pinShown.face === target.face &&
      this.#pinShown.x === target.rect.x &&
      this.#pinShown.y === target.rect.y &&
      this.#pinShown.width === target.rect.width &&
      this.#pinShown.height === target.rect.height &&
      this.#pinShown.scale === this.#deps.scale() &&
      this.#pinShown.art === (this.#resolve(target.cardId, target.face).art?.url ?? null);
    if (same && this.#deps.scale() !== "off") return;
    this.#clear();
    if (!target || this.#deps.scale() === "off") return;
    const r = target.rect;
    this.#pinShown = {
      face: target.face,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      scale: this.#deps.scale(),
      art: this.#resolve(target.cardId, target.face).art?.url ?? null,
    };
    this.#display(target.cardId, target.face, { left: r.x, top: r.y, width: r.width, height: r.height }, () =>
      zoomPlacement(this.#inPage(r), this.#size, this.#area()),
    );
  }

  unpin(): void {
    this.#pinned = null;
    this.#clear();
  }

  /** Whether the popover is showing, and for which card: not while it waits, hidden, for its scan. */
  get shownFor(): string | null {
    return this.#ready ? this.#shownFor : null;
  }

  /** The popover as the e2e debug hooks read it, or null while none shows. */
  get debugPopover(): PageHoverPopover | null {
    const key = this.shownFor;
    return key === null ? null : { dom: true, key, build: this.#builds };
  }

  /** What the held Inspect zoom shows, so a rewire that changes nothing leaves it up. */
  #pinShown: {
    readonly face: unknown;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    /** The Card hover size and the scan it showed: a setting or a language change rebuilds the zoom. */
    readonly scale: unknown;
    readonly art: string | null;
  } | null = null;
  /** The hovered card's picture on the page, so a popover whose page left in its wait never opens. */
  #picture: Node | null = null;

  #builds = 0;

  destroy(): void {
    this.#off?.();
    this.#popover.remove();
  }

  #enter(detail: CardHoverDetail, large = false, source?: HoverSource, picture?: EventTarget): void {
    // A held Inspect's zoom stays until its release.
    if (this.#pinned !== null) return;
    this.#clear();
    // Desktop only: a phone or tablet layout has long-press Inspect instead. Asked of the window, not of the smaller size
    // couch mode lays the page out at: that is still a computer with a mouse, whatever layout its page is in.
    const view = this.#deps.viewport();
    if (formFactorFor(view.width, view.height) !== "desktop" || this.#deps.scale() === "off") return;
    const rect = detail.rect;
    const drawn = this.#inPage({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    if (!large && !hoverWorthShowing(drawn)) return;
    // Not this popover's turn (another draws it, or a modal is up): nothing is asked for, the scan included.
    if (this.#deps.allowed?.() === false) return;
    if (
      this.#deps.shows &&
      !this.#deps.shows(this.#resolve(detail.cardId, detail.face, source?.(detail.cardId, detail.face)).card)
    )
      return;
    this.#cursor = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.#pending = { detail, ...(source ? { source } : {}), ...(picture ? { picture } : {}) };
    // The scan is asked for once the mouse has rested a moment, so a sweep across a row loads nothing.
    const delay = this.#deps.delayMs ?? HOVER_DELAY_MS;
    const early = Math.min(HOVER_PREFETCH_MS, delay);
    this.#timer = setTimeout(() => {
      // It may have stopped being this popover's turn while the mouse rested: drop the hover, load nothing.
      if (this.#deps.allowed?.() === false) {
        this.#clear();
        return;
      }
      const art = this.#resolve(detail.cardId, detail.face, source?.(detail.cardId, detail.face)).art;
      if (art) this.#load(art.url);
      this.#timer = setTimeout(() => this.#show(), delay - early);
    }, early);
  }

  /** The record and the picture a card's popover shows: the page's own first (a card no pool has), then the pool's. */
  #resolve(
    cardId: string,
    face: unknown,
    sourced?: HoverSourced,
  ): { readonly card: AnyCard | undefined; readonly shownFace: CardFace; readonly art: ArtSource | null } {
    const shownFace = (face as CardFace | undefined) ?? defaultFaceFor(sourced?.card ?? this.#deps.cardOf(cardId));
    // A hero face naming an identity printing (#1186) is that printing's record: its own stats, traits and text.
    const card = cardForFace(sourced?.card ?? this.#deps.cardOf(cardId), shownFace);
    return { card, shownFace, art: sourced?.art ?? artFor(card, shownFace) ?? null };
  }

  /** Starts `url` loading into the (hidden) popover image; `#settled` hears how it went once it is decoded. */
  #load(url: string): void {
    if (this.#image.getAttribute("src") === url) return;
    const token = this.#token;
    this.#loaded = null;
    const settle = (ok: boolean): void => {
      if (token !== this.#token || this.#image.getAttribute("src") !== url) return;
      this.#loaded = { url, ok };
      this.#settled();
    };
    this.#image.onload = (): void => {
      // Decoded too, so the first frame it shows in is the whole picture rather than one still being painted.
      const image = this.#image;
      if (typeof image.decode === "function")
        image.decode().then(
          () => settle(true),
          // A decode that fails after the load (a scan the browser can't paint) counts as a scan that failed to load.
          () => settle(image.complete && image.naturalWidth > 0),
        );
      else settle(true);
    };
    this.#image.onerror = (): void => settle(false);
    this.#image.src = url;
  }

  /** A popover waiting for its scan finishes once it has settled (loaded, or failed). */
  #settled(): void {
    const loaded = this.#loaded;
    if (loaded && this.#finish) this.#finish(loaded.ok);
  }

  /** Shows the popover where it belongs, now that what it shows is whole. */
  #reveal(): void {
    // The wait is asynchronous: the page may have left, or something above it (an overlay, a dialog) opened meanwhile.
    const gone = this.#picture !== null && !this.#picture.isConnected;
    // Or the hover was turned off, or the window became a phone or tablet layout (only a held Inspect zoom shows there).
    const view = this.#deps.viewport();
    const off =
      this.#deps.scale() === "off" ||
      (this.#pinned === null &&
        (this.#deps.allowed?.() === false || formFactorFor(view.width, view.height) !== "desktop"));
    if (gone || off) {
      this.#clear();
      return;
    }
    this.#ready = true;
    this.#place();
  }

  #show(): void {
    this.#timer = null;
    const pending = this.#pending;
    this.#pending = null;
    if (!pending || this.#deps.allowed?.() === false) return;
    // The picture went in the delay (its page left): no popover for a screen that is gone.
    if (pending.picture instanceof Node && !pending.picture.isConnected) return;
    this.#picture = pending.picture instanceof Node ? pending.picture : null;
    const { cardId, face, rect } = pending.detail;
    this.#display(
      cardId,
      face,
      rect,
      () => {
        const cursor = this.#inPage({ ...this.#cursor, width: 0, height: 0 });
        return hoverPlacement(cursor, this.#size, this.#area());
      },
      pending.source?.(cardId, face),
    );
  }

  /**
   * Shows `cardId`'s picture (its generated face when it has none), drawn at `rect`, placed by `at`: once the picture is
   * loaded and decoded, or its wait ran out (#1138).
   */
  #display(
    cardId: string,
    face: unknown,
    rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
    at: () => { x: number; y: number },
    sourced?: HoverSourced,
  ): void {
    this.#at = at;
    const { card, shownFace, art } = this.#resolve(cardId, face, sourced);
    if (!art && !card) return;
    const token = this.#token;
    // No picture, or none that loads: the card's own generated face, when its record is known.
    // The window as it is when the popover shows: the scan's wait may have spanned a resize.
    const areaNow = (): Rect => this.#area();
    const generated = (): void => {
      if (token !== this.#token) return;
      // A scan that failed or is slow, and no record to draw a face from: nothing shows (until the scan lands).
      if (!card) {
        if (this.#finish === null) this.#shownFor = null;
        return;
      }
      this.#size = hoverCardSize(onTable, null, this.#deps.scale(), areaNow());
      this.#image.style.display = "none";
      this.#face?.remove();
      this.#face = renderGeneratedFace(faceModelOf(card, shownFace), this.#size.width, this.#size.height);
      this.#popover.append(this.#face);
      this.#reveal();
    };
    const onTable = this.#inPage({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    this.#size = hoverCardSize(onTable, null, this.#deps.scale(), areaNow());
    this.#shownFor = cardId;
    this.#builds += 1;
    this.#ready = false;
    if (!art) {
      generated();
      return;
    }
    const finish = (ok: boolean): void => {
      if (token !== this.#token) return;
      this.#finish = null;
      if (this.#wait !== null) clearTimeout(this.#wait);
      this.#wait = null;
      if (!ok) {
        generated();
        return;
      }
      // The scan's own shape sizes the popover, so a sideways scheme comes up sideways.
      const aspect = this.#image.naturalWidth / Math.max(1, this.#image.naturalHeight);
      this.#size = hoverCardSize(onTable, aspect, this.#deps.scale(), areaNow());
      this.#face?.remove();
      this.#face = null;
      this.#image.style.display = "block";
      this.#reveal();
    };
    this.#finish = finish;
    this.#load(art.url);
    const loaded = this.#loaded;
    if (loaded?.url === art.url) {
      finish(loaded.ok);
      return;
    }
    // A slow scan: the generated face stands in meanwhile, and the scan replaces it when it lands (`#finish` stays).
    this.#wait = setTimeout(() => {
      this.#wait = null;
      if (token === this.#token && !this.#ready) generated();
    }, HOVER_SCAN_WAIT_MS);
  }

  /** Bumped by every `#clear`: a load or a wait from an earlier hover finds it changed and does nothing. */
  #token = 0;
  /** The popover's contents are whole (its scan decoded, or its face drawn): it may show. */
  #ready = false;
  /** How the image's current `src` settled, once it has. */
  #loaded: { readonly url: string; readonly ok: boolean } | null = null;
  /** What finishes a popover waiting for its scan. */
  #finish: ((ok: boolean) => void) | null = null;
  #wait: ReturnType<typeof setTimeout> | null = null;

  #size: Size = { width: 0, height: 0 };
  #face: HTMLElement | null = null;

  /** Where the popover goes now: beside the pointer, or beside the pinned card. */
  #at: () => { x: number; y: number } = () => ({ x: 0, y: 0 });

  #place(): void {
    const at = this.#at();
    const scale = this.#pageScale();
    Object.assign(this.#popover.style, {
      display: "block",
      left: `${at.x * scale}px`,
      top: `${at.y * scale}px`,
      transform: scale === 1 ? "" : `scale(${scale})`,
      transformOrigin: scale === 1 ? "" : "0 0",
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
    if (this.#wait !== null) clearTimeout(this.#wait);
    this.#wait = null;
    this.#token += 1;
    this.#ready = false;
    this.#loaded = null;
    this.#finish = null;
    this.#pending = null;
    this.#shownFor = null;
    this.#pinShown = null;
    this.#picture = null;
    this.#face?.remove();
    this.#face = null;
    this.#image.removeAttribute("src");
    this.#popover.style.display = "none";
  }
}
