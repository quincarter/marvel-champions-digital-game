/**
 * What each `mc-room-lobby` event does. One typed event comes up from the page; this switches over it. Keyed buttons
 * (settings, Epic, Competitive) run what their model registered this draw (`actions`).
 */
import type { McTextField } from "@mc/ui";
import type { LobbyEvent } from "../../components/room-lobby/room-lobby.types.js";
import { recallChatPopout } from "../../platform/room.js";
import { popOutRoomChat } from "../chat-popout-open.js";
import { keepChatDraft, keptChatDraft } from "../../view/room-chat-draft.js";
import { shareableJoinLink } from "../../live/join-link.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { copyText } from "../../ui/report-export.js";
import { seatRows } from "../../view/room-lobby-model.js";
import { installedPacks } from "./lobby-table.js";
import type { LobbyNav } from "./lobby-nav.js";
import type { LobbyFlows } from "./lobby-start.js";
import { t } from "../../i18n/translate.js";
import { chatSendBlock } from "../../view/room-chat-send.js";
import type { LobbyHost } from "./lobby-state.js";

export interface LobbyActionDeps extends LobbyHost {
  readonly nav: LobbyNav;
  readonly flows: LobbyFlows;
  /** What a keyed button does, as registered by the last draw. */
  readonly keyed: () => ReadonlyMap<string, () => void>;
  /** The chat field, while the chat shows. */
  readonly field: () => McTextField | null;
  /** Whether this device can touch-type into a field without a soft keyboard (a mouse device refocuses after Send). */
  readonly touch: boolean;
  readonly onTab: (tab: "seats" | "settings" | "chat") => void;
}

export class LobbyActions {
  readonly #d: LobbyActionDeps;

  constructor(deps: LobbyActionDeps) {
    this.#d = deps;
  }

  on(event: LobbyEvent): void {
    const { st, api, nav } = this.#d;
    switch (event.type) {
      case "blocked":
        this.#d.say(event.reason);
        this.#d.redraw();
        return;
      case "leave":
        return nav.leave();
      case "copy-link":
        return this.#copyLink();
      case "tab":
        return this.#d.onTab(event.tab);
      case "setup":
        return nav.setUpTable();
      case "seat-count":
        return nav.setSeatCount(event.to);
      case "dismiss-result":
        st.startResult = null;
        return this.#d.redraw();
      case "seat":
        if (event.action === "ask" || event.action === "take") api.requestSeat(event.seat);
        else if (event.action === "leave" || event.action === "withdraw") api.releaseSeat(event.seat);
        else if (event.participant) api.denySeat(event.seat, event.participant);
        return;
      case "seat-play":
        return this.#play(event.seat, event.kind);
      case "seat-give":
        if (event.participant === undefined) {
          st.picking = st.picking === event.seat ? null : event.seat;
        } else {
          st.picking = null;
          api.assignSeat(event.seat, event.participant);
        }
        return this.#d.redraw();
      case "seat-answer":
        if (event.answer === "approve") api.assignSeat(event.seat, event.participant);
        else api.denySeat(event.seat, event.participant);
        return;
      case "seat-deck":
        return nav.pickDeck(event.seat, event.kind === "preset");
      case "mod-store":
        return nav.modStore(event.mod);
      case "setting":
      case "epic":
      case "competitive":
        return this.#d.keyed().get(event.key)?.();
      case "chat":
        return this.#chat(event.what);
      case "footer":
        return this.#footer(event.action);
      case "campaign":
        if (event.what === "log") return nav.openCampaignLog();
        if (event.what === "replace") return void nav.replaceCopy(event.stamp);
        return event.what === "keep" ? nav.keepMine() : void nav.stopCampaign();
    }
  }

