/**
 * Which feature authored a control. Ownership is explicit, not read off the payload's shape: two features may both have a
 * `{ type: "back" }`, so "the nearest relay whose schema accepts it" can take a press that was authored for another
 * feature (a parent's control slotted into a child feature's element). A feature host (a `FeatureElement`, or any element
 * a `FeatureRelay` is attached to) registers itself with its feature's event name; a control is authored by the nearest
 * feature host whose shadow tree it sits in, which is a fact of where the template put it and does not change when the
 * control is slotted somewhere else. A relay takes a press only when its own feature authored the control.
 */
const hosts = new WeakMap<Element, string>();

/** Marks `host` as a screen element of the feature whose event is `event` (idempotent). */
export function registerFeatureHost(host: Element, event: string): void {
  hosts.set(host, event);
}

/** The feature host `host` is, or null. */
export function featureOfHost(host: Element): string | null {
  return hosts.get(host) ?? null;
}

/**
 * The event name of the feature that authored `control`: the nearest feature host up the chain of shadow roots the control
 * sits in (through components that are not feature hosts, such as an `@mc/ui` filter bar's own tree). Null when the
 * control is in light DOM with no feature host above it (a page's own tree, a test): nobody authored it, so the nearest
 * relay on its path keeps it, as before.
 */
export function authoringFeature(control: Element): string | null {
  let root: Node = control.getRootNode();
  while (root instanceof ShadowRoot) {
    const feature = hosts.get(root.host);
    if (feature !== undefined) return feature;
    root = root.host.getRootNode();
  }
  return null;
}

/** Whether a press raised by `control` is the feature `event`'s to take. */
export function isAuthoredBy(control: EventTarget | undefined, event: string): boolean {
  if (!(control instanceof Element)) return true;
  const feature = authoringFeature(control);
  return feature === null || feature === event;
}
