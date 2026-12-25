/**
 * The campaign map's page model (#1688): the map model (`view/campaign-map-model.ts`) in words and pictures, and the plate
 * for the place selected. The elements render this and decide nothing.
 */
import type { CampaignLog } from "@mc/engine";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { issueTitleIn, villainIn } from "../../../campaign/campaign-text.js";
import type { CampaignMap, MapWindow } from "../../../campaign/maps/campaign-map.js";
import { storyFor, type CampaignStory } from "../../../campaign/story.js";
import type {
  MapActionModel,
  MapPlaceLook,
  MapPlaceModel,
  RunMapModel,
  RunPlateModel,
} from "../../../components/run/run-map.types.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { artboardPicture, campaignPagePicture } from "../../../ui/campaign-chrome.js";
import type {
  CampaignMapModel,
  MapIssuePlace,
  MapMarketPlace,
  MapPlace,
  MapSeatUnits,
} from "../../../view/campaign-map-model.js";
import type { CampaignRunModel, RunPageCrop } from "../../../view/campaign-run-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { cardNameIn } from "../../../view/market-card-text.js";
import { cardPicture, heroFace, sourcePicture } from "../briefing/pictures.js";
import type { RunPageInput } from "./page-model.js";

/** How many pixels across a sealed place is baked: its colours come through, nobody's face does. */
const SEALED_CELLS = 7;

export interface RunMapInput {
  readonly model: CampaignMapModel;
  readonly chart: Pick<CampaignMap, "setting" | "start" | "words">;
  readonly seats: CampaignLog["seats"];
  /** The place chosen, or null for where the crew is. */
  readonly selected: string | null;
  /** Back from a place's own page rather than newly here. */
  readonly returning: boolean;
  readonly reducedMotion: boolean;
}

type Input = RunPageInput & { readonly map: RunMapInput; readonly model: CampaignRunModel };

const nameOfCard = (cardId: string): string => {
  const card = campaignCardsById().get(cardId);
  return cardNameIn(cardId, card ? cardDisplayName(card) : cardId);
};

/** The cards' names; one that several heroes took is said once, with how many. */
function namesOf(cardIds: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const name of cardIds.map(nameOfCard)) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
}

function heroNameOf(seats: CampaignLog["seats"], seatNumber: number): string {
  const seat = seats.find((candidate) => candidate.seatNumber === seatNumber);
  const card = seat ? campaignCardsById().get(seat.identityCardId) : undefined;
  return card ? cardDisplayName(card) : t("market.seatFallback", { number: seatNumber });
}

function lookOf(place: MapPlace): MapPlaceLook {
  if (place.kind === "market") return place.state;
  switch (place.row.status) {
    case "finished":
      return place.failed ? "failed" : place.row.won ? "won" : "lost";
    case "current":
      return "next";
    case "open":
      return place.pick === "waits" ? "later" : "next";
    case "sealed":
      return "sealed";
  }
}

function lineOf(place: MapPlace, look: MapPlaceLook): string {
  switch (look) {
    case "won":
      return place.kind === "issue" && place.losses > 0
        ? t("map.state.wonOnTry", { number: place.losses + 1 })
        : t("map.state.won");
    case "lost":
      return t("map.state.lost");
    case "failed":
      return t("map.state.failed");
    case "next":
      if (place.kind === "issue" && place.pick)
        return place.marks ? t("map.state.marks", place.marks) : t("map.state.choice");
      return t("map.state.next");
    case "sealed":
      return t("map.state.sealed");
    case "open":
      return t("map.state.marketOpen");
    case "passed":
      return place.kind === "market" && place.bought.length === 0
        ? t("map.state.marketMissed")
        : t("map.state.marketPassed");
    case "later":
      return place.kind === "issue" ? t("map.state.waits") : t("map.state.marketLater");
    case "shut":
      return t("map.state.marketShut");
    case "unknown":
      return t("map.state.marketUnknown");
  }
}

/** The page or stall picture `window` looks into, and its size in its own pixels. */
function pictureOf(input: Input, story: CampaignStory | undefined, kind: MapPlace["kind"], window: MapWindow) {
  const stall = kind === "market";
  const size = stall ? story?.stallKeeper : story?.pages?.find((page) => page.file === window.file);
  const source = stall
    ? artboardPicture(input.campaignId, window.file)
    : campaignPagePicture(input.campaignId, window.file);
  const src = sourcePicture(input.leases, source)?.src;
  if (!size || !src) return null;
  const rect = { x: window.x, y: window.y, w: window.size, h: window.size };
  const crop: RunPageCrop = { file: window.file, width: size.width, height: size.height, rect, beats: [rect] };
  return { src, crop };
}

