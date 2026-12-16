/**
 * The unlock splash page model: everything `views/unlock-splash/mc-unlock-splash-page` shows, from the splash the unlock path produced
 * (`view/unlock-splash-model.ts`, which owns what opened and what still needs beating), the pictures it leases and the reveal's
 * stage. The page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import type { ArtSource } from "../../../art/art-source.js";
import type { Picture } from "../../../art/pictures.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import type {
  UnlockBoxModel,
  UnlockHeroModel,
  UnlockScenarioModel,
  UnlockSplashPageModel,
} from "../../../components/unlock-splash/unlock-splash.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { campaignCoverPicture, villainPicture, type CampaignFrame } from "../../../ui/campaign-chrome.js";
import { formatCount } from "../../../view/number-format.js";
import type { UnlockSplash } from "../../../view/unlock-splash-model.js";
import { heroFace, sourcePicture } from "../briefing/pictures.js";

/** A box's art as the Saga draws its volume: its own cover, else its final villain (`saga/art.ts`'s `volumeArtOf`). */
const boxArtOf = (campaignId: string): Picture | ArtSource | null =>
  campaignCoverPicture(campaignId) ??
  villainPicture((CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1) as string | undefined) ?? campaignId);

export interface UnlocksPageInput {
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly splash: UnlockSplash;
  /** The reveal's stage now (`UNLOCK_STAGE`). */
  readonly stage: number;
  /** Motion is reduced: the page is already at its end state and nothing animates. */
  readonly reduced: boolean;
  readonly glyphs: { readonly primary: HintGlyph | null };
}

export function unlocksPageModelOf(input: UnlocksPageInput): UnlockSplashPageModel {
  const { splash, leases } = input;
  const boxes: UnlockBoxModel[] = splash.boxes.map((box) => ({
    key: box.campaignId,
    name: box.name,
    volume: t("saga.volume", { number: box.volume }),
    picture: sourcePicture(leases, boxArtOf(box.campaignId)),
  }));
  const heroes: UnlockHeroModel[] = splash.heroes.map((hero) => ({
    key: hero.identityCardId,
    cardId: hero.open ? hero.identityCardId : "",
    name: hero.name,
    picture: heroFace(leases, hero.identityCardId),
    open: hero.open,
    hint: hero.hint ?? "",
  }));
  const scenarios: UnlockScenarioModel[] = splash.scenarios.map((scenario) => ({
    key: scenario.scenarioId,
    name: scenario.name,
    picture: sourcePicture(leases, villainPicture(scenario.scenarioId)),
  }));
  const main = splash.boxes[0];
  return {
    phone: input.frame.phone,
    reduced: input.reduced,
    stage: input.stage,
    title: t("unlockSplash.title"),
    boxKicker: t("unlockSplash.newCampaign"),
    boxes,
    heroesLabel: t("unlockSplash.heroes"),
    heroes,
    scenariosLabel: t("unlockSplash.scenarios"),
    scenarios,
    rewards: {
      expert: splash.expertOpened ? t("unlockSplash.expert") : null,
      points: splash.points > 0 ? t("unlockSplash.points", { points: formatCount(splash.points) }) : null,
    },
    actions: {
      skip: t("unlockSplash.skip"),
      continueLabel: main ? t("unlockSplash.continue", { name: main.name }) : null,
      back: t("unlockSplash.back"),
      glyph: input.glyphs.primary,
    },
  };
}
