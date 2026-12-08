/**
 * "Unlock this by hand?": the one confirm every screen asks before spending champion points
 * (`progression/unlocks.ts`). Settings ▸ Unlocks, Scenario select, Seats and the Saga shelf all launch it over
 * themselves, so the wording (cost, no refunds, how to earn it free, from `view/unlocks-model.ts`'s `confirmOf`)
 * and the charge itself are the same wherever a player unlocks something.
 *
 * The box is `mc-confirm-prompt` (`@mc/ui`) mounted by `ConfirmScene`, which switches off pointer input on the
 * screen that launched it while it's up: those screens' shelves and lists take taps through scene-level pointer events,
 * which a blocker zone here can't stop. Confirming saves the new preferences, then calls `onUnlocked` so the caller can
 * redraw (and, in Seats, seat the hero just unlocked).
 */
import { t } from "../i18n/translate.js";
import { confirmOf } from "../view/unlocks-model.js";
import { unlockBoxByHand, unlockByHand, type UnlockTarget } from "../progression/unlocks.js";
import { setUnlockPrefs, unlocks } from "../progression/progression.js";
import { ConfirmScene, type ConfirmContent } from "./overlay/confirm-scene.js";
import { SCENES } from "./keys.js";
import type Phaser from "phaser";
import { asHost, type ScreenHost } from "../services/screen-host.js";

export interface UnlockConfirmData {
  readonly target: UnlockTarget;
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  readonly onUnlocked?: () => void;
}

export class UnlockConfirmOverlay extends ConfirmScene {
  #data!: UnlockConfirmData;

  constructor() {
    super(SCENES.unlockConfirm);
  }

  create(data: UnlockConfirmData): void {
    this.#data = data;
    this.begin(data.from);
  }

  protected content(): ConfirmContent {
    const confirm = confirmOf(unlocks(), this.#data.target);
    // Not enough points: nothing to confirm, only the way back.
    return {
      heading: confirm.title,
      body: confirm.body,
      cancelLabel: t("unlock.keepPlaying"),
      confirmLabel: confirm.affordable ? confirm.confirmLabel : null,
      ...(confirm.affordable && confirm.box ? { altLabel: confirm.box.label } : {}),
    };
  }

  /** "Whole campaign" (issue #1336): the scenario's campaign box, its cast and every scenario in it. */
  protected override answerAlt(): void {
    const { target, onUnlocked } = this.#data;
    const box = confirmOf(unlocks(), target).box;
    const before = unlocks().prefs;
    // Re-checked at the moment of paying, as `answer` does: an unaffordable box leaves the prefs as they were.
    const after = box ? unlockBoxByHand(unlocks(), box.campaignId) : before;
    const paid = after !== before;
    if (paid) setUnlockPrefs(after);
    this.close(() => {
      if (paid) onUnlocked?.();
    });
  }

  protected answer(confirmed: boolean): void {
    const { target, onUnlocked } = this.#data;
    // Re-checked at the moment of paying: never spend points the player doesn't have.
    const paid = confirmed && unlocks().canAfford(target);
    if (paid) setUnlockPrefs(unlockByHand(unlocks(), target));
    this.close(() => {
      if (paid) onUnlocked?.();
    });
  }
}

/** Asks before spending points on `target`, over `scene`, and calls `onUnlocked` once it's been paid for. */
export function askToUnlock(screen: Phaser.Scene | ScreenHost, target: UnlockTarget, onUnlocked?: () => void): void {
  const host = asHost(screen);
  if (host.isActive(SCENES.unlockConfirm)) return;
  host.launch(SCENES.unlockConfirm, {
    target,
    from: host.key,
    ...(onUnlocked ? { onUnlocked } : {}),
  } satisfies UnlockConfirmData);
}

/**
 * Unlocks `target` from wherever the player found it locked: straight away when it costs nothing (already paid
 * for once), otherwise through the confirm.
 */
export function unlockOrAsk(screen: Phaser.Scene | ScreenHost, target: UnlockTarget, onUnlocked: () => void): void {
  const current = unlocks();
  if (current.chargesFor(target).length === 0) {
    setUnlockPrefs(unlockByHand(current, target));
    onUnlocked();
    return;
  }
  askToUnlock(screen, target, onUnlocked);
}

/** The points `target` would cost right now, for a button's label. */
export const unlockCostOf = (target: UnlockTarget): number =>
  unlocks()
    .chargesFor(target)
    .reduce((sum, charge) => sum + charge.points, 0);
