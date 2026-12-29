/**
 * The rows under the Board's title bar and the options its table is laid out with, in one place for the Board and a
 * table being set up (#659): what setup lays out is where the Board then draws.
 */

import { besideItems } from "./beside-schemes.js";
import type { LooseMarks } from "./loose-marks.js";
import { foldedChips, stripItems } from "./loose-strip-items.js";
import { withMissionsAmongSchemes } from "./mission-schemes.js";
import type { GameState } from "@mc/engine";
import { battleStoryFor } from "../campaign/battle/index.js";
import type { RoomState } from "../live/room-state.js";
import type { BoardModel } from "./board-model.js";
import { guideRailWidthFor } from "./guide-panel-model.js";
import { competitiveStripOf, type CompetitiveStrip } from "./competitive-strip.js";
import {
  formFactorFor,
  PROMPT_ROW_HEIGHT,
  promptRowHeight,
  TURN_ROW_HEIGHT,
  type LayoutOptions,
  type Rect,
} from "./layout.js";
import { podStripHeight, podStripOf, type PodStrip } from "./pod-strip.js";
import type { HostPromptEntry } from "./room-host-prompt.js";
import { promptViewOf, roomChatOn, roomPromptsOf, type PromptView } from "./room-prompts.js";
import { roomPromptKey } from "./loose-online.js";
import { storyRowOf } from "./story-bubble-model.js";
import { actingOf, inRoomGame, whoseTurnOf, type TurnLine } from "./whose-turn.js";

export const POD_LINE = 18;

export interface RoomView {
  readonly turn: TurnLine | null;
  readonly prompt: PromptView | null;
  readonly chatOn: boolean;
}

export function roomViewOf(input: {
  readonly room: RoomState;
  readonly game: GameState | null;
  readonly replay: boolean;
  /** Seats the host chose to wait on. */
  readonly waiting: ReadonlySet<string>;
  readonly hostPrompt: HostPromptEntry | null;
  /** A prompt the title bar has had its say on (`roomPromptKey`), left out so the next one is first. */
  readonly passedOver?: string | null;
}): RoomView {
  const { room, game, replay, waiting, hostPrompt, passedOver = null } = input;
  if (!inRoomGame(room)) return { turn: null, prompt: null, chatOn: false };
  const acting = actingOf(game);
  const listed = replay ? [] : roomPromptsOf(room, acting, waiting, hostPrompt);
  const prompts = passedOver === null ? listed : listed.filter((prompt) => roomPromptKey(prompt) !== passedOver);
  return {
    turn: whoseTurnOf(room, acting),
    prompt: promptViewOf(prompts, room),
    chatOn: !replay && roomChatOn(room),
  };
}

/** How many characters a strip's line has room for. */
const stripChars = (width: number): number => Math.max(24, Math.floor((width - 120) / 6.5));

export function epicStripOf(input: {
  readonly room: RoomState;
  readonly game: GameState | null;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly now: number;
  readonly flipBanner: boolean;
  readonly nameOf: (cardId: string) => string;
}): PodStrip | null {
  const { room, game, viewport, now, flipBanner, nameOf } = input;
  if (!room.epic) return null;
  const compact = viewport.width > viewport.height && viewport.height <= 820;
  return podStripOf({ epic: room.epic, game, now, flipBanner, nameOf, compact }, stripChars(viewport.width));
}

export function sidesStripOf(model: Pick<BoardModel, "competitive">, width: number): CompetitiveStrip | null {
  return model.competitive ? competitiveStripOf(model.competitive, stripChars(width)) : null;
}

export const podStuckIn = (room: RoomState): boolean => room.epic?.podStuck === true && room.epic.hostsTable !== null;

export function chromeRowsOf(input: {
  readonly roomView: RoomView;
  readonly competitive: BoardModel["competitive"];
  readonly podStrip: PodStrip | CompetitiveStrip | null;
  readonly podStuck: boolean;
  /** The room is told on the title bar (`view/loose-online.ts`): no whose-turn or question row under it. */
  readonly onBar?: boolean;
}): {
  readonly competitiveTurn: { readonly text: string; readonly tone: "mine" | "other" } | null;
  readonly stuckPrompt: boolean;
  readonly turnRow: boolean;
  readonly chromeExtra: number;
} {
  const { roomView, competitive, podStrip, podStuck } = input;
  const competitiveTurn = competitive
    ? { text: competitive.turnLine, tone: competitive.inactive ? ("other" as const) : ("mine" as const) }
    : null;
  const stuckPrompt = roomView.prompt === null && podStuck;
  // Competitive's line names both sides and keeps its own row.
  const turnRow = Boolean((roomView.turn && !input.onBar) || competitiveTurn);
  const chromeExtra =
    (turnRow ? TURN_ROW_HEIGHT : 0) +
    // Epic never draws loose cards (`tableLayoutFor`), so its stuck notice is always a row of its own.
    (roomView.prompt
      ? input.onBar
        ? 0
        : promptRowHeight(roomView.prompt.actions.length)
      : stuckPrompt
        ? PROMPT_ROW_HEIGHT
        : 0) +
    podStripHeight(podStrip, POD_LINE, 44);
  return { competitiveTurn, stuckPrompt, turnRow, chromeExtra };
}

