/**
 * Epic Multiplayer's sheet (issue #882, docs/live-game-rooms.md section 10): one overlay with the pickers the lobby and
 * the board need, over whichever screen opened it. Nothing is decided here: each press is a room call (`setEpic`,
 * `assignTableHost`, `watchTable`, `dropTable`) or an ordinary command (`remotePower`), and the room or engine refuses
 * what it will not allow.
 *
 * - `tables` (board): what my table may attack or thwart in other tables of its pod (card art, hover, one button per
 *   character the engine lists the power for), then every table with its status in words, a Watch button for a watcher,
 *   and the organizer's "Drop table" for a table whose host is away.
 * - `rename`: a table's name (the organizer). `host`: who hosts a table (the organizer).
 *
 * **The sheet is one custom element**, `mc-epic-sheet` (`views/epic`), an `mc-dialog` over the screen it opened over, which
 * stays shown under its scrim. This scene sets its model (`epic-sheet/epic-sheet-model.ts`), handles the typed `mc-epic`
 * event, keeps the rename field's accepted text, and owns the focus route and the card hover popover. The list scrolls
 * natively and every control is a tap (a swipe never presses one: the "no tap on finger lift" rule, issue #227); the
 * rename field is a real input in the sheet, so it moves with the sheet and needs no cut-out.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/epic/mc-epic-sheet/mc-epic-sheet.js";
import { CardEvents } from "../dom/card-events.js";
import { settleElements } from "../dom/element-settle.js";
import { collectStops } from "../dom/element-stops.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { EPIC_EVENT, type EpicEvent } from "../components/epic/epic.types.js";
import { t } from "../i18n/translate.js";
import { onArtChange } from "../language-change.js";
import {
  assignTableHost,
  dropTable,
  onRoomState,
  roomState,
  setEpic,
  watchTable,
  type RoomState,
} from "../platform/room.js";
import { appSession } from "../session.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { planOf, withTableName, type EpicPlan } from "../view/epic-lobby-model.js";
import { remotePowerCommand } from "../view/epic-reach.js";
import type { BoardScene } from "./board.js";
import { askToConfirm } from "./end-turn-confirm.js";
import { epicSheetModelOf, type EpicSheetBuild, type EpicSheetData } from "./epic-sheet/epic-sheet-model.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export type { EpicSheetData } from "./epic-sheet/epic-sheet-model.js";

const FIELD = "rename-field";

/** The dev preview records calls instead of sending them (the e2e specs read `__mcRoomCalls`). */
const record = (call: string): void => {
  ((globalThis as { __mcRoomCalls?: string[] }).__mcRoomCalls ??= []).push(call);
};

type CaretField = HTMLElement & { readonly focused?: boolean; blurInput?: () => void; focusInput?: () => void };

export class EpicSheetOverlay extends OverlayScene<"mc-epic-sheet"> {
  #data: EpicSheetData = { kind: "tables" };
  #state: RoomState = roomState();
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  /** The pack pictures' blob URLs the list shows, held while their lazy images may still load them. */
  readonly #leases = new PictureLeases();
  #build: EpicSheetBuild | null = null;
  #value = "";
  #note: string | null = null;
  #typing = false;
  #off: (() => void) | null = null;

  constructor() {
    super(SCENES.epicSheet);
  }

  init(data: EpicSheetData): void {
    this.#data = data;
    this.#state = data.preview ?? roomState();
    this.#note = null;
    this.#typing = false;
    this.#build = null;
    if (data.kind === "rename") {
      this.#value = this.#state.epic?.tables.find((x) => x.id === data.table)?.name ?? "";
    }
  }

