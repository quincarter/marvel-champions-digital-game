/**
 * The deck builder scene identity (PLAN.md Phase 9): pick an identity and its aspect(s), name the deck, search/filter the pool,
 * add and remove cards, and save, with live legality from the same `validateDeck` the Decks screen and `createGame` use. The
 * screen is drawn by a Lit page of the shell (`views/deck-builder/mc-deck-builder-route`, a routed page with no canvas under
 * it) over the builder's state (`shared/stores/deck-builder.store.ts`, `scenes/deck-builder/`): nothing decides here what is
 * legal, the page shows what the engine already said.
 *
 * Two entries: `{ deck }` edits a saved deck (its identity is already fixed); `{}` starts fresh, showing only the identity
 * picker until one is chosen: `Deck.identityCardId` is required, so there is no `Deck` to build against until then.
 *
 * **Issue #217 (2026-10-17).** A precon handed to the builder is never edited in place (`editableDeckOf`): the player edits
 * their own copy, which Save adds to their decks (done by the page as it starts).
 *
 * This scene draws nothing, holds no state beyond the visit and runs no update: it exists so the scene-keyed machinery that
 * knows "the builder is up" keeps working unchanged (`goToScreen`'s fade and `scene.start`, the sheets' `from`, the platform
 * Back, the e2e scene list). Phaser's loop sleeps while it is the only screen (`router/loop-rest.ts`).
 */
import Phaser from "phaser";
import type { Deck } from "@mc/content";
import type { CampaignDeckContext, CampaignGrant, DeckLiftSettings } from "@mc/engine";
import type { SeatDeckSource } from "../campaign/seat-deck-source.js";
import type { BeforeLoad } from "../view/campaign-deck-edit-model.js";
import type { DeckBuilderTab } from "../view/deck-builder-tabs.js";
import { SCENES } from "./keys.js";
import type { CampaignReturn } from "./campaign/routes.js";
import { holdReadyForPage, pageFailed } from "../router/start-acks.js";

/**
 * Between-issue deck editing (`scenes/campaign/deck-edit.ts`), a campaign mode over this same screen rather than a second
 * deck grid: the identity is locked for the whole campaign (RRG 1.8 Appendix I; MC10 p. 3), so no picker, no name field (a
 * campaign seat's deck has none of its own) and no Preconstructed/Clear (both would silently drop the campaign's own granted
 * lines, which a player can never remove by hand). Save writes through `campaignService().setSeatDeck` and returns to
 * `returnTo`, instead of `deckStorage()` and the Decks screen.
 */
export interface DeckBuilderCampaignData {
  readonly runId: string;
  readonly seatNumber: number;
  readonly returnTo: CampaignReturn;
  readonly context: CampaignDeckContext;
  /** The header text: the campaign's own name plus the seat and its identity (`scenes/campaign/deck-edit.ts` builds it). */
  readonly title: string;
  /** This seat's own `CampaignGrant`s, threaded to `campaignDeckEditModel` for `CampaignDeckEditRow.face` (MC27 p. 22's Enhanced side). */
  readonly grants: readonly CampaignGrant[];
  /** Present only when MC27 p. 6's optional freeze is still available to opt into (`deck-edit.ts`'s own eligibility check). */
  readonly optionalFreeze?: { readonly eligible: true };
  /**
   * Set only when this device does not play the seat (the host editing an away guest's deck, issue #1443 §1): the lifts the
   * host accepted for the seat (`CampaignRecord.seatLifts`), `null` for none. The deck is offered and judged under these,
   * never under this device's own setting. Absent: the player's own live setting.
   */
  readonly recordedLifts?: DeckLiftSettings | null;
  /** A hero switch (`CampaignOp offerHeroSwitch`): the deck is a new one for this identity, and Save makes the switch. */
  readonly switchTo?: string;
}

export interface DeckBuilderSceneData {
  readonly deck?: Deck;
  readonly campaign?: DeckBuilderCampaignData;
  /** Campaign mode: the deck as the run stores it, when `deck` already holds unsaved edits (back from Deck check). */
  readonly savedDeck?: Deck;
  /** Campaign mode: the deck before a load this visit made (issue #1150), kept through Deck check so it can be had back. */
  readonly beforeLoad?: BeforeLoad<Deck>;
  /** Campaign mode: which deck that load put in the seat, kept with it (`CampaignRecord.seatDecks`). */
  readonly loadedFrom?: SeatDeckSource;
  /** Open on the deck rail's From your games tab (Decks & Collection's "Build my own from this" / "Edit with these"). */
  readonly railTab?: "deck" | "games";
  /** Open on this narrow tab: coming back from Deck check, on the Deck tab that opened it. */
  readonly tab?: DeckBuilderTab;
  /** Where Back (and Delete) go instead of Decks, for a builder opened from another screen (the room deck picker's "Edit deck"). */
  readonly returnTo?: CampaignReturn;
  /** The id of the deck saved earlier in this builder session, kept through Deck check so Back still names it (#1558). */
  readonly savedDeckId?: string;
  /**
   * With no `deck`: open on a new deck for this hero with these aspects already chosen, past the hero picker (Take your
   * seats' Tinkerer, #1558). A hero not in the pool opens the picker as `{}` does.
   */
  readonly start?: { readonly identityCardId: string; readonly aspects: readonly string[] };
}

/** The visit in progress: the scene the page launches sheets from and leaves through, and what it was started with. */
export interface DeckBuilderVisit {
  readonly scene: Phaser.Scene;
  readonly data: DeckBuilderSceneData;
}

let visit: DeckBuilderVisit | null = null;
const waiting: ((visit: DeckBuilderVisit) => void)[] = [];

/** Resolves with the visit once the scene has created it; the page mounts as the route commits, which can be just before. */
export function whenDeckBuilderVisit(): Promise<DeckBuilderVisit> {
  return visit ? Promise.resolve(visit) : new Promise((resolve) => waiting.push(resolve));
}

export class DeckBuilderScene extends Phaser.Scene {
  constructor() {
    super(SCENES.deckBuilder);
  }

  create(data: DeckBuilderSceneData = {}): void {
    // The screen is usable once the page has built the editor, not when this returns: the page reports it
    // (`router/start-acks.ts`), and a visit that ends before it does is a start that failed.
    holdReadyForPage(data);
    // Phaser reuses this scene: nothing from the last visit carries over.
    visit = { scene: this, data };
    for (const resolve of waiting.splice(0)) resolve(visit);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      pageFailed(data);
      if (visit?.scene === this) visit = null;
    });
  }
}
