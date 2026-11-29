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

function setFlag(host: HTMLElement, name: string, value: boolean | undefined): void {
  if (value === undefined) host.removeAttribute(name);
  else host.setAttribute(name, value ? "true" : "false");
}

/**
 * Applies `semantics` to `host`. A `role` the owner set by hand is kept (only a role this function wrote is replaced).
 * `own.applied` remembers what it wrote.
 */
export function syncSemantics(host: HTMLElement, semantics: PressSemantics, own: { applied: string | null }): void {
  const current = host.getAttribute("role");
  if (current === null || current === own.applied) {
    host.setAttribute("role", semantics.role);
    own.applied = semantics.role;
  }
  setFlag(host, "aria-checked", semantics.checked);
  setFlag(host, "aria-pressed", semantics.pressed);
  setFlag(host, "aria-disabled", semantics.disabled ? true : undefined);
  setFlag(host, "aria-readonly", semantics.readonly ? true : undefined);
}
