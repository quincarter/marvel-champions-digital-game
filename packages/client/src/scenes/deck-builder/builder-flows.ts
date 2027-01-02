/**
 * The builder's flows that leave the screen or touch storage: Back (which asks once about unsaved changes), Save, Delete
 * (asks first), a campaign reward and deck freeze, Review, and reading everyone's decks for From your games.
 */
import type { AnyCard, CardId, Deck } from "@mc/content";
import { heroSwitchOffersOf, type CampaignLog } from "@mc/engine";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { campaignService, deckStorage } from "../../session.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { noteDeckFeat } from "../../progression/deck-feats.js";
import { refreshUnlocks } from "../../progression/progression.js";
import { touch } from "../../view/deck-builder-model.js";
import { lineageOf, redated, settleLineage } from "../../view/deck-lineage.js";
import {
  campaignDeckContextWithGrants,
  campaignDeckVerdictOf,
  setRewardIncluded,
  unmarkLoadCut,
} from "../../view/campaign-deck-edit-model.js";
import { loadGlobalVillainCards } from "../../global-stats/global-stats-client.js";
import { shareFinishedGamesNow } from "../../global-stats/share-now.js";
import { askAnswerAllowed } from "../../view/global-ask.js";
import { t } from "../../i18n/translate.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import type { DeckBuilderCampaignData, DeckBuilderSceneData } from "../deck-builder.js";
import { SCENES } from "../keys.js";
import type { BuilderHost } from "./builder-host.js";
import { unsavedLeaveText } from "./model-identity.js";

/** Back to the screen that opened the builder, told which deck was just saved (it reopens on it). */
function leaveToReturn(host: BuilderHost, withSaved = true): void {
  const { state, screen } = host;
  const back = state.returnTo;
  if (!back) return;
  // A builder Deck check reopened knows the stored deck from storage rather than from a Save it made (#1558).
  const focusDeckId = withSaved ? (state.savedDeckId ?? state.savedDeck?.id ?? null) : null;
  screen.leave(back.key, { ...back.data, ...(focusDeckId ? { focusDeckId } : {}) });
}

/** Unsaved changes: the first Back says so, the second leaves without saving. */
export function goBack(host: BuilderHost): void {
  const { state, screen } = host;
  // A Save may still be waiting for the games to be counted, and where Back goes has to find the deck stored.
  if (state.busy) return;
  // Back on the Load a deck step goes back to the deck, unchanged (issue #1150).
  if (state.loadOpen) {
    state.loadOpen = false;
    host.compose();
    return;
  }
  if (state.isDirty() && !state.leaveArmed) {
    state.leaveArmed = true;
    state.status = unsavedLeaveText();
    host.compose();
    return;
  }
  if (state.campaign) screen.leave(state.campaign.returnTo.key, state.campaign.returnTo.data);
  else if (state.returnTo) leaveToReturn(host);
  // After a Save, Decks opens on the deck just saved (its row selected and in view).
  else screen.leave(SCENES.decks, state.savedDeckId ? { focusDeckId: state.savedDeckId } : undefined);
}

/** Opens Deck check on the deck as it stands, saved or not; its Back and Edit deck come back here with that deck. */
export function reviewDeck(host: BuilderHost): void {
  const { state, screen } = host;
  const deck = state.deck;
  if (!deck) return;
  const campaign = state.campaign;
  // The verdict handed to Deck check is the engine's, worked out now, never a worker answer that may not have come back.
  const model = state.campaignModelNow();
  const data: DeckBuilderSceneData = {
    deck,
    ...(host.isWide() ? {} : { tab: "deck" as const }),
    ...(campaign && state.savedDeck ? { campaign, savedDeck: state.savedDeck } : {}),
    // "My deck before the load" survives the trip, so unsaved edits a load replaced can still be had back (issue #1150).
    ...(campaign && state.beforeLoad ? { beforeLoad: state.beforeLoad } : {}),
    ...(campaign && state.loadedFrom ? { loadedFrom: state.loadedFrom } : {}),
    // A builder opened from another screen (Take your seats' Tinkerer, the room deck picker) still goes back there.
    ...(state.returnTo ? { returnTo: state.returnTo } : {}),
    // A Save this session is still the one Back reports when the trip ends (#1558).
    ...(!campaign && state.savedDeckId ? { savedDeckId: state.savedDeckId } : {}),
  };
  screen.leave(SCENES.deckCheck, {
    deck,
    returnTo: { scene: SCENES.deckBuilder, data },
    // Deck check knows nothing of a campaign's grants and removals, so it is told how the campaign judges the deck.
    ...(model ? { verdict: campaignDeckVerdictOf(model) } : {}),
  } satisfies DeckCheckSceneData);
}

