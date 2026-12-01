/**
 * Taking the caret out of a page's text field on B, A or Start (and Escape). The blur runs once the press has finished, and
 * only on the field that had the caret when it was asked for: focus that moved on before the timer ran is left alone.
 */
export function blurFieldLater(field: Element, active: () => Element | null): void {
  setTimeout(() => {
    if (active() !== field) return;
    // A Lit text field takes the caret out through its host's `blurInput`; a plain field blurs itself.
    const root = field.getRootNode();
    const host = root instanceof ShadowRoot ? (root.host as Element & { blurInput?: () => void }) : undefined;
    if (host?.blurInput) host.blurInput();
    else (field as HTMLElement).blur?.();
  }, 0);
}
