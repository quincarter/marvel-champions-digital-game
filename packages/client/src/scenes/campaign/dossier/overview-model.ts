/**
 * The Dossier Overview's model: every panel the box has, from the overview view model (`view/campaign-dossier-model.ts`, which owns
 * every number, note and citation) as the strings the elements show. The chrome (headings, state words, captions) is translated here;
 * a pool card's own words and a world row's note are shown in Spanish as the log is (`view/campaign-recap-es.ts`), and
 * text quoted from the rulebook stays as printed.
 */
import type { PictureSource } from "@mc/ui";
import type {
  DossierHiddenModel,
  DossierOverviewModel,
  DossierPoolModel,
  DossierStillModel,
  DossierTableModel,
  DossierTableRowModel,
  DossierTone,
  DossierTrackModel,
  DossierWalletsModel,
  DossierWorldModel,
} from "../../../components/dossier/dossier.types.js";
import { CARDS_BY_ID } from "../../../content/pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t, tPlural } from "../../../i18n/translate.js";
import type {
  DossierBountyLadder,
  DossierOverview,
  DossierReputationTrack,
} from "../../../view/campaign-dossier-model.js";
import { recapWords } from "../../../view/campaign-recap-es.js";
import type { MissionTable, MissionState } from "../../../view/campaign-mission-model.js";
import type { SideSchemeTable, SideSchemeTableRow } from "../../../view/campaign-side-scheme-model.js";
import type { CampaignPoolOverview } from "../../../view/campaign-pool-model.js";
import type { HiddenEvidenceEnvelope } from "../../../view/campaign-hidden-evidence-model.js";
import type { DossierMarks } from "./marks.js";
import { cardPicture, heroFace } from "../briefing/pictures.js";

/**
 * A pool card's own picture, resolved by name (`campaign-pool-model.ts`: a pool field names a card, never an id, since a carried
 * card has no id of its own until it is composed into a game), against this build's playable pool. A card found in neither shows
 * its "no scan" word, like any other card slot.
 */
const CARD_BY_NAME = new Map([...CARDS_BY_ID.values()].map((card) => [card.name, card] as const));

function poolPicture(leases: PictureLeases, name: string): { cardId: string; picture: PictureSource | null } {
  const card = CARD_BY_NAME.get(name);
  if (!card) return { cardId: "", picture: null };
  return { cardId: card.id as string, picture: cardPicture(leases, card.id as string, t("inspect.noScan")) };
}

function hiddenOf(envelope: HiddenEvidenceEnvelope): DossierHiddenModel {
  return {
    stamp: envelope.label,
    state: envelope.revealedCards ? t("dossier.hidden.revealed") : tPlural("dossier.hidden.sealed", envelope.cardCount),
    caption: envelope.revealedCards ? envelope.revealedCards.join(", ") : t("dossier.hidden.caption"),
    citation: envelope.citation,
  };
}

function walletsOf(overview: DossierOverview, marks: DossierMarks): DossierWalletsModel | null {
  if (!overview.wallets) return null;
  return {
    heading: t("dossier.wallets"),
    wallets: overview.wallets.map((wallet) => ({
      title: t("dossier.walletTitle", { hero: wallet.heroName.toLocaleUpperCase(), number: wallet.seatNumber }),
      balance: wallet.balanceLabel,
      cards: wallet.cardNames,
      mark: marks.wallet(wallet.seatNumber),
    })),
  };
}

