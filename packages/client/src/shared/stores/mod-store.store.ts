/**
 * The Mod Store's screen state as a store: the heads-up about mods that is open (and what carries on when it closes), the
 * pack page last drawn (what the card hover and Inspect read), and the store's own controller (`ModStoreController`: the
 * tab, filter and pack showing, the catalog, the installed packs and the installs in flight), with one revision signal so
 * the routed page draws again when any of it changed (`RevisionStore`).
 *
 * The controller outlives a visit: an install or an Update all that is running when the player leaves carries on and is
 * still there when they come back, so one controller serves every visit (`modStoreController`) and each visit attaches its
 * own hooks to it for as long as it lasts.
 */
import { ModStoreController } from "../../scenes/mod-store/store-controller.js";
import type { DetailBuild } from "../../scenes/mod-store/detail.js";
import { RevisionStore } from "./revision-store.js";

let shared: ModStoreController | null = null;

/** The app's one Mod Store controller, made the first time the store opens. */
export function modStoreController(): ModStoreController {
  return (shared ??= new ModStoreController());
}

/** Tests only: forgets the shared controller. */
export function resetModStoreControllerForTests(): void {
  shared = null;
}

export class ModStoreState {
  /** The heads-up about mods is open, and what carries on when it closes. */
  notice: { readonly onClose?: (() => void) | undefined } | null = null;
  /** The pack whose settings sheet is open over its page (the gear), or null. */
  settings: string | null = null;
  /** The pack page last drawn: its card records and pictures, for the hover and Inspect. */
  detail: DetailBuild | null = null;
  /** The player has left (Back was pressed): nothing the page says counts any more. */
  leaving = false;

  constructor(readonly ctl: ModStoreController) {}
}

export class ModStoreStore extends RevisionStore<ModStoreState> {
  constructor(st: ModStoreState = new ModStoreState(modStoreController())) {
    super(st);
  }
}