/** Delete, from the builder: the first press asks, the second removes the saved deck and returns to Decks. */
export async function deleteDeck(host: BuilderHost): Promise<void> {
  const { state, screen } = host;
  const saved = state.savedDeck;
  if (state.busy || !saved || state.campaign) return;
  if (!state.deleteArmed) {
    state.deleteArmed = true;
    state.leaveArmed = false;
    state.status = t("decks.stats.confirmMessage", { name: saved.name });
    host.compose();
    return;
  }
  state.busy = true;
  host.compose();
  let removed = false;
  try {
    await deckStorage().remove(saved.id);
    removed = true;
  } catch (error) {
    // Storage refused (an IndexedDB error): the deck is still saved. Say so, and Delete asks again before a retry.
    console.error(error);
    state.deleteArmed = false;
    state.status = t("deckBuilder.deleteFailed");
  } finally {
    state.busy = false;
  }
  // The player left while it was removed: the deck is gone (or not), and nothing of the next visit is touched.
  if (!screen.alive()) return;
  if (!removed) return host.compose();
  if (state.returnTo) leaveToReturn(host, false);
  else screen.leave(SCENES.decks);
}

/**
 * The switched-to hero's name when the seat's offer of it is no longer open because another seat plays a matching hero
 * (`heroSwitchOffersOf` leaves such offers out), else null. Only the identities the check compares are looked up.
 */
function switchTaken(record: Pick<CampaignLog, "seats">, seatNumber: number, identityCardId: string): string | null {
  const offered = record.seats
    .find((seat) => seat.seatNumber === seatNumber)
    ?.heroSwitchOffers?.some((offer) => (offer.identityCardId as string) === identityCardId);
  // No such offer at all is the engine's to refuse (its message is the fallback below).
  if (!offered) return null;
  const cards = campaignCardsById();
  const ids = record.seats.flatMap((seat) => [
    seat.identityCardId as string,
    ...(seat.heroSwitchOffers ?? []).map((offer) => offer.identityCardId as string),
  ]);
  const pool = ids.flatMap((id): AnyCard[] => {
    const card = cards.get(id);
    return card ? [card] : [];
  });
  const open = heroSwitchOffersOf(record, seatNumber, pool).some(
    (offer) => (offer.identityCardId as string) === identityCardId,
  );
  if (open) return null;
  const card = cards.get(identityCardId);
  return card ? cardDisplayName(card) : identityCardId;
}

/** Ends a write that did not go through: the builder answers again, and its status line says why. */
function refuse({ state, compose }: BuilderHost, status: string): void {
  state.busy = false;
  state.status = status;
  compose();
}

/** The run as it is stored now; null, with the builder told why, when it is gone or cannot be read. */
async function loadRun(host: BuilderHost, runId: string): Promise<CampaignRecord | null> {
  try {
    const record = await campaignService().load(runId);
    if (!record) refuse(host, t("deckBuilder.campaignGone"));
    return record;
  } catch (error) {
    console.error(error);
    refuse(host, t("deckBuilder.saveFailed"));
    return null;
  }
}

/**
 * Between-issue save (`scenes/campaign/deck-edit.ts`): reloads the run fresh rather than trusting whatever record
 * `deck-edit.ts` happened to load before handing off, so a save can never write over a run that changed under it.
 */
async function saveCampaignDeck(host: BuilderHost, campaign: DeckBuilderCampaignData, deck: Deck): Promise<void> {
  const { state, screen } = host;
  const record = await loadRun(host, campaign.runId);
  if (!record) return;
  // Another seat switched to (or plays) a matching hero since this switch was offered: the engine refuses it (RRG 1.8
  // "Unique Icon", p. 45), so say so in words rather than with the engine's own refusal.
  const taken = campaign.switchTo ? switchTaken(record, campaign.seatNumber, campaign.switchTo) : null;
  if (taken !== null) return refuse(host, t("deckBuilder.heroSwitchTaken", { name: taken }));
  try {
    // A reward a load left out (the draft had cut it) stays out, even where the loaded deck holds its own copy of the title.
    const { seatNumber, grants } = campaign;
    const from = state.loadedFrom;
    if (campaign.switchTo) await campaignService().switchSeatHero(record, seatNumber, deck, undefined, from);
    // With nothing loaded it is an edit of the deck the seat already plays, whose id the run keeps (issue #1655).
    else await campaignService().setSeatDeck(record, seatNumber, deck, grants, undefined, from ?? undefined);
  } catch (error) {
    return refuse(host, error instanceof Error ? error.message : t("deckBuilder.saveFailed"));
  }
  state.busy = false;
  // The seat's deck is written either way; only a builder still up goes back (a host bound to its visit: never the next one).
  if (screen.alive()) screen.leave(campaign.returnTo.key, campaign.returnTo.data);
}

/** A copy as Save stores it: with its record's answer, and dated after every game its parent has here (#1827). */
function settledCopy({ recordFacts, savedDeck, savedFirstHere }: BuilderHost["state"], deck: Deck): Deck {
  // The games could not be read: a deck saved before this visit may have been played, so its answer stands.
  const settled = settleLineage(deck, recordFacts?.started ?? (savedDeck !== null && !savedFirstHere));
  return savedDeck ? settled : redated(settled, recordFacts?.parentNewestStart ?? null);
}

