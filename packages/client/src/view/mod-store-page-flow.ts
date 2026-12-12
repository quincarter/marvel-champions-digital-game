/**
 * When a pack's page stops sharing its height between the description and the gallery and lets them run at their natural
 * height (one scroller, the page, instead of three that trap a swipe). Pure: the element measures, this decides.
 */

/** What the element measured. `content` is the height the parts take at their natural size; `slack` is what the sharing
 * layout would add on top of it (the description's and the gallery's minimum heights where their content is shorter). */
export interface PageFlowMeasure {
  readonly flow: boolean;
  /** The scroller's visible height. */
  readonly client: number;
  /** While not flowing: the scroller's scrollHeight. While flowing: the parts' natural total. */
  readonly content: number;
  readonly slack: number;
  /** Not flowing: the description or the gallery has more than its share of the height shows, so it scrolls on its own. */
  readonly inner: boolean;
  /** Flowing: at this very size the sharing layout had such a part. */
  readonly innerHere: boolean;
}

/** True when the page should flow. Not flowing: it flows once it, or a part in it, overflows. Flowing: it stops only when the
 * sharing layout (natural height plus `slack`) would fit again and was not found to cut a part at this size, so a page never
 * swaps back and forth. */
export function wantsFlow({ flow, client, content, slack, inner, innerHere }: PageFlowMeasure): boolean {
  if (client <= 0) return flow;
  return flow ? innerHere || content + slack > client : inner || content > client + 1;
}
