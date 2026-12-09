/**
 * The room host's game mode picker: four box-art tiles (Standard, Epic, Competitive, Campaign) and what the mode in focus is
 * about. Plain data only; `scenes/room-mode-picker.ts` mounts `mc-room-mode-picker`, which lays it out in CSS. What a mode does when chosen stays
 * with the lobby (`scenes/room-lobby.ts`): this only says which mode, and how it is described.
 *
 */
import type { MessageKey } from "../i18n/translate.js";

export type RoomModeId = "standard" | "epic" | "competitive" | "campaign";
export const ROOM_MODES: readonly RoomModeId[] = ["standard", "epic", "competitive", "campaign"];

export interface RoomModeCopy {
  readonly title: MessageKey;
  readonly tagline: MessageKey;
  readonly facts: readonly { readonly label: MessageKey; readonly text: MessageKey }[];
  /** The scenarios whose villain art fronts the box; two split the box across its middle. */
  readonly art: readonly string[];
}

const facts = (id: RoomModeId): RoomModeCopy["facts"] => [
  { label: "room.modes.who", text: `room.modes.${id}.who` as MessageKey },
  { label: "room.modes.how", text: `room.modes.${id}.how` as MessageKey },
  { label: "room.modes.different", text: `room.modes.${id}.different` as MessageKey },
  { label: "room.modes.length", text: `room.modes.${id}.length` as MessageKey },
];

export const ROOM_MODE_COPY: Readonly<Record<RoomModeId, RoomModeCopy>> = {
  standard: {
    title: "epic.mode.standard",
    tagline: "room.modes.standard.tagline",
    facts: facts("standard"),
    art: ["rhino"],
  },
  epic: {
    title: "epic.mode.epic",
    tagline: "room.modes.epic.tagline",
    facts: facts("epic"),
    art: ["god-of-lies"],
  },
  competitive: {
    title: "comp.mode.competitive",
    tagline: "room.modes.competitive.tagline",
    facts: facts("competitive"),
    art: ["registration-iron-man", "resistance-captain-america"],
  },
  campaign: {
    title: "room.modes.campaign.title",
    tagline: "room.modes.campaign.tagline",
    facts: facts("campaign"),
    art: ["master-mold"],
  },
};

/** The mode the info panel shows: what the pointer or focus is over, else the one picked. */
export const modeInFocus = (picked: RoomModeId, over: RoomModeId | null): RoomModeId => over ?? picked;
