/**
 * The Dossier page model: everything `views/dossier/mc-dossier-page` shows, from the scene's state and the dossier view models
 * (`view/campaign-dossier-model.ts` owns every number, note and citation). The page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import type {
  DossierBodyModel,
  DossierHeroModel,
  DossierHeroesModel,
  DossierIssueRowModel,
  DossierLogModel,
} from "../../../components/dossier/dossier.types.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { heroSwitchOfferOf } from "../../../campaign/hero-switch.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";
import { campaignAccentOf } from "../../../view/campaign-accent.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import { campaignDossierHero } from "../../../view/campaign-dossier-model.js";
import type { DossierLog } from "../../../view/campaign-dossier-model.js";
import type { RunIssueRow } from "../../../view/campaign-run-model.js";
import type { DossierPageModel } from "../../../views/dossier/mc-dossier-page/mc-dossier-page.types.js";
import { heroFace, sourcePicture } from "../briefing/pictures.js";
import { recapWords } from "../../../view/campaign-recap-es.js";
import { copyWhoOf } from "../saga/copy-models.js";
import { SCENES } from "../../keys.js";
import { dossierMarksOf, type DossierMarks } from "./marks.js";
import { overviewModelOf } from "./overview-model.js";
import { STACKED_HEROES_BELOW, tabsOf, type DossierState, type LoadedDossier } from "./state.js";

const cardOf = (id: string) => campaignCardsById().get(id);

function logOf(log: DossierLog, marks: DossierMarks): DossierLogModel {
  return {
    sections: log.sections.map((section) => ({
      nodeId: section.nodeId,
      headline: section.headline,
      outcome: recapWords(section.outcomeLabel),
      won: section.outcomeLabel.startsWith("WON"),
      entries: section.entries.map((entry) => ({
        key: entry.key,
        headline: recapWords(entry.headline),
        // A line with no words of its own quotes the rulebook, which stays as printed.
        detail: entry.detail === entry.source?.text ? entry.detail : recapWords(entry.detail),
        citation: entry.citation,
        mark: marks.entry(entry.key),
      })),
    })),
    next: log.next ? { headline: recapWords(log.next.headline), promise: log.next.promise } : null,
    inForce: {
      heading: t("dossier.inForce"),
      rows: log.inForce.map((row) => ({ label: recapWords(row.label), value: row.value, note: recapWords(row.note) })),
      footer: t("dossier.inForce.footer"),
    },
  };
}

function heroOf(
  loaded: LoadedDossier,
  seatNumber: number,
  leases: PictureLeases,
  marks: DossierMarks,
): DossierHeroModel | null {
  if (!loaded.heroes.has(seatNumber)) {
    loaded.heroes.set(
      seatNumber,
      campaignDossierHero({ ...loaded.record, name: loaded.record.name }, loaded.definition, seatNumber, cardOf),
    );
  }
  const hero = loaded.heroes.get(seatNumber);
  if (!hero) return null;
  return {
    cardId: hero.identityCardId,
    ...(hero.identityPrinting ? { identityPrinting: hero.identityPrinting } : {}),
    picture: heroFace(leases, hero.identityCardId, hero.identityPrinting),
    quote: hero.quote,
    name: hero.heroName,
    subtitle: t("dossier.hero.subtitle", { alter: hero.alterEgoName ?? hero.heroName, number: hero.seatNumber }),
    boxes: hero.issues.map((box) => ({ number: `#${box.number}`, label: box.label, state: box.state })),
    cardsHeading: t("dossier.hero.cards"),
    cards: hero.campaignCards.map((card) => ({
      typeLabel: card.typeLabel,
      name: card.name,
      text: card.textLine,
      improves: card.improvesIn ? t("dossier.hero.improves", { when: card.improvesIn }) : null,
      mark: marks.card(seatNumber, card),
    })),
    statsHeading: t("dossier.hero.stats", { number: loaded.issueNumber }),
    stats: hero.stats.map((stat) => ({ label: stat.label, value: stat.value, note: stat.note })),
  };
}

function heroesOf(
  loaded: LoadedDossier,
  seatNumber: number,
  leases: PictureLeases,
  marks: DossierMarks,
): DossierHeroesModel {
  return {
    seats: loaded.seatNumbers.map((number) => {
      const seat = loaded.overview.seats.find((candidate) => candidate.seatNumber === number);
      return {
        number,
        stop: `seat:${number}`,
        selected: number === seatNumber,
        name: seat?.heroName ?? t("dossier.seat", { number }),
        label: t("dossier.seat", { number }),
        cardId: seat?.identityCardId ?? "",
        ...(seat?.identityPrinting ? { identityPrinting: seat.identityPrinting } : {}),
        picture: seat ? heroFace(leases, seat.identityCardId, seat.identityPrinting) : null,
      };
    }),
    hero: heroOf(loaded, seatNumber, leases, marks),
  };
}

function issueRowOf(issue: RunIssueRow, leases: PictureLeases, marks: DossierMarks): DossierIssueRowModel {
  const finished = issue.status === "finished";
  const sealed = issue.status === "sealed";
  const kicker = sealed
    ? t("dossier.issue.sealed", { number: issue.number })
    : issue.status === "open"
      ? t("dossier.issue.open")
      : `#${issue.number} · ${(issue.villain ?? "").toLocaleUpperCase()}`;
  return {
    nodeId: issue.nodeId,
    stop: `issue:${issue.nodeId}`,
    status: issue.status,
    kicker,
    title: issue.title,
    result: finished ? issue.resultLine : null,
    picture: sealed ? null : sourcePicture(leases, villainPicture(issue.nodeId), { x: 0.5, y: 0.12, centered: true }),
    grey: finished,
    mark: marks.issue(issue.nodeId),
  };
}

function bodyOf(state: DossierState, loaded: LoadedDossier, leases: PictureLeases): DossierBodyModel {
  const marks = dossierMarksOf(loaded, state.tab);
  switch (state.tab) {
    case "overview": {
      const aspectOf = (seatNumber: number) =>
        loaded.record.seats.find((seat) => seat.seatNumber === seatNumber)?.deck.aspects[0];
      return { tab: "overview", overview: overviewModelOf(loaded.overview, leases, marks, aspectOf) };
    }
    case "log":
      return { tab: "log", log: logOf(loaded.log, marks) };
    case "heroes":
      return { tab: "heroes", heroes: heroesOf(loaded, state.seatNumber, leases, marks) };
    case "issues":
      return { tab: "issues", issues: loaded.issues.map((issue) => issueRowOf(issue, leases, marks)) };
  }
}

/** The right of the top bar: where the run stands on the Overview, the box's name elsewhere. */
function rightOf(state: DossierState, loaded: LoadedDossier | null): string {
  if (!loaded) return "";
  if (loaded.lostLine) return loaded.lostLine;
  if (state.tab !== "overview") return loaded.campaignName;
  return loaded.lastCompletedNumber === null
    ? t("dossier.noIssues")
    : t("dossier.after", { number: loaded.lastCompletedNumber });
}