function placeOf(input: Input, story: CampaignStory | undefined, place: MapPlace): MapPlaceModel {
  const look = lookOf(place);
  const sealed = look === "sealed";
  const picture = pictureOf(input, story, place.kind, place.spec.window);
  const name = sealed ? t(input.map.chart.words.sealed) : t(place.spec.name);
  const line = lineOf(place, look);
  // Its place in the run, which tells one Market from the next for a screen reader.
  const between = place.kind === "market" ? betweenOf(place) : null;
  const number = place.kind === "issue" && !unvisited(place) ? place.row.number || null : null;
  return {
    id: place.id,
    kind: place.kind,
    look,
    spot: place.spec.spot,
    afoot: place.kind === "issue" && place.spec.afoot === true,
    glow: place.spec.glow,
    art:
      sealed || !picture
        ? { kind: "pixels", src: picture ? input.pixels(picture.src, picture.crop.rect, SEALED_CELLS) : null }
        : { kind: "page", ...picture },
    number,
    name,
    line,
    label: [number === null ? null : t("map.kicker.issue", { number }), name, between, line].filter(Boolean).join(", "),
  };
}

/** "+3 units for each hero", or one line a hero where they differ. */
function earnedLines(seats: CampaignLog["seats"], earned: readonly MapSeatUnits[]): readonly string[] {
  const first = earned[0];
  if (!first) return [];
  if (earned.length > 1 && earned.length === seats.length && earned.every((seat) => seat.units === first.units))
    return [tPlural("map.earned", first.units)];
  return earned.map(({ seatNumber, units }) => tPlural("map.earnedBy", units, { hero: heroNameOf(seats, seatNumber) }));
}

type Plate = Pick<RunPlateModel, "kicker" | "title" | "lines" | "cards"> & {
  readonly actions: readonly Omit<MapActionModel, "glyph">[];
};

const act = (type: "market" | "briefing" | "finale", label: string): Plate["actions"][number] => ({
  type,
  target: "",
  stop: type,
  label,
  primary: true,
});

/** Failed without a game: no turn on the route, no villain, nothing to look back at. */
const unvisited = (place: MapIssuePlace): boolean => place.failed !== null && !place.played;

function issuePlate(input: Input, place: MapIssuePlace): Plate {
  const { row } = place;
  const { seats, model: map } = input.map;
  // An issue still to be chosen has no number and, unless it was played before, no villain to name yet.
  const issue = row.number && !unvisited(place) ? t("map.kicker.issue", { number: row.number }) : "";
  const title = issueTitleIn(input.campaignId, row.nodeId, row.title);
  // A case that failed without a game was never anyone's.
  const villain = unvisited(place) ? "" : villainIn(row.villain ?? "");
  if (row.status === "finished") {
    return {
      kicker: [issue, villain, lineOf(place, lookOf(place))].filter(Boolean).join(" · "),
      title,
      lines: [
        ...(place.failed && place.spec.failed ? [t(`map.failed.${place.failed}`), t(place.spec.failed)] : []),
        ...earnedLines(seats, place.earned),
        ...place.memories.map(({ spec, count, cardIds }) => tPlural(spec.say, count, { cards: namesOf(cardIds) })),
      ],
      cards: [],
      actions: [
        ...(row.pageCrop && place.played
          ? [
              {
                type: "read" as const,
                target: row.nodeId,
                stop: `read:${row.nodeId}`,
                label: t("map.act.read"),
                primary: false,
              },
            ]
          : []),
        ...(place.played
          ? [
              {
                type: "open" as const,
                target: row.nodeId,
                stop: `issue:${row.nodeId}`,
                label: t("map.act.open"),
                primary: false,
              },
            ]
          : []),
      ],
    };
  }
  if (row.status === "current" || row.status === "open") {
    const stop = map.places[map.here];
    return {
      kicker: [issue, villain, lineOf(place, lookOf(place))].filter(Boolean).join(" · "),
      title,
      lines: [
        ...(place.losses > 0 ? [tPlural(map.anyOrder ? "map.lostHere" : "map.tries", place.losses)] : []),
        ...(place.pick && place.marks ? [tPlural("map.marks", place.marks.count, { of: place.marks.of })] : []),
        stop?.kind === "market"
          ? t("map.next.marketFirst")
          : place.pick
            ? t(`map.next.${place.pick}`)
            : t(place.spec.next ?? input.map.chart.words.next),
      ],
      cards: [],
      actions:
        place.pick === "waits"
          ? []
          : [
              act(
                "briefing",
                row.pageCrop && row.number ? t("run.cta.read", { number: row.number }) : t("run.cta.briefing"),
              ),
            ],
    };
  }
  return {
    kicker: `${issue} · ${t("map.state.sealed")}`,
    title: t(input.map.chart.words.sealed),
    lines: [t(input.map.chart.words.sealedBody ?? "map.sealed.body")],
    cards: [],
    actions: [],
  };
}

