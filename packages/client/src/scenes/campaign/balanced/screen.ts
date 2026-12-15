/**
 * The Balanced prompt of one visit (issue #609): the choice (Play as normal or Rebalance, with its toggles), the page's
 * `mc-balanced` presses, the focus rules and the navigation. Everything it says and every verdict comes from
 * `view/campaign-balanced-model.ts`. The routed page (`mc-balanced-route`) draws what `paint` sets; the scene is only
 * its identity. The body scrolls natively; Continue lives in the action bar, outside it.
 */
import { BALANCED_EVENT, type BalancedEvent } from "../../../components/balanced/balanced.types.js";
import { inputDevice } from "../../../platform/input-device.js";
import { openExternal } from "../../../platform/platform.js";
import { balancedChangeDefaults } from "../../../packs/game-packs.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import {
  balancedStartOf,
  balancedStopOrder,
  BALANCED_CREDIT,
  startingChoice,
  withBalanced,
  withToggle,
  type BalancedChoice,
} from "../../../view/campaign-balanced-model.js";
import "../../../views/balanced/mc-balanced-page/mc-balanced-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignBalancedData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { balancedPageModelOf } from "./page-model.js";

export function startBalancedScreen(
  start: CampaignRouteStart<"mc-balanced-page", CampaignBalancedData>,
): CampaignScreenView<"mc-balanced-page"> {
  const { scene, data, host, hints } = start;
  // The GMW Fixes checklist's switched-on changes start ticked (issue #1443); the player can still change them here.
  let choice: BalancedChoice = startingChoice(balancedChangeDefaults());

  const back = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignCover, { campaignId: data.campaignId }));
  };

  const next = (): void => {
    const balanced = balancedStartOf(choice);
    void host.navigate(() =>
      requestScreenAsync(scene, SCENES.campaignRoster, {
        campaignId: data.campaignId,
        ...(data.expertCampaign ? { expertCampaign: true } : {}),
        ...(balanced ? { balanced } : {}),
      }),
    );
  };

  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  const heard = (detail: BalancedEvent): void => {
    switch (detail.type) {
      case "back":
        return back();
      case "continue":
        return next();
      case "credit":
        return openExternal(BALANCED_CREDIT.url);
      case "mode":
        if (choice.balanced === detail.balanced) return;
        choice = withBalanced(choice, detail.balanced);
        return host.draw();
      case "toggle":
        choice = withToggle(choice, detail.id as Parameters<typeof withToggle>[1]);
        return host.draw();
    }
  };

  host.element.addEventListener(BALANCED_EVENT, (event) => heard(event.detail));
  // Play as normal is where a controller or keyboard starts; a mouse or touch has no ring to show.
  void host.after(() => {
    const mode = inputDevice().mode;
    if (mode === "pad" || mode === "keyboard") host.route.focusKey("mode-normal");
  });

  return {
    paint: (page, leases, frame) => {
      page.model = balancedPageModelOf({
        frame,
        leases,
        campaignId: data.campaignId,
        choice,
        expert: data.expertCampaign === true,
        glyphs: { back: hints.glyph("back"), cta: hints.glyph("confirm") },
      });
    },
    // The page order, with Rebalance's toggles only while Rebalance is picked.
    arrange: (keys) => balancedStopOrder(choice).filter((key) => keys.includes(key)),
    focus: () => ({
      onCancel: back,
      // Start and A with nothing focused: Continue to the roster.
      primary: () => "cta",
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * 400),
    }),
  };
}
