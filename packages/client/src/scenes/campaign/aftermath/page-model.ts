/**
 * The Aftermath page model: everything `views/aftermath/mc-aftermath-page` shows, from the scene's state and the Aftermath view
 * models (`view/campaign-aftermath-model.ts` owns what each column offers, who took what and when the picks can be committed;
 * `view/campaign-collection-picker-model.ts` the picker's rows). The page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import type {
  AftermathBarModel,
  AftermathColumnModel,
  AftermathComicModel,
  AftermathPickerModel,
  AftermathStoryModel,
} from "../../../components/aftermath/aftermath.types.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import { issueNumberOf, issueStoryFor } from "../../../campaign/story.js";
import { villainIn } from "../../../campaign/campaign-text.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import {
  artboardPicture,
  campaignCoverPicture,
  campaignPagePicture,
  villainPicture,
} from "../../../ui/campaign-chrome.js";
import { campaignAccentOf } from "../../../view/campaign-accent.js";
import { campaignMomentOf } from "../../../view/campaign-moment/moment.js";
import type { CampaignMomentModel } from "../../../view/campaign-moment/moment.types.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import {
  aftermathColumns,
  aftermathLogTags,
  aftermathStamp,
  leaveSummaryDestination,
  nextIssueRaisesMarket,
  readyToCommit,
  type AftermathChoiceGroup,
} from "../../../view/campaign-aftermath-model.js";
import {
  collectionPickerAspects,
  collectionPickerRows,
  filterCollectionPicker,
} from "../../../view/campaign-collection-picker-model.js";
import { removalStagingFieldIds } from "../../../view/campaign-log-deltas.js";
import { comicReaderViewOf } from "../../../view/comic-reader-model.js";
import type { AftermathPageModel } from "../../../views/aftermath/mc-aftermath-page/mc-aftermath-page.types.js";
import { cardNameOf, heroNameOf as heroNameByCard } from "../briefing/names.js";
import { cardPicture, heroFace, sourcePicture } from "../briefing/pictures.js";
import { roomBarOf, type AftermathRoomView } from "./room-model.js";
import { recapModelOf } from "./recap.js";
import { comicUp, opensLogAfterComic, type AftermathState } from "./state.js";

const ASPECT_KEY = {
  aggression: "aftermath.aspect.aggression",
  justice: "aftermath.aspect.justice",
  leadership: "aftermath.aspect.leadership",
  protection: "aftermath.aspect.protection",
  pool: "aftermath.aspect.pool",
  basic: "aftermath.aspect.basic",
  identity: "aftermath.aspect.identity",
} as const;

const aspectLabel = (aspect: string): string =>
  aspect in ASPECT_KEY ? t(ASPECT_KEY[aspect as keyof typeof ASPECT_KEY]) : aspect.toLocaleUpperCase();

/** The bubble's speaker label: a name for a hero or NPC line, nothing for the narrator. */
function speakerNameOf(line: { readonly speaker: { readonly kind: string; readonly name?: string } }): string | null {
  return line.speaker.kind === "npc" || line.speaker.kind === "hero" ? (line.speaker.name ?? null) : null;
}

const heroNameOf = (state: AftermathState, seatNumber: number): string =>
  state.seats.find((seat) => seat.seatNumber === seatNumber)?.heroName ??
  t("briefing.seatFallback", { number: seatNumber });

/** "On to issue #N ▸" (or the finale, past the last issue): the summary's forward button. */
function nextLabelOf(state: AftermathState): string {
  const record = state.record;
  if (!record) return "";
  if (leaveSummaryDestination(record.status) === "finale") return t("aftermath.toFinale");
  const definition = campaignService().definitionFor(record);
  if (state.nodeId && nextIssueRaisesMarket(definition, state.nodeId)) return t("aftermath.toMarket");
  const nodeIds = definition.graph.nodes.map((node) => node.id);
  const at = state.nodeId ? nodeIds.indexOf(state.nodeId) : -1;
  return t("aftermath.nextIssue", { number: at + 2 });
}

