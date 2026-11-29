/**
 * The rendered (composed) tree of a page of custom elements, which is not what `querySelectorAll` walks. A light-DOM child
 * of a shadow host is drawn only where a `<slot>` takes it in: with no matching slot it is not rendered at all, and a
 * slot's own children are its fallback, drawn only while nothing is assigned. Walking the light tree and every shadow root
 * together would see the invisible child (and a fallback behind an assigned node), so a stop, a settle or any other read of
 * "what is on the page" asks this one walker instead (`element-stops.ts`, `element-settle.ts`).
 */

/** The elements drawn under `root`, in composed document order (`root` itself is not included). */
export function composedElements(root: ParentNode): Element[] {
  const found: Element[] = [];
  const visitChildren = (parent: ParentNode): void => {
    for (const child of parent.children) visit(child);
  };
  const visit = (element: Element): void => {
    found.push(element);
    if (element.shadowRoot) {
      // The host's own light children are drawn only through the slots of its shadow tree.
      visitChildren(element.shadowRoot);
      return;
    }
    if (element instanceof HTMLSlotElement) {
      // Assigned TEXT counts too: a slot given only text has no fallback drawn, and no element to visit.
      const assigned = element.assignedNodes();
      if (assigned.length > 0) {
        for (const node of assigned) if (node instanceof Element) visit(node);
      } else visitChildren(element);
      return;
    }
    visitChildren(element);
  };
  if (root instanceof Element && root.shadowRoot) visitChildren(root.shadowRoot);
  else visitChildren(root);
  return found;
}

/** `root` itself (when it is an element) and then everything drawn under it. */
export function composedSelfAndElements(root: ParentNode): Element[] {
  return root instanceof Element ? [root, ...composedElements(root)] : composedElements(root);
}
