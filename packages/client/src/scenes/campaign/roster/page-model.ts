/**
 * The Roster page model: everything `views/roster/mc-roster-page` shows, from the scene's state and the roster view model
 * (`view/campaign-roster-model.ts`, which owns every rule this screen enforces: one to four seats, unique identities, deck legality).
 * The page and its elements render this and decide nothing.
 */
import type { HintGlyph, PictureSource } from "@mc/ui";
import type {
  RosterHouseRulesModel,
  RosterNoteModel,
  RosterPairModel,
  RosterSeatModel,
} from "../../../components/roster/roster.types.js";
import { TEAM_UP_ART, teamUpArtFor } from "../../../art/team-up-art.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import { rosterBannerIn, rosterNoteIn } from "../../../campaign/campaign-text.js";
import { storyFor } from "../../../campaign/story.js";
import { currentCardsById } from "../../../content/pool.js";
import { heroPictureOf } from "../../../dom/hero-picture.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { installedSetupHouseRules } from "../../../packs/game-packs.js";
import { appSession } from "../../../session.js";
import { campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { ROSTER_SEAT_COUNT } from "../../../view/campaign-roster-model.js";
import { deckReasonText } from "../../../view/deck-reason.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { seatedTeamUps, type SeatedPair } from "../../../view/seat-recommendations.js";
import type { RosterPageModel } from "../../../views/roster/mc-roster-page/mc-roster-page.types.js";
import { sourcePicture } from "../briefing/pictures.js";
import { pickerModelOf, type PickerBuild } from "./picker-model.js";
import { rosterPairCatalog, type RosterState } from "./state.js";

/** The modes of this run, said after the title ("Expert · Balanced"): on the bar's right, where they keep their full words. */
const modesOf = (state: RosterState): string =>
  [
    ...(state.expertCampaign ? [t("roster.mode.expert")] : []),
    ...(state.balanced ? [t("campaign.balancedTag")] : []),
  ].join(" · ");

function seatModelOf(
  state: RosterState,
  number: number,
  pairs: readonly SeatedPair[],
  phone: boolean,
  leases: PictureLeases,
): RosterSeatModel {
  const deck = state.seats[number - 1] ?? null;
  const stop = `seat-${number}`;
  const emptyLabel = t("roster.addSeat", { number });
  if (!deck) {
    return {
      number,
      stop,
      empty: true,
      emptyLabel,
      cardId: "",
      picture: null,
      name: "",
      deckName: null,
      aspects: "",
      illegal: null,
      teamUp: null,
    };
  }
  const view = state.model?.seats[number - 1] ?? null;
  const identity = currentCardsById().get(deck.identityCardId as string);
  const hero = heroPictureOf(identity, leases, "tile", undefined, deck.identityPrinting);
  return {
    number,
    stop,
    empty: false,
    emptyLabel,
    cardId: deck.identityCardId as string,
    picture:
      hero.src === null ? null : { src: hero.src, cover: hero.cover, ...(hero.retry ? { retry: hero.retry } : {}) },
    name: identity ? cardDisplayName(identity) : (deck.identityCardId as string),
    deckName: view?.deckName ?? null,
    aspects: view?.aspectsLabel ?? "",
    illegal: view && !view.legal ? t("deckStatus.illegal") : null,
    // A paired hero on the phone's grid wears its own tag, since the strip above can't reach a bottom-row card.
    teamUp: phone && pairs.some((pair) => pair.seats.includes(number)) ? t("roster.teamUp") : null,
  };
}

function pairModelOf(pair: SeatedPair, phone: boolean, leases: PictureLeases): RosterPairModel {
  const art = teamUpArtFor(TEAM_UP_ART, pair.pair.names)?.badge ?? null;
  const held = art ? leases.image(art) : null;
  const picture: PictureSource | null = held?.src
    ? { src: held.src, ...(held.retry ? { retry: held.retry } : {}) }
    : null;
  return {
    key: pair.pair.key,
    caption: phone ? `${pair.label} · #${pair.seats[0]} + #${pair.seats[1]}` : pair.label,
    seats: pair.seats,
    // On the phone's 2 by 2 grid only a top row card can reach the strip.
    reach: [!phone || pair.seats[0] <= 2, !phone || pair.seats[1] <= 2],
    picture,
  };
}

function noteOf(state: RosterState, phone: boolean): RosterNoteModel {
  const story = storyFor(state.campaignId);
  return {
    locked: { word: t("roster.locked"), detail: t("roster.lockedDetail") },
    free: { word: t("roster.free"), detail: t("roster.freeDetail") },
    cast:
      !phone && story
        ? story.rosterNote === undefined
          ? t("roster.castNote")
          : rosterNoteIn(state.campaignId, story.rosterNote)
        : null,
  };
}

/** The campaign's house rules: one switch per installed rule, on as the pick stands; null when none is installed. */
function houseRulesOf(state: RosterState): RosterHouseRulesModel | null {
  const installed = installedSetupHouseRules();
  if (installed.length === 0) return null;
  return {
    heading: t("roster.houseRules.heading"),
    note: t("roster.houseRules.detail"),
    rules: installed.map((rule) => {
      const on = state.houseRules.includes(rule.id);
      return {
        id: rule.id,
        stop: `house-rule:${rule.id}`,
        name: rule.name,
        description: rule.description,
        state: on ? t("settings.toggleOn") : t("settings.toggleOff"),
        on,
      };
    }),
  };
}

export interface RosterPageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly state: RosterState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null; readonly sign: HintGlyph | null };
  /** Hands the search worker the picker's decks (see `pickerModelOf`). */
  readonly syncSearch: Parameters<typeof pickerModelOf>[3];
}

