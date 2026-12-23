/** The settings panel's model: the table's settings in groups of toggle, choice, mode and mod rows. */
import type {
  LobbySettingsGroup,
  LobbySettingsItem,
  LobbySettingsModel,
  PictureSource,
} from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t, tPlural } from "../../i18n/translate.js";
import { villainPicture } from "../../ui/campaign-chrome.js";
import { competitivePlanFrom, expertOn, expertPatch, tieBreaksOn } from "../../view/competitive-lobby-model.js";
import { isLanRoom } from "../../view/lan-room.js";
import { newEpicPlan } from "../../view/epic-lobby-model.js";
import { hostSeesHandsOf, openHandsOf, perilHidesHandsOf } from "../../view/hand-privacy.js";
import {
  CHEATS_NOTE_KEY,
  cheatsOn,
  guestModRows,
  hostModRows,
  playModeKeys,
  tableRuleRows,
  toggleModPatch,
  toggleTableRulePatch,
  undoRows,
  villainPacingKeys,
} from "../../view/room-lobby-model.js";
import { ROOM_MODE_COPY, type RoomModeId } from "../../view/room-mode-picker.js";
import { pacingOf } from "../../view/villain-pacing.js";
import { roomDetailsGroups } from "./lobby-room-model.js";
import { hostingGroups } from "./lobby-hosting-model.js";
import { seatMoveGroups } from "./lobby-seat-move-model.js";
import { setListed } from "./lobby-listing.js";
import { mayRemoveIn } from "../../view/room-remove-model.js";
import { button, keyed, type ModelCtx } from "./lobby-buttons.js";

type SettingsPatch = NonNullable<Parameters<ModelCtx["api"]["setLobby"]>[0]["settings"]>;
type Settings = NonNullable<ModelCtx["st"]["room"]["settings"]>;

