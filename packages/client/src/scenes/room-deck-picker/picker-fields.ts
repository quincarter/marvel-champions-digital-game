/**
 * The room deck picker's two text fields (the search and the MarvelCDB link), heard on the page: each hands over the text
 * the picker takes, never the field's live draft (the region puts a covered field back to the last accepted text), and the
 * caret going in or out says whether the focus route stands aside while typing.
 */
export const SEARCH_FIELD = "search";
export const IMPORT_FIELD = "import-field";

export interface PickerFieldHooks {
  /** A field's new text (the search narrows the list; the link is kept for Import). */
  readonly text: (field: typeof SEARCH_FIELD | typeof IMPORT_FIELD, text: string) => void;
  /** Enter in the link field: import it. */
  readonly submit: (text: string) => void;
  /** The caret went into or out of a field. */
  readonly typing: (typing: boolean) => void;
}

export function bindPickerFields(element: HTMLElement, hooks: PickerFieldHooks): void {
  const keyOf = (event: Event): string => (event.composedPath()[0] as HTMLElement | undefined)?.dataset?.stop ?? "";
  element.addEventListener("mc-search-focus", (event) => {
    hooks.typing((event as CustomEvent<{ focused: boolean }>).detail.focused);
  });
  element.addEventListener("mc-search", (event) => {
    const key = keyOf(event);
    if (key === SEARCH_FIELD || key === IMPORT_FIELD)
      hooks.text(key, (event as CustomEvent<{ value: string }>).detail.value);
  });
  element.addEventListener("mc-submit", (event) => {
    if (keyOf(event) === IMPORT_FIELD) hooks.submit((event as CustomEvent<{ value: string }>).detail.value);
  });
}
