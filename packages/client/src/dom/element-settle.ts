/**
 * Waits until a page of custom elements has finished rendering: its own update, then its children's (which only exist, or
 * only changed, once their parent rendered), through open shadow roots, to any depth. A scene calls it after setting a
 * page's properties and before it reads the page's focus stops or rects (`dom/element-stops.ts`). This is the one
 * render-settle helper: it stops on a stable tree (a pass that finds no update in flight and no element it has not
 * already seen), so a deeply composed page settles in as many passes as it has levels, not a fixed four.
 *
 * `isCurrent` is the scene's lifecycle guard (its draw generation, its alive flag): once it returns false the wait ends
 * early and the promise resolves false, so a stale callback never wires a page that was redrawn or torn down meanwhile.
 */
const MAX_PASSES = 64;

interface Updating extends Element {
  readonly updateComplete: Promise<unknown>;
  readonly isUpdatePending?: boolean;
}

const isUpdating = (element: Element): element is Updating =>
  "updateComplete" in element && (element as { updateComplete?: unknown }).updateComplete instanceof Promise;

/** Every element under (and including) `root` that renders through Lit, shadow roots included. */
function updatingUnder(root: ParentNode): Updating[] {
  const found: Updating[] = [];
  const visit = (node: ParentNode): void => {
    for (const element of node.querySelectorAll("*")) {
      if (isUpdating(element)) found.push(element);
      if (element.shadowRoot) visit(element.shadowRoot);
    }
  };
  if (root instanceof Element) {
    if (isUpdating(root)) found.push(root);
    if (root.shadowRoot) visit(root.shadowRoot);
  }
  visit(root);
  return found;
}

/**
 * Resolves true once the tree under `root` is stable (and `isCurrent`, if given, still holds); false when `isCurrent`
 * stopped holding or the pass budget ran out with the tree still updating.
 */
export async function settleElements(root: ParentNode, isCurrent: () => boolean = () => true): Promise<boolean> {
  let seen = new Set<Updating>();
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    if (!isCurrent()) return false;
    const now = updatingUnder(root);
    const fresh = now.filter((element) => !seen.has(element));
    const pending = now.filter((element) => element.isUpdatePending);
    if (fresh.length === 0 && pending.length === 0 && pass > 0) return true;
    seen = new Set(now);
    await Promise.all(now.map((element) => element.updateComplete));
  }
  // The budget ran out with the tree still updating (an element that asks for another update every time it renders): not
  // stable, so not a success. The caller must not read focus stops or rects from it as if it were.
  return false;
}