function columnsOf(
  state: AftermathState,
  group: AftermathChoiceGroup,
  leases: PictureLeases,
  room: AftermathRoomView | null,
): readonly AftermathColumnModel[] {
  return aftermathColumns(group, (seat) => heroNameOf(state, seat)).map((column) => {
    const confirmed = column.status === "confirmed";
    // A hero a guest plays (or nobody does) shows who it waits for instead of the host's own picker (online campaigns only).
    const waiting =
      (!confirmed ? room?.waiting[column.seatNumber] : undefined) ??
      (column.awaitingOffer && !confirmed ? column.waiting : null);
    const shownDecline = column.optional && !(column.nothingToPick && !confirmed);
    return {
      seat: column.seatNumber,
      name: column.heroName,
      ...((aspect) => (aspect ? { aspect } : {}))(
        state.record?.seats.find((seat) => seat.seatNumber === column.seatNumber)?.deck?.aspects[0],
      ),
      heading: column.heading,
      waiting,
      // Once it is all logged only what each hero took is left to see.
      options: column.rows
        .filter((row) => state.phase !== "summary" || row.selected)
        .map((row) => {
          const cardId = row.option.cardId as string;
          const effect =
            column.showCost && row.option.cost !== undefined
              ? t("aftermath.cost", { cost: row.option.cost, effect: row.option.effect })
              : row.option.effect;
          return {
            seat: column.seatNumber,
            cardId,
            stop: `pick:${column.seatNumber}:${cardId}`,
            picture: cardPicture(leases, cardId, t("inspect.noScan")),
            name: row.option.name,
            effect,
            yours: row.selected ? t("aftermath.yours") : null,
            taken: row.takenByHeroName !== null ? t("aftermath.with", { hero: row.takenByHeroName }) : null,
            pickable: !confirmed && row.takenByHeroName === null,
          };
        }),
      decline:
        shownDecline && !waiting
          ? {
              stop: `decline:${column.seatNumber}`,
              label: column.declineLabel,
              chosen: column.decision.kind === "declined",
              pressable: !confirmed,
            }
          : null,
    };
  });
}

function pickerOf(
  state: AftermathState,
  group: AftermathChoiceGroup,
  leases: PictureLeases,
  phone: boolean,
): AftermathPickerModel {
  const seat = group.currentSeatNumber;
  const rowsAll = collectionPickerRows(
    group.catalog.map((option) => option.cardId as string),
    campaignCardsById(),
  );
  const decision = group.decisions[seat];
  const confirmed = group.confirmedSeatNumbers.includes(seat);
  const filtered = filterCollectionPicker(rowsAll, {
    ranking: state.search.query.trim() === "" ? null : state.search.ranking,
    aspect: state.pickerAspect,
  });
  return {
    label: t("aftermath.picker.label"),
    seats: group.seatOrder.map((number) => {
      const isConfirmed = group.confirmedSeatNumbers.includes(number);
      const current = !isConfirmed && number === group.currentSeatNumber;
      const hero = heroNameOf(state, number);
      const picked = group.decisions[number];
      const name =
        picked?.kind === "picked" ? (campaignCardsById().get(picked.cardId as string)?.name ?? picked.cardId) : "—";
      return {
        seat: number,
        tone: isConfirmed ? "confirmed" : current ? "current" : "waiting",
        text: isConfirmed
          ? t("aftermath.picker.confirmed", { hero, card: name })
          : current
            ? t(phone ? "aftermath.picker.nowShort" : "aftermath.picker.now", { hero })
            : t("aftermath.picker.waiting", { hero }),
      };
    }),
    search: confirmed
      ? null
      : {
          value: state.search.query,
          placeholder: t("aftermath.picker.search"),
          clearLabel: t("deckPicker.searchClear"),
        },
    chips: [
      {
        aspect: "all",
        label: t("aftermath.aspect.all"),
        stop: "picker-aspect:all",
        selected: state.pickerAspect === null,
      },
      ...collectionPickerAspects(rowsAll).map((aspect) => ({
        aspect,
        label: aspectLabel(aspect),
        stop: `picker-aspect:${aspect}`,
        selected: state.pickerAspect === aspect,
      })),
    ],
    none: filtered.length === 0 ? t("aftermath.picker.none") : null,
    cells: filtered.map((row) => ({
      cardId: row.cardId as string,
      stop: `picker-card:${row.cardId as string}`,
      picture: cardPicture(leases, row.cardId as string, t("inspect.noScan")),
      name: row.name,
      selected: decision?.kind === "picked" && decision.cardId === row.cardId,
    })),
  };
}