/** The height the title bar itself grows by through a battle that has a story. */
export function storyRowFor(
  campaign: { readonly campaignId: string; readonly nodeId: string } | undefined,
  viewport: Rect,
  /** The table's bar is one row on a phone either way up (`ChromeOptions.oneRow`). */
  oneRow = false,
): number {
  return campaign && battleStoryFor(campaign.campaignId, campaign.nodeId).length > 0 ? storyRowOf(viewport, oneRow) : 0;
}

/** The options of a table with nothing open over it; the Board adds what it has open. */
export function restingLayoutOptions(input: {
  readonly model: Pick<BoardModel, "team" | "scenarioPlayAreas"> & Partial<VillainModel>;
  readonly chromeExtra: number;
  readonly storyRow: number;
  readonly guideRail?: LayoutOptions["guideRail"];
  readonly cardScale: number;
  /** What the drawers read of the same game (`looseMarks`), so the two agree on which places have a tile. */
  readonly marks?: TableMarks;
}): LayoutOptions {
  const { model, chromeExtra, storyRow, guideRail, cardScale, marks = null } = input;
  return {
    ...(chromeExtra + storyRow > 0 ? { chromeExtra: chromeExtra + storyRow } : {}),
    playerCount: model.team.length + 1,
    neutralArea: model.scenarioPlayAreas.some((area) => area.neutral),
    scenarioArea: model.scenarioPlayAreas.length > 0,
    ...(guideRail ? { guideRail } : {}),
    ...(cardScale > 1 ? { cardScale } : {}),
    ...villainRowContent(model, marks),
  };
}

type VillainModel = Pick<
  BoardModel,
  "minions" | "captives" | "villain" | "environments" | "mainScheme" | "extraMainSchemes" | "sideSchemes"
>;

type TableMarks = Pick<LooseMarks, "byCard" | "evidence"> | null;

function villainRowContent(
  shown: Pick<BoardModel, "scenarioPlayAreas"> & Partial<VillainModel>,
  marks: TableMarks,
): Pick<LayoutOptions, "villainRow"> {
  // Beside a place's tile the strip is folded, so there a mission is one of the schemes (`mission-schemes.ts`).
  const { minions, captives = [], environments, extraMainSchemes, sideSchemes } = shown;
  if (!minions || !environments || !extraMainSchemes || !sideSchemes) return {};
  const model = withMissionsAmongSchemes({ ...shown, sideSchemes });
  return {
    villainRow: {
      minions: minions.length,
      attached: model.villain?.attachments.length ?? 0,
      environments: environments.length,
      mains: 1 + extraMainSchemes.length,
      sides: model.sideSchemes.length,
      beside: besideItems({ captives, environments }, marks?.byCard),
      // A test or setup table may give only what the row counts.
      ...("setAside" in model ? { chips: chipsOf(model as BoardModel, marks?.evidence ?? null) } : {}),
    },
  };
}

const chipsOf = (model: BoardModel, evidence: number | null): number =>
  foldedChips(stripItems(model, { evidence, referenceCards: [] }));

/**
 * The options of the table a game is set up on: the Board's own resting ones, with the rows its title bar will have and
 * the rail a guided run opens beside it.
 */
export function setupLayoutOptions(input: {
  readonly model: Pick<BoardModel, "team" | "scenarioPlayAreas" | "competitive">;
  readonly viewport: Rect;
  readonly room: RoomState;
  readonly game: GameState | null;
  readonly hostPrompt: HostPromptEntry | null;
  readonly campaign: { readonly campaignId: string; readonly nodeId: string } | undefined;
  readonly guidedRun: boolean;
  readonly cardScale: number;
  readonly now: number;
  readonly nameOf: (cardId: string) => string;
  readonly onBar?: boolean;
  readonly marks?: TableMarks;
}): { readonly options: LayoutOptions; readonly roomView: RoomView; readonly storyRow: number } {
  const { model, viewport, room, game, hostPrompt, campaign, guidedRun, cardScale, now, nameOf, marks = null } = input;
  const roomView = roomViewOf({ room, game, replay: false, waiting: new Set(), hostPrompt });
  const podStrip =
    epicStripOf({ room, game, viewport, now, flipBanner: false, nameOf }) ?? sidesStripOf(model, viewport.width);
  const { chromeExtra } = chromeRowsOf({
    roomView,
    competitive: model.competitive,
    podStrip,
    podStuck: podStuckIn(room),
    ...(input.onBar ? { onBar: true } : {}),
  });
  // Setup is only ever drawn on a table of loose cards.
  const storyRow = storyRowFor(campaign, viewport, true);
  const form = formFactorFor(viewport.width, viewport.height);
  // The rail a lesson's panel stands in (`scenes/board/guide-mount.ts`), as it is first opened.
  const guideRail =
    guidedRun && (form === "desktop" || form === "tabletLandscape")
      ? { side: "left" as const, width: guideRailWidthFor(viewport.width, form) }
      : undefined;
  const options = restingLayoutOptions({ model, chromeExtra, storyRow, guideRail, cardScale, marks });
  return { options, roomView, storyRow };
}
