/**
 * Enter or Space on a control that has real focus does what the page's Enter does to it (`click()`), not only what a tap
 * does. The page's focus service puts DOM focus on the stop it rings, so its Enter reaches the control first; a card picture
 * whose tap does nothing (Inspect is its one action) would otherwise swallow the key (`McPress` answers Enter on its own
 * focus and stops it there). Heard in the capture phase on the control itself, ahead of `McPress`'s own listener.
 */
export function enterAsClick(element: HTMLElement): void {
  element.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      // Only the control's own focus: a native control inside it answers its own keys.
      if (event.composedPath()[0] !== element) return;
      event.preventDefault();
      // One key, one activation: neither the control's own press nor the focus service hears it again.
      event.stopImmediatePropagation();
      element.click();
    },
    { capture: true },
  );
}