export interface RosterPageBuild {
  readonly model: RosterPageModel;
  /** The open picker's decks, by the index its rows' stops name; empty while closed. */
  readonly picker: PickerBuild | null;
}

export function rosterPageModelOf(input: RosterPageInput): RosterPageBuild {
  const { frame, state, leases, glyphs } = input;
  const phone = frame.phone;
  const story = storyFor(state.campaignId);
  const pairs = seatedTeamUps(state.seats, currentCardsById(), rosterPairCatalog()).slice(0, 3);
  const blocked =
    state.model?.canSign === true && !state.signing ? null : deckReasonText(state.model?.blockedReason ?? null);
  const enabled = state.model?.canSign === true && !state.signing;
  const finale = CAMPAIGN_RECORDS[state.campaignId]?.scenarioIds.at(-1) as string | undefined;
  const picker = state.pickerSeat === null ? null : pickerModelOf(state, state.pickerSeat, leases, input.syncSearch);
  const model: RosterPageModel = {
    phone,
    topBar: {
      backLabel: phone ? "◂" : t("roster.back"),
      backName: t("roster.back").replace(/^◂\s*/, ""),
      title: t("roster.title"),
      right: modesOf(state),
      backGlyph: glyphs.back,
    },
    art: appSession().settings.fadedCampaignArt
      ? sourcePicture(leases, campaignCoverPicture(state.campaignId) ?? (finale ? villainPicture(finale) : null), {
          x: 0.5,
          y: 0.2,
        })
      : null,
    // A box with no story file (MojoMania) has no banner to show: no empty caption box either.
    banner: story ? rosterBannerIn(state.campaignId, story.rosterBanner) : null,
    pairs: pairs.map((pair) => pairModelOf(pair, phone, leases)),
    seats: Array.from({ length: ROSTER_SEAT_COUNT }, (_, index) => seatModelOf(state, index + 1, pairs, phone, leases)),
    note: noteOf(state, phone),
    houseRules: houseRulesOf(state),
    sign: {
      label: state.signing ? t("roster.signing") : t("roster.sign"),
      enabled,
      reason: enabled ? null : (blocked ?? null),
      glyph: glyphs.sign,
    },
    error: state.error,
    picker: picker?.model ?? null,
  };
  return { model, picker };
}
