/**
 * "Choose a campaign run" (the room host's run picker, over the lobby): after the game mode picker's Campaign box, the host
 * picks one of the campaign runs in progress on this device and the room plays it (`platform/campaign-room.ts`'s
 * `hostCampaignRun` binds it: the seats become the run's heroes, the run's mods are allowed). A refusal is said in words under
 * the list and the picker stays up.
 *
 * The whole dialog is one element, `mc-room-run-picker` (`views/room-mode/`). This scene mounts it as an overlay, reads the
 * shelf (a plain read of the stored summaries), sets its model and answers its `mc-room-mode` events. The campaign room
 * module loads only when a run is chosen, so single player never loads room code for it.
 */
import "@mc/ui";
import "../views/room-mode/mc-room-run-picker/mc-room-run-picker.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import { onRoomState, roomState } from "../platform/room.js";
import { unfoldedResultOf, type UnfoldedResult } from "../campaign/unfolded-game.js";
import type { CampaignSummary } from "../engine/campaign-storage.js";
import { appSession, campaignService } from "../session.js";
import { cardDisplayName } from "../view/hero-names.js";
import type { CampaignBindFailure } from "../view/room-campaign-model.js";
import { runPickRows } from "../view/room-campaign-model.js";
import { runStop } from "../views/room-mode/mc-room-run-picker/McRoomRunPicker.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { runPickerModelOf, type RunPickerState } from "./room-run-picker-model.js";

export interface RoomRunPickerData {
  /** Watch the live room and close when the host loses it (off for the dev preview, which has no room). */
  readonly watch?: boolean;
}

const heroName = (identityCardId: string): string => {
  const card = campaignCardsById().get(identityCardId);
  return card ? cardDisplayName(card) : identityCardId;
};

/**
 * Each run's issue already played to the end whose result waits to be folded (issue #1568), so its row does not read as if that
 * issue were still to play. A run that cannot be read is left out: the row then shows its position as before.
 */
async function resultsToRecord(summaries: readonly CampaignSummary[]): Promise<Map<string, UnfoldedResult>> {
  const found = new Map<string, UnfoldedResult>();
  const withAttempt = summaries.filter((summary) => summary.status === "active");
  if (withAttempt.length === 0) return found;
  // Saves that cannot be read only lose the note: the runs are still listed and can be chosen.
  const saves = await appSession()
    .store.listSaves()
    .catch(() => null);
  if (!saves) return found;
  for (const summary of withAttempt) {
    // The store's own read: the service's \`load\` also makes the run the open one (its packs), which a list must never do.
    const record = await campaignService()
      .storage.load(summary.id)
      .catch(() => null);
    const result = record ? unfoldedResultOf(record, saves) : null;
    if (result) found.set(summary.id, result);
  }
  return found;
}

export class RoomRunPickerOverlay extends OverlayScene<"mc-room-run-picker"> {
  #data: RoomRunPickerData = {};
  #runs: RunPickerState["runs"] = null;
  #busy = false;
  #failure: CampaignBindFailure | null = null;

  constructor() {
    super(SCENES.roomRunPicker);
  }

  init(data: RoomRunPickerData): void {
    this.#data = data ?? {};
    this.#runs = null;
    this.#busy = false;
    this.#failure = null;
  }

  create(): void {
    const mounted = this.openOverlay({
      tag: "mc-room-run-picker",
      redraw: () => this.#draw(),
      route: { onCancel: () => this.#stop(), primary: () => null },
    })!;
    mounted.element.addEventListener("mc-room-mode", (event) => {
      if (!this.takePress()) return;
      const detail = event.detail;
      if (detail.type === "cancel") this.#stop();
      else if (detail.type === "run") void this.#choose(detail.runId);
    });
    const off = this.#data.watch
      ? onRoomState((state) => {
          if (state.role !== "host" || state.connection === "ended" || state.started) this.#stop();
        })
      : null;
    this.events.once("shutdown", () => off?.());
    this.#draw();
    void this.#read();
  }

  async #read(): Promise<void> {
    try {
      const summaries = await campaignService().storage.list();
      this.#runs = runPickRows(summaries, heroName);
      if (this.sys.isActive()) this.#draw();
      // The rows are up; a run whose result waits to be recorded says so once its record is read.
      const toRecord = await resultsToRecord(summaries);
      if (toRecord.size === 0) return;
      this.#runs = runPickRows(summaries, heroName, undefined, toRecord);
    } catch {
      this.#runs = "error";
    }
    if (this.sys.isActive()) this.#draw();
  }

  async #choose(runId: string): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    this.#failure = null;
    this.#draw();
    // Loaded here, not at the top: a game that never opens a room never loads the campaign room's code.
    let result: Awaited<ReturnType<typeof import("../platform/campaign-room.js").hostCampaignRun>>;
    try {
      const { hostCampaignRun } = await import("../platform/campaign-room.js");
      result = await hostCampaignRun(runId);
    } catch {
      result = { ok: false, reason: "lobby" };
    }
    if (!this.sys.isActive()) return;
    this.#busy = false;
    if (result.ok) return this.#stop();
    // A newer pick took over: it owns the picker now, so this one says nothing.
    if (result.reason === "superseded") return;
    this.#failure = result.reason;
    this.#draw();
  }

  #stop(): void {
    if (this.sys.isActive()) this.scene.stop();
  }

  #draw(): void {
    this.present(
      (element) => {
        element.model = runPickerModelOf({
          runs: this.#runs,
          current: roomState().settings?.campaign?.runId ?? null,
          busy: this.#busy,
          failure: this.#failure,
        });
      },
      { order: [...(Array.isArray(this.#runs) ? this.#runs.map((run) => runStop(run.id)) : []), "cancel"] },
    );
  }
}
