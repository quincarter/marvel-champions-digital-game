/**
 * Which feature host authored a control. Ownership is explicit, not read off the payload's shape: two features may both
 * have a `{ type: "back" }`, so "the nearest relay whose schema accepts it" can take a press that was authored for
 * another feature (a parent's control slotted into a child feature's element), and a payload that merely validates is not
 * proof of origin. A feature host (a `FeatureElement`, or any element a `FeatureRelay` is attached to) registers itself
 * with its feature's event name. A control is authored by one host INSTANCE:
 *
 * - the control that is itself a host (an element raising its own press);
 * - else the host of the shadow root the control sits in, if that is one (the authoring root wins over any light-DOM
 *   ancestor, even an opted-in one). That is a fact of where the template put it and does not change when the control is
 *   slotted somewhere else, so a parent's control slotted into a child feature, opted in or not, is the parent's;
 * - else, only for a host that registered with `lightDom: true`, the nearest such host above it in the same tree (a page
 *   that authors its own light-DOM children). A host that did not opt in never owns a light-DOM control. Where neither
 *   applies the walk goes up through components that are not hosts (an `@mc/ui` filter bar's own tree) and asks again.
 *
 * Nested hosts of the same feature are separate instances: the nearer one owns what is in its tree, and the outer one
 * owns nothing the inner one authored, whatever the event name. A control nobody authored (a page's own tree with no
 * opted-in host above it, a foreign element) is unknown, and no relay takes it: it bubbles to whoever does own it.
 */
interface HostEntry {
  readonly event: string;
  readonly lightDom: boolean;
}
const hosts = new WeakMap<Element, HostEntry>();

export interface FeatureHostOptions {
  /** The host authors the controls in its own light DOM (slotted children it put there itself). Default: false. */
  readonly lightDom?: boolean | undefined;
}

/** Marks `host` as a screen element of the feature whose event is `event` (idempotent). */
export function registerFeatureHost(host: Element, event: string, options: FeatureHostOptions = {}): void {
  hosts.set(host, { event, lightDom: options.lightDom === true });
}

/** The feature host `host` is, or null. */
export function featureOfHost(host: Element): string | null {
  return hosts.get(host)?.event ?? null;
}

/** The host instance that authored `control` and its feature's event name, or null when nobody did. */
export function authoringHost(control: Element): { readonly host: Element; readonly feature: string } | null {
  const self = hosts.get(control);
  if (self) return { host: control, feature: self.event };
  let node: Element = control;
  for (;;) {
    // The authoring shadow root wins: a template that put the control into an opted-in host's light DOM still authored it.
    const root = node.getRootNode();
    const rooted = root instanceof ShadowRoot ? hosts.get(root.host) : undefined;
    if (rooted) return { host: (root as ShadowRoot).host, feature: rooted.event };
    for (let up = node.parentElement; up; up = up.parentElement) {
      const entry = hosts.get(up);
      if (entry?.lightDom) return { host: up, feature: entry.event };
    }
    if (!(root instanceof ShadowRoot)) return null;
    node = root.host;
  }
}

/** The event name of the feature that authored `control`, or null when nobody did. */
export function authoringFeature(control: Element): string | null {
  return authoringHost(control)?.feature ?? null;
}

/** Whether a press raised by `control` is `host`'s to take: `host` itself authored it, not a feature of the same name. */
export function isAuthoredBy(control: EventTarget | undefined, host: Element): boolean {
  return control instanceof Element && authoringHost(control)?.host === host;
}