export interface DossierPageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly state: DossierState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null; readonly edit: HintGlyph | null };
}

export function dossierPageModelOf(input: DossierPageInput): DossierPageModel {
  const { frame, state, leases, glyphs } = input;
  const loaded = state.loaded;
  const finale = loaded ? (CAMPAIGN_RECORDS[loaded.campaignId]?.scenarioIds.at(-1) as string | undefined) : undefined;
  const heroName = loaded?.overview.seats.find((seat) => seat.seatNumber === state.seatNumber)?.heroName;
  // A read of the room's copy, or a stored online copy, edits nothing: the run is the table's.
  const readOnly = state.data.fromRoom === true || state.data.copy === true || loaded?.copy != null;
  const showEdit = loaded !== null && state.tab === "heroes" && !loaded.finishedRun && !readOnly;
  const offer = showEdit ? heroSwitchOfferOf(loaded, state.seatNumber) : null;
  const ownBack = state.data.returnTo?.key === SCENES.campaignRewind ? "rewind.returnTo" : "dossier.back";
  const backKey = state.data.fromRoom ? "room.campaign.logBack" : readOnly ? "online.copy.back" : ownBack;
  return {
    phone: frame.phone,
    reducedMotion: appSession().settings.reducedMotion,
    ...(loaded ? { openingKey: `${loaded.record.id}:${loaded.record.history.length}` } : {}),
    accent: loaded ? campaignAccentOf(loaded.campaignId) : null,
    stacked: frame.phone || frame.width < STACKED_HEROES_BELOW,
    topBar: {
      backLabel: frame.phone ? "◂" : t(backKey),
      backName: t(backKey).replace(/^◂\s*/, ""),
      title: t("dossier.title"),
      right: rightOf(state, loaded),
      backGlyph: glyphs.back,
    },
    art:
      loaded && appSession().settings.fadedCampaignArt
        ? sourcePicture(leases, campaignCoverPicture(loaded.campaignId) ?? (finale ? villainPicture(finale) : null), {
            x: 0.5,
            y: 0.2,
          })
        : null,
    status: loaded
      ? null
      : state.status === "notFound"
        ? t("dossier.notFound")
        : state.status === "refused"
          ? t("briefing.error.finishedGame")
          : state.status === "error"
            ? t("dossier.error")
            : t("dossier.loading"),
    retry: !loaded && (state.status === "error" || state.status === "refused") ? t("dossier.retry") : null,
    tabs: tabsOf(state).map((id) => ({ id, label: t(`dossier.tab.${id}`) })),
    tab: state.tab,
    body: loaded ? bodyOf(state, loaded, leases) : null,
    edit: showEdit
      ? { label: heroName ? t("dossier.edit", { hero: heroName }) : t("dossier.editDeck"), glyph: glyphs.edit }
      : null,
    copy: loaded?.copy ? { chip: t("online.copy.chip"), note: copyWhoOf(loaded.copy), notice: state.notice } : null,
    continueOnline:
      loaded?.copy && !loaded.finishedRun && loaded.canHost
        ? { label: t("online.copy.continue"), glyph: glyphs.edit }
        : null,
    switchHero: offer ? { label: t("dossier.switchHero", { hero: offer.name }), glyph: null } : null,
  };
}
