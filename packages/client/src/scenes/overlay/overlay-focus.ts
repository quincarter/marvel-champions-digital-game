/**
 * A pop-up's first caret (`PresentOptions.focus`): the one place an overlay puts the caret in a field when it opens. It
 * runs after the whole composed tree has rendered for the current draw (`OverlayScene.present`), and only while the scene
 * still owns input: a pop-up opened over it, a close under way or a stopped scene gets no late focus that would steal the
 * caret from the pop-up on top.
 */
export interface FirstFocusable {
  focusInput(): void;
}

/** Puts the caret in `field` when `owns()` holds; returns whether it did (the caller does not ask twice). */
export function takeFirstFocus(owns: () => boolean, pick: () => FirstFocusable | null | undefined): boolean {
  if (!owns()) return false;
  const field = pick();
  if (!field) return false;
  field.focusInput();
  return true;
}

/**
 * Whether the route moving to this stop may also give it the browser's real focus: not a text field (the caret goes in on
 * Enter, never on a controller step) and not an element that cannot be focused at all.
 */
export function focusableByRoute(element: HTMLElement): boolean {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element.isContentEditable)
    return false;
  if (typeof (element as { focusInput?: unknown }).focusInput === "function") return false;
  return typeof element.focus === "function";
}