export function settingsModel(
  ctx: ModelCtx,
  titled: boolean,
  listedInHeader: boolean,
  /** A server's branding switch, where the header has no room for its button (#1454). */
  branding: LobbySettingsItem | null = null,
): LobbySettingsModel {
  const { st, api, ops } = ctx;
  const state = st.room;
  const settings = state.settings;
  const host = st.isHost();
  const lan = isLanRoom(state);
  const title = titled ? t("room.settings.title") : null;
  if (!settings) return { title, loading: t("room.state.connecting"), readOnly: null, groups: [] };

  const set = (patch: SettingsPatch): void => api.setLobby({ settings: patch });
  /** The table rules are the running game's: the next game may change them. */
  const rulesFixed = (state.started && !state.gameOver) || !!state.epic?.start;
  const toggle = (
    key: string,
    name: string,
    detail: string,
    on: boolean,
    change: () => void,
    locked = false,
  ): LobbySettingsItem => {
    ctx.actions.set(key, change);
    return {
      kind: "toggle",
      stop: key,
      title: name,
      detail,
      on,
      onLabel: t("room.on"),
      offLabel: t("room.off"),
      pressable: host && !locked,
      command: { type: "setting", key },
    };
  };
  const choice = (
    key: string,
    name: string,
    detail: string,
    selected: boolean,
    pressable: boolean,
    choose: () => void,
  ): LobbySettingsItem => {
    ctx.actions.set(key, choose);
    return { kind: "choice", stop: key, title: name, detail, selected, pressable, command: { type: "setting", key } };
  };
  // A server that does not list rooms (#1454, the `no-live-list` capability): off and fixed, with the reason in place of the detail.
  const listed = (): LobbySettingsItem =>
    state.liveListOff
      ? toggle("listed", t("room.listed.title"), t("room.listed.serverOffDetail"), false, () => {}, true)
      : toggle("listed", t("room.listed.title"), t("room.listed.detail"), settings.listed === true, () =>
          setListed(ctx, settings.listed !== true),
        );

  const groups: LobbySettingsGroup[] = [];
  // The host's Live now toggle leads the settings when the header has no room for it (a phone).
  groups.push({ id: "lead", heading: null, items: host && !listedInHeader && !lan ? [listed()] : [] });
  // The host's room name and password, on a server that has them (#1454).
  groups.push(...roomDetailsGroups(ctx));
  // The host's way to let the people it removed and kept out back in (#1598), only while the room keeps someone out.
  groups.push(...unblockGroups(ctx));

  // Standard, Epic (Trickster Takeover) or Competitive: the organizer's choice, everyone's to read.
  const epicOn = state.epic !== null;
  const campaignOn = settings.campaign !== undefined;
  const modeNow: RoomModeId = campaignOn
    ? "campaign"
    : state.competitive
      ? "competitive"
      : epicOn
        ? "epic"
        : "standard";
  const modeItems: LobbySettingsItem[] = [];
  if (host) {
    const choose = (mode: RoomModeId): void => {
      // Campaign always opens the run picker (the same mode again changes the run); the picker binds the run itself.
      if (mode === "campaign") return ops.openRunPicker();
      if (mode === modeNow) return;
      // The room keeps a finished game on its one table, so it can no longer become an Epic room.
      if (mode === "epic" && st.room.started) return ops.say(t("room.modes.epicNeedsNewRoom"));
      const take = (): void => {
        if (mode === "epic") ops.sendPlan(newEpicPlan());
        else if (mode === "competitive") ops.sendCompetitive(competitivePlanFrom(st.room.seats));
        else set({ mode: "standard" });
      };
      // Leaving a campaign frees the seats and mods the run set first (the room refuses Epic and Competitive while it holds one).
      if (modeNow === "campaign") void ops.stopCampaign().then((stopped) => stopped && take());
      else take();
    };
    const copy = ROOM_MODE_COPY[modeNow];
    // The room holds its mode for as long as a game runs, and an Epic one for good once its tables have been started.
    const locked = epicOn
      ? state.epic!.start !== null || state.epic!.tables.some((table) => table.status !== "lobby")
      : state.started && !state.gameOver;
    modeItems.push({
      kind: "mode",
      pictures: copy.art.map((id): PictureSource => {
        const picture = villainPicture(id);
        return { src: picture?.url ?? null, cover: { x: picture?.focus?.x ?? 0.5, y: picture?.focus?.y ?? 0.3 } };
      }),
      title: t(copy.title),
      tagline: t(copy.tagline),
      change: keyed(
        ctx,
        "setting",
        LOBBY_STOP.modeChange,
        t("room.modes.change"),
        "secondary",
        () => ops.openModePicker(modeNow, choose),
        locked ? { enabled: false, reason: t("room.modes.locked") } : {},
      ),
    });
    if (state.competitive) {
      modeItems.push({ kind: "text", text: t("comp.friendly") });
      modeItems.push(
        toggle("comp:tie", t("comp.tiebreaks.title"), t("comp.tiebreaks.detail"), tieBreaksOn(state), () =>
          set({ tieBreaks: !tieBreaksOn(state) }),
        ),
        toggle(
          "comp:expert",
          t("comp.expert.title"),
          t("comp.expert.detail"),
          expertOn(state),
          () => set(expertPatch(state)),
          rulesFixed,
        ),
      );
    }
  } else {
    modeItems.push({
      kind: "text",
      bold: true,
      text: t(
        campaignOn
          ? "room.modes.campaign.title"
          : state.competitive
            ? "comp.mode.competitive"
            : epicOn
              ? "epic.mode.epic"
              : "epic.mode.standard",
      ),
    });
    if (state.competitive) {
      const on = (v: boolean): string => (v ? t("room.on") : t("room.off"));
      modeItems.push({
        kind: "text",
        text: `${t("comp.tiebreaks.title")}: ${on(tieBreaksOn(state))} · ${t("comp.expert.title")}: ${on(expertOn(state))}`,
      });
      modeItems.push({ kind: "text", text: t("comp.friendly") });
    }
  }
  groups.push({ id: "mode", heading: t("epic.mode.title"), items: modeItems });

  groups.push({
    id: "play",
    heading: t("room.mode.title"),
    items: (["strict", "host"] as const).map((mode) =>
      choice(
        `mode:${mode}`,
        t(playModeKeys[mode].title),
        t(playModeKeys[mode].detail),
        settings.playMode === mode,
        host,
        () => set({ playMode: mode }),
      ),
    ),
  });
  // Villain phase pacing (#881): who steps a guest's villain phase screen along.
  groups.push({
    id: "villain",
    heading: t("room.villain.title"),
    items: (["host", "each"] as const).map((value) =>
      choice(
        `villain:${value}`,
        t(villainPacingKeys[value].title),
        t(villainPacingKeys[value].detail),
        pacingOf(settings) === value,
        host,
        () => set({ villainPacing: value }),
      ),
    ),
  });
  // Undo: who may take a move back (Strict forces Off).
  groups.push({
    id: "undo",
    heading: t("room.undo.title"),
    items: undoRows(settings).map((row) =>
      choice(
        `undo:${row.value}`,
        t(row.titleKey),
        t(row.detailKey),
        row.selected,
        host && settings.playMode !== "strict",
        () => set({ undo: row.value }),
      ),
    ),
  });
  // Cheats: the host's own cheats on or off, fixed once the game starts; the note is for everyone.
  groups.push({
    id: "cheats",
    heading: t("room.cheats.title"),
    items: [
      toggle(
        "cheats",
        t("room.cheats.title"),
        t("room.cheats.detail"),
        cheatsOn(settings),
        () => set({ cheats: !cheatsOn(settings) }),
        state.started,
      ),
      { kind: "text", text: t(CHEATS_NOTE_KEY) },
    ],
  });
  // A campaign run keeps the house rules it was signed with, so its room has none to choose. A running game keeps its
  // own too, so they are fixed until it is over, and an Epic room's from its start on.
  if (!settings.campaign)
    groups.push({
      id: "rules",
      heading: t("room.rules.title"),
      items: tableRuleRows(settings).map((rule) =>
        toggle(
          `rule:${rule.key}`,
          t(rule.titleKey),
          t(rule.detailKey),
          rule.on,
          () => set(toggleTableRulePatch(settings, rule.key)),
          rulesFixed,
        ),
      ),
    });
  // Co-hosts and Hand over (#884): the host's own, only in a room that offers host hand-over.
  groups.push(...hostingGroups(ctx));
  // Your seat (#886): move it to another device, for anyone holding one in a room that can.
  groups.push(...seatMoveGroups(ctx));
  groups.push({ id: "mods", heading: t("room.mods.title"), items: modItems(ctx, settings, host, toggle, set) });
  groups.push({
    id: "seats",
    heading: t("room.seatsSetting.heading"),
    items: [
      toggle("multi", t("room.multi.title"), t("room.multi.detail"), settings.multiSeat, () =>
        set({ multiSeat: !settings.multiSeat }),
      ),
      toggle("askToSit", t("room.askToSit.title"), t("room.askToSit.detail"), settings.askToSit === true, () =>
        set({ askToSit: settings.askToSit !== true }),
      ),
      toggle("chat", t("room.chatSetting.title"), t("room.chatSetting.detail"), settings.chat, () =>
        set({ chat: !settings.chat }),
      ),
      // Chosen when opening the game (#881): may the host take over or hand off a hero when its player leaves?
      toggle("handover", t("room.handover.title"), t("room.handover.detail"), settings.handover !== false, () =>
        set({ handover: settings.handover === false }),
      ),
      // Chosen in the lobby (#887): does the host's board draw every hand face up? Off by default.
      toggle("hands", t("room.handsSetting.title"), t("room.handsSetting.detail"), hostSeesHandsOf(state), () =>
        set({ hostSeesHands: !hostSeesHandsOf(state) }),
      ),
      // A teaching table where every seated device (and watchers) sees every hand. Off by default.
      toggle("openHands", t("room.openHands.title"), t("room.openHands.detail"), openHandsOf(state), () =>
        set({ openHands: !openHandsOf(state) }),
      ),
      // While a Peril decision is open, the deciding player's screen draws the other hands face down (#1237). On by default.
      toggle("perilHands", t("room.perilHands.title"), t("room.perilHands.detail"), perilHidesHandsOf(state), () =>
        set({ perilHidesHands: !perilHidesHandsOf(state) }),
      ),
      // The host's opt-in to the public "Live now" list: a guest reads it here, the host has it in the header or up top.
      ...(host || lan ? [] : [listed()]),
    ],
  });
  return { title, loading: null, readOnly: host ? null : t("room.settings.readOnly"), own: branding, groups };
}