function storyOf(state: AftermathState, leases: PictureLeases, phone: boolean): AftermathStoryModel | null {
  const record = state.record;
  const nodeId = state.nodeId;
  if (!record || !nodeId) return null;
  const story = issueStoryFor(record.campaignId as string, nodeId);
  if (!story) return null;
  const art = story.aftermathArt;
  let picture: AftermathStoryModel["picture"] = null;
  let note = "";
  if (art?.kind === "note") {
    note = art.text;
    // A page-based box has no such panel of its own: the scene is on the comic's last page.
    const last = state.comicSteps.at(-1);
    if (last) {
      const { panel } = last.beat;
      picture = sourcePicture(leases, campaignPagePicture(record.campaignId as string, last.page.file), {
        x: (panel.x + panel.w / 2) / last.page.width,
        y: (panel.y + panel.h / 2) / last.page.height,
        centered: true,
      });
    }
  } else if (art?.kind === "artboard") {
    picture = sourcePicture(leases, artboardPicture(record.campaignId as string, art.name), {
      x: art.focusX ?? 0.5,
      y: art.focusY ?? 0.4,
      centered: true,
    });
    note = art.text;
  } else {
    picture = sourcePicture(leases, villainPicture(nodeId), { x: 0.5, y: 0.25, centered: true });
    note = t("aftermath.panelArt", { villain: villainIn(story.villain ?? "") });
  }
  if (phone && !art && !story.villain) return null;
  return {
    picture,
    note,
    bubble: story.aftermath ? { speaker: speakerNameOf(story.aftermath), text: story.aftermath.text } : null,
  };
}

function barOf(state: AftermathState, phone: boolean, glyph: HintGlyph | null): AftermathBarModel | null {
  const group = state.group;
  if (state.phase === "summary") {
    return {
      note: null,
      label: nextLabelOf(state),
      stop: "next-issue",
      enabled: true,
      reason: null,
      glyph,
      action: "next",
    };
  }
  if (!group) return null;
  // Both a dealt-per-seat choice and the collection picker only ever let one seat interact at a time, so both use the one-seat
  // confirm rather than the batch "decide everyone, then commit" (which would deadlock: a seat can only decide once it is current,
  // and it only becomes current through a real fold the batch refuses to make until every seat has decided).
  if (group.dealtPerSeat || group.collectionPick) {
    const decision = group.decisions[group.currentSeatNumber];
    const decided = decision !== undefined && decision.kind !== "undecided";
    return {
      note: phone
        ? null
        : (group.copy?.note ?? (group.dealtAtRandom ? t("aftermath.note.dealt") : t("aftermath.note.oneAtATime"))),
      label: t("aftermath.confirm"),
      stop: "commit",
      enabled: decided && !state.busy,
      reason: decided ? null : group.optional ? t("aftermath.reason.pickOrNone") : t("aftermath.reason.pick"),
      glyph,
      action: "commit",
    };
  }
  const ready = readyToCommit(group);
  return {
    note: phone ? null : t("aftermath.note.single"),
    label: ready ? t("aftermath.confirmPicks") : group.optional ? t("aftermath.eachDecides") : t("aftermath.eachTakes"),
    stop: "commit",
    enabled: ready && !state.busy,
    reason: ready ? null : t("aftermath.reason.everySeat"),
    glyph,
    action: "commit",
  };
}

function comicOf(state: AftermathState, leases: PictureLeases, glyph: HintGlyph | null): AftermathComicModel | null {
  const record = state.record;
  const nodeId = state.nodeId;
  if (!record || !nodeId || state.comicSteps.length === 0) return null;
  const definition = campaignService().definitionFor(record);
  const number = issueNumberOf(
    definition.graph.nodes.map((node) => node.id),
    nodeId,
  );
  const view = comicReaderViewOf(
    state.comicSteps,
    state.comicCurrent,
    record.seats.map((seat) => seat.identityCardId),
  );
  const step = view.step;
  const tags = aftermathLogTags(
    record,
    nodeId,
    definition.logFields,
    campaignCardsById(),
    removalStagingFieldIds(definition),
  );
  return {
    kicker: t("aftermath.after", { number }),
    title: villainIn(issueStoryFor(record.campaignId as string, nodeId)?.villain ?? ""),
    counter: step.counterLabel,
    credit: step.credit,
    hasCaption: step.caption !== null,
    stageLabel: step.caption ?? villainIn(issueStoryFor(record.campaignId as string, nodeId)?.villain ?? ""),
    tags: tags.map((tag) => ({ text: tag.text, each: tag.kind === "each" })),
    won: t("aftermath.won", { number }),
    dots: { total: state.comicSteps.length, current: state.comicCurrent },
    back: view.isFirst ? null : { label: t("aftermath.back") },
    next: {
      label: view.isLast
        ? opensLogAfterComic(state)
          ? t("aftermath.recap.open")
          : nextLabelOf(state)
        : t("aftermath.next"),
      glyph,
    },
  };
}