function poolOf(pool: CampaignPoolOverview, leases: PictureLeases, marks: DossierMarks): DossierPoolModel {
  const empty = pool.filledSlots === 0;
  return {
    heading: t("dossier.pool"),
    caption: empty ? t("dossier.pool.empty") : t("dossier.pool.caption"),
    counts: empty
      ? [{ text: t("dossier.pool.zero", { total: pool.totalSlots }).toLocaleUpperCase(), tone: "ink" }]
      : [
          { text: t("dossier.pool.helps", { count: pool.helpsCount }).toLocaleUpperCase(), tone: "heal" },
          { text: t("dossier.pool.hurts", { count: pool.hurtsCount }).toLocaleUpperCase(), tone: "red" },
        ],
    rows: pool.cards.map((card) => ({
      fieldId: card.fieldId,
      ...poolPicture(leases, card.name),
      name: card.name,
      destination: recapWords(card.destination),
      source: recapWords(card.source),
      helps: card.helps,
      // The badge beside it already says which side the card is on.
      mark: marks.isNew([card.fieldId], card.helps ? "help" : "harm"),
      badge: card.helps ? t("dossier.pool.side").toLocaleUpperCase() : t("dossier.pool.against").toLocaleUpperCase(),
    })),
    slots: empty ? pool.emptySlots.map((slot) => ({ name: slot.name, note: recapWords(slot.note ?? "") })) : [],
    legend: empty ? "" : t("dossier.pool.legend"),
  };
}

/** Not shown on the empty-pool state: the dashed slot list already names every card that can still fill the pool. */
function stillOf(pool: CampaignPoolOverview | null): DossierStillModel | null {
  if (!pool || pool.filledSlots === 0 || pool.stillInPlayFor.length === 0) return null;
  return {
    heading: t("dossier.still"),
    rows: pool.stillInPlayFor.map((row) => ({ name: row.name, citation: row.citation, note: recapWords(row.note) })),
    legend: "",
  };
}

function ladderOf(ladder: DossierBountyLadder, marks: DossierMarks): DossierTrackModel {
  return {
    heading: t("dossier.ladder"),
    title: ladder.title,
    marks: ladder.marksLabel,
    mark: marks.isNew([ladder.fieldId]),
    rows: ladder.rungs.map((rung) => ({
      mark: String(rung.tier),
      name: rung.name,
      lines: [t("dossier.ladder.joins", { issue: rung.firstIssueLabel })],
      badge: rung.unlocked
        ? t("dossier.ladder.active").toLocaleUpperCase()
        : t("dossier.ladder.notYet").toLocaleUpperCase(),
      on: rung.unlocked,
    })),
    caption: ladder.caption,
  };
}

function reputationOf(track: DossierReputationTrack, marks: DossierMarks): DossierTrackModel {
  return {
    heading: t("dossier.track", { label: track.label.toLocaleLowerCase() }),
    title: track.label,
    marks: track.valueLabel,
    mark: marks.isNew([track.fieldId]),
    rows: track.nodes.map((node) => ({
      mark: String(node.node),
      name: "",
      lines: node.inForceText,
      badge: node.marked
        ? t("dossier.track.marked").toLocaleUpperCase()
        : t("dossier.track.unmarked").toLocaleUpperCase(),
      on: node.marked,
    })),
    caption: track.caption,
  };
}

const MISSION_MARK: Readonly<Record<MissionState | "overseer-defeated", { mark: string; tone: DossierTone }>> = {
  available: { mark: "○", tone: "ink" },
  drawn: { mark: "◆", tone: "cost" },
  defeated: { mark: "✓", tone: "heal" },
  notDefeated: { mark: "✕", tone: "red" },
  "overseer-defeated": { mark: "✓", tone: "heal" },
};

function missionsOf(table: MissionTable, marks: DossierMarks): DossierTableModel {
  const row = (
    name: string,
    state: MissionState | "overseer-defeated",
    word: string,
    detail: string,
    struck: boolean,
  ): DossierTableRowModel => ({
    name,
    state: `${MISSION_MARK[state].mark} ${word}`,
    tone: MISSION_MARK[state].tone,
    struck,
    muted: false,
    detail,
  });
  return {
    heading: table.label,
    mark: marks.isNew(table.fieldIds),
    rows: table.missions.map((mission) => row(mission.name, mission.state, mission.stateWord, mission.detail, false)),
    second: {
      heading: table.overseersLabel,
      rows: table.overseers.map((overseer) =>
        row(
          overseer.name,
          overseer.state === "defeated" ? "overseer-defeated" : overseer.state,
          overseer.stateWord,
          "",
          overseer.state === "defeated",
        ),
      ),
    },
    tallies: null,
  };
}

