/**
 * The Balanced prompt (issue #609): shown when a Galaxy's Most Wanted campaign is started, before the Roster. Play as
 * normal (the default) or Rebalance the campaign, with the changes listed and optional toggles that put some
 * challenge back. Everything it says and every verdict comes from `view/campaign-balanced-model.ts`.
 *
 * The whole screen is one page element over the canvas (`views/balanced/mc-balanced-page`, mounted by the shared campaign host,
 * `shared/campaign-host.ts`), taking one typed model (`balanced/page-model.ts`) and raising one typed event, `mc-balanced`. This scene is
 * the thin owner: the choice, the focus route and navigation. The body scrolls natively; Continue lives in the action bar, outside it.
 */
import Phaser from "phaser";
import { BALANCED_EVENT, type BalancedEvent } from "../../components/balanced/balanced.types.js";
import { inputDevice } from "../../platform/input-device.js";
import { openExternal } from "../../platform/platform.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import {
  balancedStartOf,
  balancedStopOrder,
  BALANCED_CREDIT,
  NORMAL_CHOICE,
  withBalanced,
  withToggle,
  type BalancedChoice,
} from "../../view/campaign-balanced-model.js";
import "../../views/balanced/mc-balanced-page/mc-balanced-page.js";
import { SCENES } from "../keys.js";
import { balancedPageModelOf } from "./balanced/page-model.js";
import { BriefingHints } from "./briefing/hints.js";
import { CampaignHost } from "./shared/campaign-host.js";
import type { CampaignBalancedData } from "./routes.js";

export class CampaignBalancedScene extends Phaser.Scene {
  #data: CampaignBalancedData = { campaignId: "" };
  #choice: BalancedChoice = NORMAL_CHOICE;
  #hints: BriefingHints | null = null;
  #firstDraw = true;
  readonly #host: CampaignHost<"mc-balanced-page"> = new CampaignHost(this, {
    tag: "mc-balanced-page",
    paint: (page, leases) => {
      page.model = balancedPageModelOf({
        scene: this,
        leases,
        campaignId: this.#data.campaignId,
        choice: this.#choice,
        expert: this.#data.expertCampaign === true,
        glyphs: { back: this.#hints?.glyph("back") ?? null, cta: this.#hints?.glyph("confirm") ?? null },
      });
    },
    // The page order, with Rebalance's toggles only while Rebalance is picked.
    arrange: (keys) => balancedStopOrder(this.#choice).filter((key) => keys.includes(key)),
    route: () => ({
      onCancel: () => this.#back(),
      // Start and A with nothing focused: Continue to the roster.
      primary: () => "cta",
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onPage: (direction) => this.#scrollBy(direction * 400),
    }),
  });

  constructor() {
    super(SCENES.campaignBalanced);
  }

  create(data: CampaignBalancedData): void {
    this.#data = data;
    this.#choice = NORMAL_CHOICE;
    this.#firstDraw = true;
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    const host = this.#host;
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
    });
    host.element.addEventListener(BALANCED_EVENT, (event) => this.#heard(event.detail));
    // The host draws only for a running scene, which this one is from its first update.
    this.events.once(Phaser.Scenes.Events.UPDATE, () => {
      host.draw();
      // Play as normal is where a controller or keyboard starts; a mouse or touch has no ring to show.
      void host.after(() => {
        if (!this.#firstDraw) return;
        this.#firstDraw = false;
        const mode = inputDevice().mode;
        if (mode === "pad" || mode === "keyboard") host.route.focusKey("mode-normal");
      });
    });
    fadeScreenIn(this);
  }

  #heard(detail: BalancedEvent): void {
    switch (detail.type) {
      case "back":
        return this.#back();
      case "continue":
        return this.#continue();
      case "credit":
        return openExternal(BALANCED_CREDIT.url);
      case "mode":
        if (this.#choice.balanced === detail.balanced) return;
        this.#choice = withBalanced(this.#choice, detail.balanced);
        return this.#host.draw();
      case "toggle":
        this.#choice = withToggle(this.#choice, detail.id as Parameters<typeof withToggle>[1]);
        return this.#host.draw();
    }
  }

  #back(): void {
    void this.#host.navigate(() =>
      requestScreenAsync(this, SCENES.campaignCover, { campaignId: this.#data.campaignId }),
    );
  }

  #continue(): void {
    const balanced = balancedStartOf(this.#choice);
    void this.#host.navigate(() =>
      requestScreenAsync(this, SCENES.campaignRoster, {
        campaignId: this.#data.campaignId,
        ...(this.#data.expertCampaign ? { expertCampaign: true } : {}),
        ...(balanced ? { balanced } : {}),
      }),
    );
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }
}