/** Waits for the copy's facts, and for a newer read of them that began meanwhile (an older one's answer is dropped). */
async function latestRecordFacts(state: BuilderHost["state"]): Promise<void> {
  let read: typeof state.recordFactsRead;
  do {
    read = state.recordFactsRead;
    await read;
  } while (read !== state.recordFactsRead);
}

export async function saveDeck(host: BuilderHost): Promise<void> {
  const { state } = host;
  if (state.busy || !state.deck) return;
  if (state.campaignModel?.editingDisabled) return;
  state.busy = true;
  host.compose();
  if (state.campaign) {
    await saveCampaignDeck(host, state.campaign, state.deck);
    return;
  }
  const copied = lineageOf(state.deck) !== null;
  if (copied) await latestRecordFacts(state);
  const saved = touch(copied ? settledCopy(state, state.deck) : state.deck, new Date().toISOString());
  // A deck already in your decks saved again is a change to it; a new one is a deck built (achievements).
  const resaved = state.savedDeck !== null;
  try {
    await deckStorage().put(saved);
  } catch (error) {
    console.error(error);
    return refuse(host, t("deckBuilder.saveFailed"));
  }
  if (noteDeckFeat(resaved ? "edited" : "built")) void refreshUnlocks().catch(() => false);
  state.deck = saved;
  if (!resaved) state.savedFirstHere = true;
  state.savedDeck = saved;
  state.savedDeckId = saved.id as string;
  state.leaveArmed = false;
  state.deleteArmed = false;
  state.busy = false;
  state.status = t("deckBuilder.savedNote");
  host.compose();
}

/**
 * Flips a reward and keeps the editor in step. The run is written at once (the grant's `leftOut` and the stored line), so
 * leaving without "Save changes" still keeps the choice; the open deck, the grants and the context are rebuilt from the same
 * pure edit, so unsaved changes to other lines are not lost.
 */
export async function toggleReward(host: BuilderHost, cardId: CardId, included: boolean): Promise<void> {
  const { state } = host;
  const { campaign, deck } = state;
  if (state.busy || !campaign || !deck || state.campaignModel?.editingDisabled) return;
  state.busy = true;
  host.compose();
  const record = await loadRun(host, campaign.runId);
  if (!record) return;
  try {
    await campaignService().setSeatRewardIncluded(record, campaign.seatNumber, cardId, included);
  } catch (error) {
    return refuse(host, error instanceof Error ? error.message : t("deckBuilder.rewardFailed"));
  }
  const edit = setRewardIncluded(deck, campaign.grants, cardId, included);
  // A reward a load left out and the player put back is theirs now: undo no longer takes that mark back.
  if (included && state.beforeLoad && edit.grants !== campaign.grants)
    state.beforeLoad = unmarkLoadCut(state.beforeLoad, cardId);
  state.campaign = {
    ...campaign,
    grants: edit.grants,
    context: campaignDeckContextWithGrants(campaign.context, edit.grants),
  };
  state.deck = { ...deck, cards: edit.deck.cards };
  state.busy = false;
  state.status = null;
  host.compose();
}

/**
 * MC27 p. 6's optional Expert Campaign freeze: opting in is a small read-modify-write on the run record, then the same
 * frozen-deck screen the mandatory freeze (MC16) uses.
 */
export async function freezeDeck(host: BuilderHost): Promise<void> {
  const { state, screen } = host;
  const campaign = state.campaign;
  if (!campaign) return;
  const record = await campaignService().load(campaign.runId);
  if (record) await campaignService().optIntoDeckFreeze(record, campaign.seatNumber);
  if (!screen.alive()) return;
  screen.leave(SCENES.campaignFrozenDeck, {
    runId: campaign.runId,
    seatNumber: campaign.seatNumber,
    returnTo: campaign.returnTo,
    title: campaign.title,
  });
}

/** Reads everyone's decks against `villain` (on a press only) and redraws when they arrive. */
export async function loadAgainstGlobal(host: BuilderHost, villain: string): Promise<void> {
  const { state, screen } = host;
  const known = state.againstGlobal.get(villain);
  if (known?.kind === "reading" || known?.kind === "ready" || known?.kind === "none") return;
  state.againstGlobal.set(villain, { kind: "reading" });
  // The Worker counts a game against several villains for each; the first stands for the group here.
  const answer = await loadGlobalVillainCards(villain.split(" & ")[0]!);
  state.againstGlobal.set(villain, answer);
  if (screen.alive() && host.showsGames()) host.compose();
}

/** "Share my games": one press turns sharing on (the games finished so far are never sent). */
export function shareGames(host: BuilderHost, byFocus: boolean): void {
  const { state, screen } = host;
  if (state.shareBusy) return;
  // A tap meant for something else that lands as the button appears is not a press on it.
  if (state.shareShownAt === null || !askAnswerAllowed(state.shareShownAt, performance.now())) return;
  state.shareBusy = true;
  void shareFinishedGamesNow().then((saved) => {
    state.shareBusy = false;
    state.shareFailed = !saved;
    if (!screen.alive() || !host.showsGames()) return;
    host.compose();
    // A pad or keyboard press: the button is gone, so focus goes to the switch above it.
    if (saved && byFocus) host.focusKey("games:source:everyone");
  });
}