/** "Let removed players back in (n)": the host's group while the room keeps someone out, asking before it acts. */
function unblockGroups(ctx: ModelCtx): LobbySettingsGroup[] {
  const { st, api, ops } = ctx;
  const count = st.room.blockedCount;
  if (!mayRemoveIn(st.room) || count <= 0) return [];
  const press = keyed(ctx, "setting", LOBBY_STOP.unblock, tPlural("room.unblock.button", count), "secondary", () =>
    ops.confirm(t("room.unblock.title"), t("room.unblock.body"), t("room.unblock.confirm"), () =>
      api.unblockParticipants(),
    ),
  );
  return [{ id: "removed", heading: t("room.remove.heading"), items: [{ kind: "action", button: press }] }];
}

function modItems(
  ctx: ModelCtx,
  settings: Settings,
  host: boolean,
  toggle: (
    key: string,
    name: string,
    detail: string,
    on: boolean,
    change: () => void,
    locked?: boolean,
  ) => LobbySettingsItem,
  set: (patch: SettingsPatch) => void,
): LobbySettingsItem[] {
  if (host) {
    const allowed = ctx.st.room.modsAllowed;
    const rows = hostModRows(settings, ctx.installed, allowed);
    // What the server's owner has ruled (#1454) comes first: it is why some of the switches do nothing.
    const rule: LobbySettingsItem[] =
      allowed === null
        ? []
        : [{ kind: "text", text: t(allowed.length === 0 ? "room.mods.serverNone" : "room.mods.serverSome") }];
    if (rows.length === 0) return [...rule, { kind: "text", text: t("room.mods.none") }];
    return [
      ...rule,
      ...rows.map((mod) =>
        toggle(
          `mod:${mod.id}`,
          mod.name,
          `${mod.id} v${mod.version}`,
          mod.allowed,
          () => set(toggleModPatch(settings, { id: mod.id, version: mod.version })),
          mod.locked,
        ),
      ),
    ];
  }
  const rows = guestModRows(settings, ctx.installed);
  if (rows.length === 0) return [{ kind: "text", text: t("room.mods.noneAllowed") }];
  return rows.map((mod) => ({
    kind: "mod" as const,
    name: `${mod.id} v${mod.version}`,
    state: mod.have ? `✓ ${t("room.mods.have")}` : `✗ ${t("room.mods.missing")}`,
    store: mod.have
      ? null
      : button(LOBBY_STOP.modStore(mod.id), t("room.mods.store"), "secondary", { type: "mod-store", mod: mod.id }),
  }));
}
