/**
 * "End your turn? You can still: …" — launched over the Board whenever `BoardController.dispatchExample("endTurn")`
 * finds something meaningful still open and Settings ▸ "Confirm before ending turn" is on
 * (`view/end-turn-confirm.ts`'s own doc comment covers what counts). The box is `mc-confirm-prompt` (`@mc/ui`) mounted by
 * `ConfirmScene` (`scenes/overlay/confirm-scene.ts`), which also keeps the input-blocking of the scene underneath.
 */
import Phaser from "phaser";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { t } from "../i18n/translate.js";
import { ConfirmScene, type ConfirmContent } from "./overlay/confirm-scene.js";
import { asHost, type ScreenHost } from "../services/screen-host.js";
import { SCENES } from "./keys.js";

/**
 * True when the confirm is playing its exit: the ask is run again once it has stopped, instead of being refused as
 * "already up" (a second ask in the 120 ms of an answer).
 */
function afterExit(scene: Phaser.Scene, ask: () => void): boolean {
  if (!scene.scene.isActive(SCENES.endTurnConfirm) || !OverlayScene.isLeaving(SCENES.endTurnConfirm)) return false;
  scene.scene
    .get(SCENES.endTurnConfirm)
    .events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.time.delayedCall(0, ask));
  return true;
}

export interface EndTurnConfirmData {
  readonly sentence: string;
  /** "End your turn?" unless given ("Are you sure?" over a small hand size, `view/hand-size-note.ts`). */
  readonly title?: string;
  /** The buttons' labels, "Keep playing" and "End turn" unless given (the adjusted-game warning, issue #791). */
  readonly cancelLabel?: string;
  readonly confirmLabel?: string;
  /** A second way to say yes, between Cancel and the confirm (Remove and keep out): its words and what it does. */
  readonly altLabel?: string;
  /** Only the two buttons answer, not Start, B or a press beside the box (`ConfirmScene.buttonsOnly`). */
  readonly buttonsOnly?: boolean;
  readonly onAlt?: () => void;
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  readonly onConfirm: () => void;
  /** Called when the player backs out instead (Cancel, Escape). */
  readonly onCancel?: () => void;
}

export class EndTurnConfirmOverlay extends ConfirmScene {
  #data!: EndTurnConfirmData;
  protected override startConfirms = true;
  protected override confirmGlyph = true;

  constructor() {
    super(SCENES.endTurnConfirm);
  }

  create(data: EndTurnConfirmData): void {
    this.#data = data;
    // Phaser keeps the scene between two questions.
    this.buttonsOnly = data.buttonsOnly ?? false;
    this.startConfirms = !this.buttonsOnly;
    this.begin(data.from);
  }

  protected content(): ConfirmContent {
    const data = this.#data;
    return {
      heading: data.title ?? t("confirm.title"),
      body: data.sentence,
      cancelLabel: data.cancelLabel ?? t("confirm.keepPlaying"),
      confirmLabel: data.confirmLabel ?? t("confirm.endTurn"),
      ...(data.altLabel ? { altLabel: data.altLabel } : {}),
    };
  }

  protected override answerAlt(): void {
    const { onAlt } = this.#data;
    this.close(() => onAlt?.());
  }

  protected answer(confirmed: boolean): void {
    const { onConfirm, onCancel } = this.#data;
    this.close(() => {
      if (confirmed) onConfirm();
      else onCancel?.();
    });
  }

  // Headless click-through hook only (never referenced by product code): where "End turn" and "Keep playing" are.
  protected override afterDraw(): void {
    if (!__MC_TEST_HOOKS__) return;
    (window as unknown as { __mcEndTurnConfirmDebug?: unknown }).__mcEndTurnConfirmDebug = {
      endRect: () => this.rectOfStop("ok"),
      keepRect: () => this.rectOfStop("cancel"),
    };
  }
}

/**
 * Warns that stepping outside the rules (an Undo past a reveal, a Manual adjust; issue #791) means this game will no
 * longer count toward stats or achievements, and calls `onConfirm` only if the player acknowledges it. The same box as
 * the End turn confirm, with its own words.
 */
export function askToAdjustGame(
  scene: Phaser.Scene,
  sentence: string,
  confirmLabel: string,
  onConfirm: () => void,
  onCancel: () => void,
): void {
  if (afterExit(scene, () => askToAdjustGame(scene, sentence, confirmLabel, onConfirm, onCancel))) return;
  if (scene.scene.isActive(SCENES.endTurnConfirm)) {
    onCancel();
    return;
  }
  scene.scene.launch(SCENES.endTurnConfirm, {
    sentence: `${sentence}

${t("confirm.wontCountWarning")}`,
    title: t("confirm.wontCountTitle"),
    cancelLabel: t("confirm.cancel"),
    confirmLabel,
    from: scene.scene.key,
    onConfirm,
    onCancel,
  } satisfies EndTurnConfirmData);
}

/**
 * A yes/no box with its own title and words over `scene` (a settings change that turns on a way out of the rules,
 * `cheatUnlockWarningOf`), calling `onConfirm` only if the player says yes. Cancel and Escape change nothing.
 */
export function askToConfirm(
  screen: Phaser.Scene | ScreenHost,
  title: string,
  sentence: string,
  confirmLabel: string,
  onConfirm: () => void,
  onCancel?: () => void,
  alt?: { readonly label: string; readonly run: () => void },
): void {
  // A routed page has no scene of its own: its host launches the box and names itself as the one that asked.
  const host = asHost(screen);
  if (host.isActive(SCENES.endTurnConfirm) && OverlayScene.isLeaving(SCENES.endTurnConfirm)) {
    host.getScene(SCENES.endTurnConfirm)?.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      // The screen that asked may be gone by then: no box is raised over a screen that left.
      setTimeout(() => host.alive() && askToConfirm(host, title, sentence, confirmLabel, onConfirm, onCancel, alt), 0),
    );
    return;
  }
  if (host.isActive(SCENES.endTurnConfirm)) {
    onCancel?.();
    return;
  }
  host.launch(SCENES.endTurnConfirm, {
    sentence,
    title,
    cancelLabel: t("confirm.cancel"),
    confirmLabel,
    from: host.key,
    onConfirm,
    ...(onCancel ? { onCancel } : {}),
    ...(alt ? { altLabel: alt.label, onAlt: alt.run } : {}),
  } satisfies EndTurnConfirmData);
}

/** Asks "End your turn?" over `scene`, and calls `onConfirm` only if the player says End turn. */
export function askToEndTurn(scene: Phaser.Scene, sentence: string, onConfirm: () => void, title?: string): void {
  if (afterExit(scene, () => askToEndTurn(scene, sentence, onConfirm, title))) return;
  if (scene.scene.isActive(SCENES.endTurnConfirm)) return;
  scene.scene.launch(SCENES.endTurnConfirm, {
    sentence,
    ...(title ? { title } : {}),
    from: scene.scene.key,
    onConfirm,
  } satisfies EndTurnConfirmData);
}