  #footer(action: Extract<LobbyEvent, { type: "footer" }>["action"]): void {
    const { st } = this.#d;
    if (action === "start") void this.#d.flows.start();
    else if (action === "ready-check") this.#d.api.startReadyCheck();
    else if (action === "stay") {
      st.confirmLeave = false;
      this.#d.redraw();
    } else if (action === "enter-password") this.#d.nav.enterPassword();
    else this.#d.nav.goTitle();
  }

  #copyLink(): void {
    const { st } = this.#d;
    const room = st.room;
    if (!room.link || room.connection === "ended") return;
    void copyText(shareableJoinLink(room.link, room.server, syncServiceUrl())).then((ok) => {
      if (!ok || !this.#d.alive()) return;
      st.linkCopied = true;
      this.#d.redraw();
      this.#d.later(2000, () => {
        st.linkCopied = false;
        if (this.#d.alive()) this.#d.redraw();
      });
    });
  }

  /** Acting for someone is the host's call, and a returning player may find their hero moved: confirm first. */
  #play(seat: string, kind: "takeOver" | "giveBack"): void {
    const { st, api } = this.#d;
    if (kind === "giveBack") return api.giveBackSeat(seat);
    const row = seatRows(st.room, { installed: installedPacks() }).find((r) => r.id === seat);
    if (!row) return;
    const hero = row.deck?.heroName ?? row.name;
    this.#d.nav.confirmTakeOver(hero, row.holderName ?? "", row.holderName === null, () => api.takeOverSeat(seat));
  }

  // ---- Chat --------------------------------------------------------------------------------------------------------

  #chat(what: "open" | "close" | "popout" | "bring-back"): void {
    if (what === "open") return this.setChatOpen(true);
    if (what === "close") return this.setChatOpen(false);
    if (what === "popout") return this.#popOut();
    this.#bringBack();
  }

  /** Opens or closes the floating chat. Opening shows the newest line; closing leaves the draft in the field. */
  setChatOpen(open: boolean): void {
    const { st } = this.#d;
    st.chatOpen = open;
    if (open) st.chatToEnd += 1;
    this.#d.redraw();
    if (open && !this.#d.touch) void Promise.resolve().then(() => this.#d.field()?.focusInput());
  }

  /**
   * Says what the compose row sent (it clears itself) and drops the copy kept to seed a remount. `refocus`: the player was
   * typing (Enter), so the field keeps focus for the next line.
   */
  send(sent: string, refocus: boolean): boolean {
    const { st, api } = this.#d;
    const text = sent.trim();
    if (text === "") return false;
    const blocked = chatSendBlock(st.room.connection);
    // A room that has ended hears nothing: Send is off and Enter does nothing. While the link is down (reconnecting) the
    // socket would drop the line: it is not sent, the draft stays for a retry, and the player is told. (false: the row keeps
    // its draft.)
    if (blocked === "ended") return false;
    if (blocked === "offline") {
      this.#d.say(t("room.chat.notSent"));
      this.#d.redraw();
      return false;
    }
    if (api.say(text) === false) return false;
    st.draft = "";
    keepChatDraft(st.room.roomId, "");
    this.#d.redraw();
    if (refocus) this.#d.later(0, () => this.#d.field()?.focusInput());
    return true;
  }

  /** The field's text changed: kept as the draft (`mc-chat-compose` has already refused one past the limit). */
  typed(value: string): void {
    this.#d.st.draft = value;
  }

  /** Opens the chat in its own window. The dev preview has no room worker, so it pretends. */
  #popOut(): void {
    const { st } = this.#d;
    if (st.preview) {
      st.popped = true;
      return this.#d.redraw();
    }
    const roomId = st.room.roomId;
    if (!roomId) return;
    st.popBlocked = false;
    keepChatDraft(roomId, st.draft);
    void popOutRoomChat(roomId, st.draft).then((opened) => {
      if (opened || !this.#d.alive()) return;
      // A blocked pop-up: say so in the chat header for a few seconds; the chat stays where it is.
      st.popBlocked = true;
      this.#d.redraw();
      this.#d.later(6000, () => {
        if (!this.#d.alive()) return;
        st.popBlocked = false;
        this.#d.redraw();
      });
    });
  }

  /** The window opened or went away. Coming back, it brings what is typed and not sent there. */
  popoutChanged(open: boolean): void {
    const { st } = this.#d;
    if (open === st.popped) return;
    st.popped = open;
    if (!open) st.draft = keptChatDraft(st.room.roomId);
    this.#d.redraw();
  }

  #bringBack(): void {
    const { st } = this.#d;
    if (st.preview) {
      st.popped = false;
      return this.#d.redraw();
    }
    recallChatPopout();
  }
}
