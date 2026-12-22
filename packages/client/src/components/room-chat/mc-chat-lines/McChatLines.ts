import { ThemeStyles, type ContextMenuModel } from "@mc/ui";
import { onHold } from "@mc/ui/tap";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { repeat } from "lit/directives/repeat.js";
import { screenSizeOf } from "../../../dom/screen-watch.js";
import { McChatLinesStyles } from "./mc-chat-lines.styles.js";
import type { ChatLinesModel } from "./mc-chat-lines.types.js";

/** How long the Copied / Couldn't copy line stays up. */
const STATUS_MS = 2000;

/** The control that really holds focus, through nested shadow roots. */
function deepActiveElement(): HTMLElement | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active instanceof HTMLElement ? active : null;
}

/**
 * # Chat lines
 * The room's chat lines in one natively scrolling column, mine in a heavier frame. A change of `model.toEnd` scrolls it to
 * the newest line. The column is a labelled `role="log"` (polite, additions only: a line that arrives is announced, the
 * history already there when the column is drawn is not), shared by the lobby and the dialog. The column is the `data-key` it is given (`list:chat`), which the pad's stick scrolls.
 *
 * @element mc-chat-lines
 * @prop model - The lines (`ChatLinesModel`).
 * Right-click or a touch hold on a line opens an `mc-context-menu` with "Copy" (a bottom sheet on touch or a narrow
 * viewport) when `model.copy` is set.
 *
 * @attr list-key - The scroller's `data-key` ("list:chat").
 */
export class McChatLines extends LitElement {
  static override styles = [ThemeStyles, McChatLinesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    listKey: { type: String, attribute: "list-key" },
    menu: { state: true },
    status: { state: true },
  };

  declare model: ChatLinesModel;
  declare listKey: string;
  /** The open menu, with the text its Copy writes (the selection or the line, taken when it opened). */
  declare menu: (ContextMenuModel & { text: string }) | null;
  /** The brief "Copied" / "Couldn't copy" the polite status line says, `""` when quiet. */
  declare status: string;
  #statusTimer: ReturnType<typeof setTimeout> | null = null;
  #statusSet: ReturnType<typeof setTimeout> | null = null;
  /** The latest copy attempt: an older one that settles later, or one still pending at disconnect, says nothing. */
  #copyAttempt = 0;
  #stopHold: (() => void) | null = null;
  /** The last press on a line: a hold's own event has no path left once it is dispatched. */
  #down: { lineId: string | null; x: number; y: number; touch: boolean } | null = null;
  #returnFocus: HTMLElement | null = null;

  constructor() {
    super();
    this.model = { lines: [], empty: "", toEnd: 0 };
    this.listKey = "list:chat";
    this.menu = null;
    this.status = "";
  }

