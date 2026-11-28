/**
 * The registry of every screen's typed event: one entry per feature event name, the detail it carries. Each feature's
 * `*.types.ts` adds its own line by declaration merging (`[PAUSE_EVENT]: PauseEventDetail`), so a screen's name and its
 * detail are declared together, once. Two things are checked from it:
 *
 * - `FeatureRelay<D>` takes only a name registered with exactly that detail, so a relay cannot raise a screen's event
 *   under another screen's name or with another screen's union.
 * - `addEventListener("mc-pause", (event) => event.detail)` gives `event` as `CustomEvent<PauseEventDetail>` with no
 *   cast (the registry feeds `HTMLElementEventMap`).
 */
declare global {
  // oxlint-disable-next-line typescript/no-empty-interface -- filled by each feature's declaration merge
  interface FeatureEvents {}

  type FeatureEventMap = { [N in keyof FeatureEvents]: CustomEvent<FeatureEvents[N]> };

  interface HTMLElementEventMap extends FeatureEventMap {}
}

/** The registered event names whose detail is exactly `D`. */
export type FeatureEventName<D> = {
  [N in keyof FeatureEvents]: [FeatureEvents[N]] extends [D] ? ([D] extends [FeatureEvents[N]] ? N : never) : never;
}[keyof FeatureEvents] &
  string;

export {};
