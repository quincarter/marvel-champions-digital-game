/** What a pressable control says to assistive technology; one place applies it, so no control invents its own. */
export interface PressSemantics {
  /** `button`, `checkbox`, `switch`, `link`... */
  readonly role: string;
  /** A checkbox / switch state (`aria-checked`); leave out where there is none. */
  readonly checked?: boolean;
  /** A toggle button's state (`aria-pressed`); leave out where there is none. */
  readonly pressed?: boolean;
  /** Unavailable (`aria-disabled`): the control stays in the tree and says it is inert. */
  readonly disabled?: boolean;
  /** A state to read, not to change (`aria-readonly`). */
  readonly readonly?: boolean;
}

/** What `syncSemantics` wrote on a host, so it only ever replaces or removes its own attributes. */
export interface SemanticsOwnership {
  readonly written: Map<string, string>;
}

export const newOwnership = (): SemanticsOwnership => ({ written: new Map() });

/**
 * Sets (or, for `null`, removes) one attribute, unless the owner of the element put a different value there by hand
 * (`<mc-chip aria-pressed="true">`, a role set in `connectedCallback`): a hand-set attribute is the owner's and is kept.
 */
function sync(host: HTMLElement, own: SemanticsOwnership, name: string, value: string | null): void {
  const current = host.getAttribute(name);
  const mine = own.written.get(name) ?? null;
  if (current !== null && current !== mine) return;
  if (value === null) {
    if (current !== null) host.removeAttribute(name);
    own.written.delete(name);
  } else {
    host.setAttribute(name, value);
    own.written.set(name, value);
  }
}

const flag = (value: boolean | undefined): string | null => (value === undefined ? null : value ? "true" : "false");

/** Applies `semantics` to `host`; `own` remembers what it wrote (one per host). */
export function syncSemantics(host: HTMLElement, semantics: PressSemantics, own: SemanticsOwnership): void {
  sync(host, own, "role", semantics.role);
  sync(host, own, "aria-checked", flag(semantics.checked));
  sync(host, own, "aria-pressed", flag(semantics.pressed));
  sync(host, own, "aria-disabled", semantics.disabled ? "true" : null);
  sync(host, own, "aria-readonly", semantics.readonly ? "true" : null);
}