  /** The scrolling column. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".list");
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A reconnect re-arms what disconnect took down (the list is already drawn then).
    if (this.hasUpdated) this.#arm();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#stopHold?.();
    this.#stopHold = null;
    this.#copyAttempt += 1;
    if (this.#statusTimer) clearTimeout(this.#statusTimer);
    if (this.#statusSet) clearTimeout(this.#statusSet);
    this.#statusTimer = null;
    this.#statusSet = null;
    // With its fade cancelled, a shown status would otherwise stay up for good if this element is put back.
    this.status = "";
    this.scroller?.removeEventListener("pointerdown", this.#onDown, true);
  }

  #arm(): void {
    const list = this.scroller;
    if (!list || this.#stopHold) return;
    list.addEventListener("pointerdown", this.#onDown, true);
    // onHold keeps a hold from firing while the column scrolls (its slop and scroll-offset checks). A mouse opens the
    // menu with its right button only (`contextmenu`), never by holding the left one; and a right-click that has no
    // menu to open is left to the browser.
    this.#stopHold = onHold(list, (event) => this.#open(event), {
      arm: (event) => event.pointerType !== "mouse",
      menu: (event) => !!this.model.copy && this.#lineOf(event) !== null,
    });
  }

  #lineOf(event: Event): HTMLElement | null {
    const hit = event.composedPath().find((n) => n instanceof HTMLElement && n.classList.contains("line"));
    return (hit as HTMLElement | undefined) ?? null;
  }

  /** The press that may become a hold: noted at the line, in capture so nothing upstream hides it. */
  #onDown = (event: PointerEvent): void => {
    const line = this.#lineOf(event);
    this.#down = {
      lineId: line?.dataset.id ?? null,
      x: event.clientX,
      y: event.clientY,
      touch: event.pointerType === "touch" || event.pointerType === "pen",
    };
  };

  /** A right-click or a touch hold on a line (iOS never raises `contextmenu` for a long press, so `onHold`). */
  #open(event: Event): boolean {
    const copy = this.model.copy;
    if (!copy) return false;
    const pointer = event as PointerEvent;
    const line = this.#lineOf(event);
    const down = this.#down;
    const lineId = line?.dataset.id ?? (event.type === "contextmenu" ? null : (down?.lineId ?? null));
    if (!lineId) return false;
    const touch = event.type === "contextmenu" ? pointer.pointerType === "touch" || !!down?.touch : !!down?.touch;
    const sheet = touch || screenSizeOf(this).width < 600;
    this.#returnFocus = deepActiveElement();
    const at = event.type === "contextmenu" ? pointer : (down ?? { x: 0, y: 0 });
    this.menu = {
      text: this.#copyText(lineId),
      x: "clientX" in at ? at.clientX : at.x,
      y: "clientY" in at ? at.clientY : at.y,
      items: [{ key: "copy", label: copy }],
      label: copy,
      sheet,
      ...(this.model.cancel ? { cancel: this.model.cancel } : {}),
    };
    return true;
  }

  /**
   * The selected text when the whole selection lies inside `line`, else "". Chromium and WebKit retarget `getSelection()`
   * ranges out of a shadow tree, so the composed ranges (or the shadow root's own selection) say where it really is.
   */
  #selectionWithin(line: HTMLElement): string {
    const sel = window.getSelection?.();
    const text = sel?.toString() ?? "";
    const root = this.shadowRoot;
    if (!sel || !root || text.trim() === "") return "";
    type Bounds = { readonly startContainer: Node; readonly endContainer: Node };
    let ranges: Bounds[] = [];
    const composed = (sel as Selection & { getComposedRanges?: (...args: unknown[]) => Bounds[] }).getComposedRanges;
    if (typeof composed === "function") {
      try {
        ranges = composed.call(sel, { shadowRoots: [root] });
      } catch {
        ranges = composed.call(sel, root); // older Safari takes the roots as separate arguments
      }
    } else {
      const own = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection?.() ?? sel;
      for (let i = 0; i < own.rangeCount; i += 1) ranges.push(own.getRangeAt(i));
    }
    const inside =
      ranges.length > 0 && ranges.every((r) => line.contains(r.startContainer) && line.contains(r.endContainer));
    return inside ? text : "";
  }

  /** What Copy writes: the selection if it lies inside the line, else the line's message (without the name). */
  #copyText(lineId: string): string {
    const line = this.shadowRoot?.querySelector<HTMLElement>(`.line[data-id="${CSS.escape(lineId)}"]`);
    const selected = line ? this.#selectionWithin(line) : "";
    return selected || (this.model.lines.find((l) => l.id === lineId)?.text ?? "");
  }

  #onMenu(event: CustomEvent<{ key: string }>): void {
    event.stopPropagation();
    const text = this.menu?.text ?? "";
    this.menu = null;
    const back = this.#returnFocus;
    this.#returnFocus = null;
    const refocus = (): void => {
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
    refocus();
    if (event.detail.key !== "copy" || !text) return;
    // No refocus when the write settles: the player may have moved on by then (#1362 review). The fallback puts back
    // only the focus its own scratch field took.
    const attempt = ++this.#copyAttempt;
    void this.#write(text, attempt).then((ok) => {
      if (attempt !== this.#copyAttempt || !this.isConnected) return;
      this.#say(ok ? this.model.copied : this.model.copyFailed);
    });
  }

  /** The clipboard API, else the old `execCommand("copy")` on a scratch field; false when both fail. */
  async #write(text: string, attempt: number): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to the old route. After the await, Firefox refuses `execCommand("copy")` (no user gesture left),
      // so there a rejected write honestly says it couldn't copy.
    }
    // A newer copy (or the chat closing) since this one began: its late fallback must not put older text on the clipboard.
    if (attempt !== this.#copyAttempt || !this.isConnected) return false;
    const scratch = document.createElement("textarea");
    scratch.className = "scratch";
    scratch.value = text;
    scratch.setAttribute("readonly", "");
    scratch.setAttribute("aria-hidden", "true");
    scratch.tabIndex = -1;
    // Whatever has focus now (the player may have moved on while the clipboard API was refusing) gets it back.
    const before = deepActiveElement();
    this.renderRoot.append(scratch);
    try {
      scratch.select();
      return document.execCommand?.("copy") === true;
    } catch {
      return false;
    } finally {
      const took = deepActiveElement() === scratch;
      scratch.remove();
      if (took && before?.isConnected) before.focus({ preventScroll: true });
    }
  }

  /** A few seconds of polite status, then quiet. */
  #say(words: string | undefined): void {
    if (!words) return;
    // Cleared first and set a moment later, so a second Copy is announced again.
    this.status = "";
    if (this.#statusSet) clearTimeout(this.#statusSet);
    this.#statusSet = setTimeout(() => {
      this.status = words;
      this.#statusSet = null;
    }, 30);
    if (this.#statusTimer) clearTimeout(this.#statusTimer);
    this.#statusTimer = setTimeout(() => {
      this.status = "";
      this.#statusTimer = null;
    }, STATUS_MS);
  }

  protected override firstUpdated(): void {
    this.#arm();
  }

  protected override updated(changed: PropertyValues): void {
    const list = this.scroller;
    if (!list || !changed.has("model")) return;
    const before = (changed.get("model") as ChatLinesModel | undefined)?.toEnd;
    if (before === undefined || before !== this.model.toEnd) list.scrollTop = list.scrollHeight;
  }

  override render() {
    const { lines, empty } = this.model;
    return html`<div
        class="list scroller"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label=${ifDefined(this.model.label)}
        tabindex="-1"
        data-key=${this.listKey}
      >
        ${
          lines.length === 0
            ? html`<span class="empty">${empty}</span>`
            : repeat(
                lines,
                (line) => line.id,
                (line) =>
                  html`<div
                    class="line"
                    data-id=${line.id}
                    ?data-mine=${line.mine}
                    ?data-server=${line.server === true}
                  >
                    <span>${line.who}: ${line.text}</span>
                  </div>`,
              )
        }
      </div>
      <div class="status" role="status" aria-live="polite" ?data-show=${this.status !== ""}>${this.status}</div>
      <mc-context-menu .model=${this.menu} @mc-activate=${(e: CustomEvent<{ key: string }>) => this.#onMenu(e)}>
      </mc-context-menu>`;
  }
}