  get #preview(): boolean {
    return this.#data.preview !== undefined;
  }

  create(): void {
    // The sheet sits over the screen it opened over with its own scrim: no press shield and no input switch-off.
    const { region, element } = this.openOverlay({
      tag: "mc-epic-sheet",
      shield: false,
      redraw: () => this.#draw(),
      field: () => {
        const field = this.#field();
        return field ? { focused: field.focused ?? false, blurInput: () => field.blurInput?.() } : null;
      },
      route: {
        blocked: () => this.#typing,
        onCancel: () => this.#close(),
        primary: () => (this.#build ? "done" : null),
      },
    })!;
    this.#leases.watch(element);
    element.addEventListener(EPIC_EVENT, (event) => this.#handle((event as CustomEvent<EpicEvent>).detail));
    // The rename field hands over the accepted text (the region puts a covered field back to it).
    element.addEventListener("mc-search", (event) => {
      this.#value = (event as CustomEvent<{ value: string }>).detail.value;
    });
    element.addEventListener("mc-search-focus", (event) => {
      this.#typing = (event as CustomEvent<{ focused: boolean }>).detail.focused;
    });
    resetHoverCards(this);
    this.#cards = new CardEvents(region);
    this.#cards.onInspect = (cardId, face) =>
      this.scene.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "front" } } });
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.#typing }),
    });
    region.forwardMouseMoves(() => this.#hover?.suppress());
    region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
    if (!this.#preview) {
      this.#off = onRoomState((state) => {
        this.#state = state;
        if (this.sys.isActive()) this.#draw();
      });
    }
    // A pack picture that resolves later (its pack has loaded) fills in place of the missing word.
    const offArt = onArtChange(() => this.sys.isActive() && this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offArt();
      this.#leases.dispose();
      this.#off?.();
      this.#cards?.destroy();
      this.#hover?.destroy();
      this.#hover = null;
    });
    this.#draw();
    if (this.#data.kind === "rename") void this.#focusField();
  }

  /** The rename field, found through the collected stops (never by a selector). */
  #field(): CaretField | null {
    const page = this.overlay?.element;
    return page
      ? ((collectStops(page).find((stop) => stop.key === FIELD)?.element as CaretField | undefined) ?? null)
      : null;
  }

  async #focusField(): Promise<void> {
    const page = this.overlay?.element;
    if (page) await settleElements(page);
    this.#field()?.focusInput?.();
  }

  #close(): void {
    this.scene.stop();
  }

  #done(): void {
    if (this.#data.kind === "rename") this.#applyRename();
    this.#close();
  }

  #handle(event: EpicEvent): void {
    switch (event.type) {
      case "done":
        return this.#done();
      case "close":
        return this.#close();
      case "remote":
        return void this.#remote(event.rowKey, event.characterId);
      case "watch":
        return void this.#watch(event.table);
      case "drop": {
        const table = this.#state.epic?.tables.find((x) => x.id === event.table);
        return this.#askDrop(event.table, table?.name ?? event.table, table?.hostName ?? "");
      }
      case "host":
        return this.#hostIs(event.table, event.participant);
    }
  }

  /** The organizer's plan changes: the whole new plan goes to the room (or is recorded in a preview). */
  #send(plan: EpicPlan): void {
    if (this.#preview) record(`setEpic(${plan.tables.length}t,${plan.seats.length}s)`);
    else setEpic(plan.tables, plan.pods, plan.seats);
  }

  #applyRename(): void {
    const data = this.#data;
    if (data.kind !== "rename") return;
    const plan = planOf(this.#state);
    if (plan) this.#send(withTableName(plan, data.table, this.#value));
  }

  async #remote(rowKey: string, characterId: string): Promise<void> {
    const found = this.#build?.reach.get(rowKey);
    if (!found || !found.target || this.#preview) return record(`remotePower(${rowKey})`);
    const { store } = appSession();
    const playerId = store.state.legal?.playerId;
    const character = found.row.characters.find((c) => c.instanceId === characterId);
    if (!playerId || !character) return;
    const ok = await store.dispatch(remotePowerCommand(playerId, found.row, found.target, character));
    if (ok) this.#close();
    else {
      this.#note = store.state.error ?? t("room.refusal.generic");
      this.#draw();
    }
  }

  #hostIs(table: string, participant: string | null): void {
    if (this.#preview) record(`assignTableHost(${table},${participant})`);
    else assignTableHost(table, participant);
    this.#close();
  }

  /** Moves the watch to `table`: its game opens as a live watch and replaces the one under the board (no lobby trip). */
  async #watch(table: string): Promise<void> {
    if (this.#preview) return record(`watchTable(${table})`);
    const result = await watchTable(table);
    if (!result.ok) {
      this.#note = t(result.message);
      if (this.sys.isActive()) this.#draw();
      return;
    }
    const board = this.scene.get(SCENES.board) as BoardScene;
    this.scene.stop();
    await board.swapReplay(result.host);
  }

  #askDrop(table: string, name: string, host: string): void {
    askToConfirm(
      this,
      t("epic.sheet.dropTitle", { table: name }),
      t("epic.sheet.dropBody", { table: name, name: host }),
      t("epic.sheet.dropConfirm"),
      () => {
        if (this.#preview) record(`dropTable(${table})`);
        else dropTable(table);
      },
    );
  }

  /** The model from the room and the game, set on the sheet; the route's stops are read once it has drawn. */
  #draw(): void {
    this.#leases.begin();
    resetHoverCards(this);
    const build = epicSheetModelOf({
      data: this.#data,
      state: this.#state,
      leases: this.#leases,
      note: this.#note,
      value: this.#value,
    });
    this.#build = build;
    this.present(
      (element) => {
        element.model = build.model;
      },
      { before: () => this.#leases.end(), then: () => this.#hover?.onDraw() },
    );
  }
}
