/**
 * The Market: reached from Briefing (`briefing.ts`) whenever the between-games composer hits a Market-shaped pending choice
 * (`view/campaign-market-model.ts`'s `isMarketPendingChoice`): the "spend units to add a card from The Market" step MC16 p. 5 prints,
 * wherever a later campaign's own currency-priced choice lands in its graph. Nothing here reads `campaignId`: the redirect out of
 * Briefing and everything this screen draws is driven by the shape of the choice the engine actually asked.
 *
 * **The screen is a routed Lit page**, `mc-market-route` (`views/market/mc-market-route`), drawing `mc-market-page`
 * (`views/market/mc-market-page`) from the screen module (`market/screen.ts`: the model, the presses, the focus rules, Inspect and
 * the navigation). This scene draws nothing and runs no update: it exists so the scene-keyed machinery that knows "the Market is up"
 * keeps working unchanged (`goToScreen`'s fade and `scene.start`, the overlays' `from`, the platform Back, the e2e scene list). How
 * the visit bounces between Briefing and this screen, and how a cart is checked out, is in `market/flow.ts`.
 *
 * Layouts (#175, the owner's mockups of 2026-10-16): phone (wallets and chips pinned, one scrolling column), phone held sideways
 * (wallets and chips in a left pane, the tiers in two columns), an upright tablet (art and the printed line across the top, then
 * the pinned header over a two-column list) and a tablet on its side or desktop (art | wallets, chips and the list | This visit).
 */
import Phaser from "phaser";
import { SCENES } from "../keys.js";
import { SceneVisitSlot } from "../scene-visit.js";
import type { CampaignMarketData } from "./routes.js";

/** The visit in progress: the scene the page leaves through, and the run (and answers so far) it shops in. */
export const campaignMarketVisits = new SceneVisitSlot<CampaignMarketData>();

export class CampaignMarketScene extends Phaser.Scene {
  constructor() {
    super(SCENES.campaignMarket);
  }

  create(data: CampaignMarketData): void {
    // Phaser reuses this scene: nothing from the last visit carries over.
    campaignMarketVisits.open(this, data);
  }
}