/** The box's signature moment, told by the run's first hero, once the issue is logged (#1682). */
function momentOf(state: AftermathState, leases: PictureLeases): CampaignMomentModel | null {
  const { record, nodeId } = state;
  if (state.phase !== "summary" || !record || !nodeId) return null;
  const lead = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
  if (!lead) return null;
  return campaignMomentOf({
    record,
    nodeId,
    definition: campaignService().definitionFor(record),
    hero: {
      name: heroNameByCard(lead.identityCardId),
      face: heroFace(leases, lead.identityCardId, lead.identityPrinting),
    },
    reducedMotion: appSession().settings.reducedMotion,
    cardName: cardNameOf,
  });
}

export interface AftermathPageInput {
  /** The page's size as the campaign screens lay themselves out (`host.frame`, or the route's own at `paint`). */
  readonly frame: CampaignFrame;
  readonly state: AftermathState;
  readonly leases: PictureLeases;
  readonly glyph: HintGlyph | null;
  /** The online host's strip and lines; absent offline, where the screen is exactly as it always was. */
  readonly room?: AftermathRoomView | null;
}

export function aftermathPageModelOf(input: AftermathPageInput): AftermathPageModel {
  const { frame, state, leases, glyph } = input;
  const room = input.room ?? null;
  const phone = frame.phone;
  const record = state.record;
  const finale = record
    ? (CAMPAIGN_RECORDS[record.campaignId as string]?.scenarioIds.at(-1) as string | undefined)
    : undefined;
  const art =
    record && appSession().settings.fadedCampaignArt
      ? sourcePicture(
          leases,
          campaignCoverPicture(record.campaignId as string) ?? (finale ? villainPicture(finale) : null),
          {
            x: 0.5,
            y: 0.2,
          },
        )
      : null;
  const motion = {
    reducedMotion: appSession().settings.reducedMotion,
    ...(record ? { accent: campaignAccentOf(record.campaignId as string) } : {}),
  };
  const base = {
    phone,
    art,
    stamp: null,
    story: null,
    content: null,
    recap: null,
    bar: null,
    comic: null,
    room: null,
    ...motion,
  };
  if (state.phase === "loading") return { ...base, status: t("aftermath.logging"), retry: null };
  if (state.phase === "error" || !record || !state.nodeId) {
    return {
      ...base,
      status: t("aftermath.error"),
      retry: { label: t("aftermath.retry"), back: t("aftermath.backOut") },
    };
  }
  const comic = comicUp(state) ? comicOf(state, leases, glyph) : null;
  if (comic) return { ...base, status: null, retry: null, comic };
  const nodeIds = campaignService()
    .definitionFor(record)
    .graph.nodes.map((node) => node.id);
  const number = issueNumberOf(nodeIds, state.nodeId);
  const group = state.group;
  const moment = momentOf(state, leases);
  // What the moment tells in full is not listed again under it.
  const rows = moment
    ? state.recap.filter((row) => row.track !== moment.covers && row.field !== moment.covers)
    : state.recap;
  const recap = state.phase === "summary" ? recapModelOf(rows) : null;
  const logged = recap !== null || moment !== null;
  const stamp = {
    won: t("aftermath.won", { number }),
    logged:
      // The recap says all of it, one by one.
      state.phase === "summary" && !logged
        ? aftermathStamp(record, state.nodeId, (id) => issueNumberOf(nodeIds, id)).loggedTag
        : null,
  };
  return {
    ...base,
    status: null,
    retry: null,
    stamp,
    story: storyOf(state, leases, phone),
    content: group
      ? group.collectionPick && state.phase !== "summary"
        ? { kind: "picker", picker: pickerOf(state, group, leases, phone), seat: group.currentSeatNumber }
        : { kind: "columns", columns: columnsOf(state, group, leases, room) }
      : { kind: "nothing", text: logged ? null : t("aftermath.nothing") },
    recap,
    ...(moment ? { moment } : {}),
    bar: ((bar) => (bar ? roomBarOf(bar, room, state.busy) : null))(barOf(state, phone, glyph)),
    room: state.phase === "group" ? (room?.model ?? null) : null,
  };
}
