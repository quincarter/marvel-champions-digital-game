/**
 * Which text field of a panel has the caret now, kept from the fields' own focus events instead of found by looking.
 *
 * A screen's pad route stands aside while a field has the caret and lets B, A or Start take it out
 * (`scenes/text-field-escape.ts`), and both ask every frame. Answering by collecting the page's focus stops each frame
 * (a walk of the whole composed tree with a computed style per ancestor) kept Decks busy while idle (#1078). This holds
 * the one field element that said `focused: true` (`mc-search-focus`, `mc-field-focus`: bubbling and composed), so a
 * frame costs a property read.
 *
 * It cannot go stale: the reference is dropped when the field says it lost the caret, and read back only while the
 * element is still connected and still reports `focused` (a field removed by a redraw never sends a last blur; a
 * missed event is healed by the next read).
 */

/** A field with a caret to take out (`McSearchField`, `McTextField`). */
export type CaretElement = HTMLElement & { readonly focused?: boolean; blurInput?: () => void };

const FOCUS_EVENTS = ["mc-search-focus", "mc-field-focus"] as const;

export class ActiveCaret {
  #root: HTMLElement | null;
  #field: CaretElement | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
    for (const name of FOCUS_EVENTS) root.addEventListener(name, this.#onFocus as EventListener);
  }

  readonly #onFocus = (event: CustomEvent<{ focused: boolean }>): void => {
    const target = event.composedPath()[0];
    if (!(target instanceof HTMLElement)) return;
    if (event.detail.focused) this.#field = target as CaretElement;
    else if (this.#field === target) this.#field = null;
  };

  /** The field with the caret, or null: nothing focused, or the one that was has been removed or has let go. */
  get field(): CaretElement | null {
    const field = this.#field;
    if (!field) return null;
    if (!field.isConnected || field.focused === false) {
      this.#field = null;
      return null;
    }
    return field;
  }

  /** Whether a field has the caret. */
  get active(): boolean {
    return this.field !== null;
  }

  /** Forgets the field (a veil went up over the page): the route is no longer held for it. */
  release(): void {
    this.#field = null;
  }

  dispose(): void {
    const root = this.#root;
    if (root) for (const name of FOCUS_EVENTS) root.removeEventListener(name, this.#onFocus as EventListener);
    this.#root = null;
    this.#field = null;
  }
}
