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
}

/** True when the page should flow. Not flowing: it flows once it overflows. Flowing: it stops only when the sharing layout
 * (natural height plus `slack`) would fit again, so a page never swaps back and forth. */
export function wantsFlow({ flow, client, content, slack }: PageFlowMeasure): boolean {
  if (client <= 0) return flow;
  return flow ? content + slack > client : content > client + 1;
}