/** "Between issues 2 and 3". */
const betweenOf = (place: MapMarketPlace): string =>
  t("map.kicker.market", { before: place.before - 1, number: place.before });

function marketPlate(input: Input, place: MapMarketPlace): Plate {
  const { seats } = input.map;
  const hero = (seatNumber: number): string => heroNameOf(seats, seatNumber);
  const lines = (): readonly string[] => {
    switch (place.state) {
      case "open":
        return [
          t("map.market.open", { number: place.before }),
          place.wallets
            .map(({ seatNumber, units }) => tPlural("map.units", units, { hero: hero(seatNumber) }))
            .join(" · "),
        ];
      case "passed":
        return [place.bought.length > 0 ? t("map.market.bought") : t("map.market.nothing")];
      case "later":
        return [t("map.market.later", { number: place.before - 1 })];
      case "shut":
        return [t("map.market.shut")];
      case "unknown":
        return [t("map.market.unknown")];
    }
  };
  return {
    kicker: [betweenOf(place), lineOf(place, place.state)].join(" · "),
    title: t(place.spec.name),
    lines: lines(),
    cards: place.bought.map(({ seatNumber, cardId }) => {
      const name = nameOfCard(cardId);
      return { cardId, name, hero: hero(seatNumber), picture: cardPicture(input.leases, cardId, name) };
    }),
    actions: place.state === "open" ? [act("market", t("map.act.market"))] : [],
  };
}

function plateOf(input: Input, place: MapPlace): RunPlateModel {
  const { model: run } = input;
  const { model: map } = input.map;
  const plate = place.kind === "issue" ? issuePlate(input, place) : marketPlate(input, place);
  const crew = map.places[map.here];
  const ended = run.won || run.lost || run.finished;
  const actions: Plate["actions"] = [
    ...plate.actions,
    // Between two choices the crew is at the place they last played, or nowhere yet: their way on is the Briefing, which marks two
    // more cases before anyone chooses, and may leave nothing to choose.
    ...(!ended && (!crew || crew.id === place.id) && map.anyOrder && plate.actions.every((action) => !action.primary)
      ? [act("briefing", t("run.cta.briefing"))]
      : []),
    // A won run's way on is its Finale, from every place; a run under way always offers the way back to the crew.
    ...(run.won ? [act("finale", t("run.finale"))] : []),
    ...(!ended && plate.actions.every((action) => !action.primary) && crew && crew.id !== place.id
      ? [{ type: "place" as const, target: crew.id, stop: "crew", label: t(input.map.chart.words.back), primary: true }]
      : []),
  ];
  const won = place.kind === "issue" && place.row.status === "finished" && place.row.won;
  const over = run.won ? [t("run.won")] : run.lost || run.finished ? [t("run.over")] : [];
  const lines = crew?.id === place.id ? [...over, ...plate.lines] : plate.lines;
  return {
    ...plate,
    glow: place.spec.glow,
    lines: lines.length > 0 || !won ? lines : [t("map.memory.none")],
    actions: actions.map((action) => ({ ...action, glyph: action.primary ? input.glyphs.cta : null })),
  };
}

export function runMapPageOf(input: Input): { readonly stage: RunMapModel; readonly plate: RunPlateModel } {
  const { model, seats, selected, chart, returning, reducedMotion } = input.map;
  const story = storyFor(input.campaignId);
  // With nowhere chosen yet, the first place they could go.
  const chosen = model.places.find((place) => place.id === selected) ?? model.places[model.here] ?? model.places[0]!;
  return {
    stage: {
      label: t("map.label"),
      setting: chart.setting,
      start: chart.start,
      places: model.places.map((place) => placeOf(input, story, place)),
      here: model.here,
      anyOrder: model.anyOrder,
      hereLabel: t("map.here"),
      selected: chosen.id,
      crew: seats.map((seat) => ({
        name: heroNameOf(seats, seat.seatNumber),
        picture: heroFace(input.leases, seat.identityCardId, seat.identityPrinting),
      })),
      returning,
      reducedMotion,
    },
    plate: plateOf(input, chosen),
  };
}
