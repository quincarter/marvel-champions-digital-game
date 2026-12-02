/**
 * The room deck picker's two text fields (the search and the MarvelCDB link), heard on the page: each hands over the text
 * the picker takes, never the field's live draft (the region puts a covered field back to the last accepted text).
 */
export const SEARCH_FIELD = "search";
export const IMPORT_FIELD = "import-field";

export interface PickerFieldHooks {
  /** A field's new text (the search narrows the list; the link is kept for Import). */
  readonly text: (field: typeof SEARCH_FIELD | typeof IMPORT_FIELD, text: string) => void;
  /** Enter in the link field: import it. */
  readonly submit: (text: string) => void;
}

export function bindPickerFields(element: HTMLElement, hooks: PickerFieldHooks): () => void {
  const keyOf = (event: Event): string => (event.composedPath()[0] as HTMLElement | undefined)?.dataset?.stop ?? "";
  const onSearch = (event: Event): void => {
    const key = keyOf(event);
    if (key === SEARCH_FIELD || key === IMPORT_FIELD)
      hooks.text(key, (event as CustomEvent<{ value: string }>).detail.value);
  };
  const onSubmit = (event: Event): void => {
    if (keyOf(event) === IMPORT_FIELD) hooks.submit((event as CustomEvent<{ value: string }>).detail.value);
  };
  element.addEventListener("mc-search", onSearch);
  element.addEventListener("mc-submit", onSubmit);
  return () => {
    element.removeEventListener("mc-search", onSearch);
    element.removeEventListener("mc-submit", onSubmit);
  };
}