function schemeState(row: SideSchemeTableRow): { state: string; tone: DossierTone } {
  switch (row.state) {
    case "removed":
      return { state: t("dossier.scheme.removed"), tone: "red" };
    case "earned":
      return { state: t("dossier.scheme.earned"), tone: "heal" };
    case "chosen":
      return {
        state: row.scenarioNumber
          ? t("dossier.scheme.chosenAt", { number: row.scenarioNumber })
          : t("dossier.scheme.chosen"),
        tone: "cost",
      };
    default:
      return { state: t("dossier.scheme.open"), tone: "ink" };
  }
}

function sideSchemesOf(table: SideSchemeTable, marks: DossierMarks): DossierTableModel {
  return {
    heading: table.label,
    mark: marks.isNew(table.fieldIds),
    rows: table.rows.map((row) => ({
      name: row.name,
      ...schemeState(row),
      struck: row.struck,
      muted: row.state === "removed",
      detail: [row.environment?.name, row.encounterAdded ? t("dossier.scheme.cardAdded") : null]
        .filter(Boolean)
        .join(" · "),
    })),
    second: null,
    tallies:
      table.tallies.length > 0
        ? {
            heading: t("dossier.scheme.soFar"),
            rows: table.tallies.map((tally) => ({ label: tally.label, value: tally.value })),
          }
        : null,
  };
}

function worldOf(overview: DossierOverview, marks: DossierMarks): DossierWorldModel | null {
  if (overview.world.length === 0) return null;
  return {
    heading: t("dossier.world"),
    rows: overview.world.map((row) => ({
      big: row.bigValue,
      label: recapWords(row.label),
      when: recapWords(row.when),
      mark: marks.field(row.id),
    })),
    note: t("dossier.world.note"),
  };
}

/** Which of the left column's panels the box has: wallets or a pool where MC10 shows its seat cards (no room, and no printed column, for both). */
export function overviewModelOf(
  overview: DossierOverview,
  leases: PictureLeases,
  marks: DossierMarks,
  aspectOf: (seatNumber: number) => string | undefined,
): DossierOverviewModel {
  const wallets = walletsOf(overview, marks);
  const pool = !wallets && overview.pool ? poolOf(overview.pool, leases, marks) : null;
  const seatsShown = !wallets && !pool;
  return {
    hidden: overview.hiddenEvidence ? hiddenOf(overview.hiddenEvidence) : null,
    seats: seatsShown
      ? overview.seats.map((seat) => ({
          cardId: seat.identityCardId,
          ...(seat.identityPrinting ? { identityPrinting: seat.identityPrinting } : {}),
          picture: heroFace(leases, seat.identityCardId, seat.identityPrinting),
          name: seat.heroName,
          plate: t("dossier.seatLocked", { number: seat.seatNumber }),
          ...((aspect) => (aspect ? { aspect } : {}))(aspectOf(seat.seatNumber)),
          rows: seat.rows.map((row) => ({
            label: row.label,
            value: row.empty ? (row.note ?? "—") : row.value,
            empty: row.empty,
            mark: marks.field(row.id, seat.seatNumber),
          })),
        }))
      : [],
    wallets,
    pool,
    ladder: overview.bountyLadder ? ladderOf(overview.bountyLadder, marks) : null,
    reputation: overview.reputationTrack ? reputationOf(overview.reputationTrack, marks) : null,
    sideSchemes: overview.sideSchemes ? sideSchemesOf(overview.sideSchemes, marks) : null,
    missions: overview.missions ? missionsOf(overview.missions, marks) : null,
    still: stillOf(overview.pool),
    world: worldOf(overview, marks),
  };
}
