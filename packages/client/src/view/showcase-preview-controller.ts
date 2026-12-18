/**
 * The Showcase preview's run (#1443, #1556), kept apart from Deck check's scene so its async steps are tested: opening
 * it makes the picture, Show usage makes it again, Save / Copy / Share hand out the one on show, and Close or the
 * scene's end lets go of everything. Every side effect (making the picture, the deck's games, object URLs, the save
 * dialog, the clipboard, the share sheet) comes in through `ShowcaseControllerDeps`; the scene only draws `state`.
 *
 * - A picture asked for while another is still being made cancels the earlier one (its worker ends).
 * - A picture that can't be made keeps the one on show and the switch as they were, and says it failed; with none on
 *   show, Try again makes it again.
 * - While a Copy makes its PNG, Show usage and Try again wait, so the job it copies from is never cancelled under it.
 * - Anything that finishes after Close, a later request or the end is dropped, and cancelled if it was a picture.
 * - The picture's object URL is revoked when another replaces it, on Close and at the end.
 */
import { t, type MessageKey } from "../i18n/translate.js";
import type { ShowcasePreviewAction } from "../components/deck-check/shared/deck-check-events.types.js";
import type { ShowcaseState } from "./showcase-preview-model.js";
import type { ShowcaseUsage } from "./deck-showcase-model.js";

/** A made picture: the JPEG on show and saved, and the clipboard's PNG made on the first ask. */
export interface PreviewPicture {
  readonly jpeg: Blob;
  png(): Promise<Blob | null>;
}

/** A picture being made, with how many cards it marks as most used; null when it couldn't be. */
export interface PreviewJob {
  readonly picture: Promise<{ readonly picture: PreviewPicture; readonly marks: number } | null>;
  cancel(): void;
}

export type ShowcaseMessage = "saved" | "saveFailed" | "copied" | "copyFailed" | "shared" | "failed" | "usageNone";
type Tone = "success" | "error";

/** The preview: open or shut, the picture it shows, and what came of the last press. */
export interface ShowcaseProgress {
  readonly open: boolean;
  /** A picture is being made: the last one stays on show, dimmed. */
  readonly busy: boolean;
  /** Show usage, as the picture on show was made. */
  readonly usage: boolean;
  /** A phone shares the picture (or saves it, with no share sheet for files); a computer saves and copies it. */
  readonly phone: boolean;
  /** This device's share sheet takes the picture: a phone offers Share, else Save. */
  readonly share: boolean;
  readonly picture: PreviewPicture | null;
  /** The JPEG's object URL, revoked when it is replaced or the preview shuts. */
  readonly src: string;
  /** How many cards the picture on show marks as most used. */
  readonly marks: number;
  /**
   * A Copy is still making its PNG from the picture on show: Show usage and Try again wait, so the job it copies from is
   * not cancelled under it.
   */
  readonly copying: boolean;
  readonly message?: ShowcaseMessage | undefined;
  readonly tone?: Tone | undefined;
}

export const CLOSED_SHOWCASE: ShowcaseProgress = {
  open: false,
  busy: false,
  usage: false,
  phone: false,
  share: false,
  picture: null,
  src: "",
  marks: 0,
  copying: false,
};

export type PreviewSaveResult = "saved" | "closed" | "failed";
export type PreviewShareResult = "shared" | "closed" | "refused";

export interface ShowcaseControllerDeps {
  /** Whether this device hands pictures out through its share sheet. */
  readonly phone: () => boolean;
  /** Whether this device's share sheet takes a picture file. */
  readonly canShare: () => boolean;
  /** The deck's finished games, or null with none. */
  readonly usage: () => Promise<ShowcaseUsage | null>;
  /** Starts making the picture; `keepForPng` keeps it for Copy. */
  readonly start: (usage: ShowcaseUsage | null, keepForPng: boolean) => PreviewJob;
  readonly objectUrl: (blob: Blob) => string;
  readonly revokeUrl: (url: string) => void;
  /** Puts the PNG on the clipboard; called in the press, with the PNG still to come. */
  readonly copy: (png: Promise<Blob | null>) => Promise<boolean>;
  /** Saves the JPEG; `share` false never offers the share sheet (it was just refused). */
  readonly save: (jpeg: Blob, share: boolean) => Promise<PreviewSaveResult>;
  readonly share: (jpeg: Blob) => Promise<PreviewShareResult>;
  /** The state changed: the scene draws it again. */
  readonly changed: (state: ShowcaseProgress) => void;
}

export class ShowcasePreviewController {
  readonly #deps: ShowcaseControllerDeps;
  #state: ShowcaseProgress = CLOSED_SHOWCASE;
  /** Bumped by every request, Close and the end, so whatever finishes after them is dropped. */
  #generation = 0;
  #disposed = false;
  /** The picture being made. */
  #making: PreviewJob | null = null;
  /** The picture on show, kept for Copy until it is replaced or the preview shuts. */
  #shown: PreviewJob | null = null;

  constructor(deps: ShowcaseControllerDeps) {
    this.#deps = deps;
  }

  get state(): ShowcaseProgress {
    return this.#state;
  }

  get isOpen(): boolean {
    return this.#state.open;
  }

  /** The Showcase press: the preview opens and its picture is made, without usage at first. */
  open(): void {
    if (this.#disposed || this.#state.open) return;
    this.#state = { ...CLOSED_SHOWCASE, open: true, phone: this.#deps.phone(), share: this.#deps.canShare() };
    this.#make(false);
  }

  /** A press in the preview. Save, Copy and Share hand out the picture on show, in the press that asks. */
  press(action: ShowcasePreviewAction): void {
    const state = this.#state;
    if (this.#disposed || !state.open) return;
    if (action === "close") return this.close();
    if (state.busy) return;
    if (action === "usage" || action === "retry") {
      // Held while a Copy makes its PNG: a new picture would cancel the job it copies from.
      if (state.copying) return;
      if (action === "usage") return this.#make(!state.usage);
      // Try again: only when there is no picture to show, with the switch as it is.
      if (!state.picture) this.#make(state.usage);
      return;
    }
    const picture = state.picture;
    if (!picture) return;
    const said = this.#sayer();
    if (action === "copy") {
      if (state.copying) return;
      this.#set({ ...state, copying: true, message: undefined, tone: undefined });
      const copied = this.#sayer({ copying: false });
      void this.#deps.copy(picture.png()).then(
        (done) => (done ? copied("copied", "success") : copied("copyFailed", "error")),
        () => copied("copyFailed", "error"),
      );
      return;
    }
    if (action === "save") {
      void this.#deps.save(picture.jpeg, true).then(
        (saved) => said(...savedMessage(saved)),
        () => said("saveFailed", "error"),
      );
      return;
    }
    void this.#deps.share(picture.jpeg).then(
      async (result) => {
        if (result === "shared") return said("shared", "success");
        // Closing the sheet keeps the picture for another try.
        if (result === "closed") return;
        // No sheet, or it refused (no user activation left): save by any other route, never the sheet again.
        said(...savedMessage(await this.#deps.save(picture.jpeg, false).catch(() => "failed" as const)));
      },
      () => said("failed", "error"),
    );
  }

  /** Shuts the preview: every picture job ends and the picture's URL is let go. */
  close(): void {
    if (this.#disposed) return;
    this.#letGo();
    this.#set(CLOSED_SHOWCASE);
  }

  /** The scene's end: as Close, and nothing is said afterwards. */
  dispose(): void {
    if (this.#disposed) return;
    this.#letGo();
    this.#state = CLOSED_SHOWCASE;
    this.#disposed = true;
  }

  #letGo(): void {
    this.#generation++;
    this.#making?.cancel();
    this.#shown?.cancel();
    this.#making = null;
    this.#shown = null;
    if (this.#state.src) this.#deps.revokeUrl(this.#state.src);
  }

  /** Whether a step begun at `generation` may still change the preview. */
  #current(generation: number): boolean {
    return !this.#disposed && generation === this.#generation && this.#state.open;
  }

  /** Says a press's result (with lso), unless the preview has moved on since. */
  #sayer(also: Partial<ShowcaseProgress> = {}): (message: ShowcaseMessage | undefined, tone?: Tone) => void {
    const generation = this.#generation;
    return (message, tone) => {
      if (this.#current(generation)) this.#set({ ...this.#state, ...also, message, tone });
    };
  }

  /**
   * Makes the picture with Show usage `usageOn`. The switch says its new state only once that picture is on show; a
   * picture that fails leaves the switch, the picture and its marks as they were.
   */
  #make(usageOn: boolean): void {
    this.#making?.cancel();
    this.#making = null;
    const generation = ++this.#generation;
    this.#set({ ...this.#state, busy: true, message: undefined, tone: undefined });
    void (async () => {
      const usage = usageOn ? await this.#deps.usage().catch(() => null) : null;
      if (!this.#current(generation)) return;
      const job = this.#deps.start(usage, !this.#state.phone);
      this.#making = job;
      const made = await job.picture.catch(() => null);
      if (this.#making === job) this.#making = null;
      if (!this.#current(generation) || !made) {
        job.cancel();
        if (this.#current(generation)) this.#set({ ...this.#state, busy: false, message: "failed", tone: "error" });
        return;
      }
      // The picture on show until now is let go: its job (kept for Copy) ends and its URL is revoked.
      this.#shown?.cancel();
      this.#shown = job;
      if (this.#state.src) this.#deps.revokeUrl(this.#state.src);
      this.#set({
        ...this.#state,
        busy: false,
        usage: usageOn,
        marks: made.marks,
        picture: made.picture,
        src: this.#deps.objectUrl(made.picture.jpeg),
        // The switch is on, but the deck has no finished games to show.
        ...(usageOn && !usage ? { message: "usageNone" as const, tone: "error" as const } : {}),
      });
    })();
  }

  #set(state: ShowcaseProgress): void {
    this.#state = state;
    if (!this.#disposed) this.#deps.changed(state);
  }
}

const SHOWCASE_MESSAGES: Readonly<Record<ShowcaseMessage, MessageKey>> = {
  saved: "deckCheck.showcaseSaved",
  saveFailed: "deckCheck.showcaseSaveFailed",
  copied: "deckCheck.showcaseCopied",
  copyFailed: "showcase.copyFailed",
  shared: "deckCheck.showcaseShared",
  failed: "deckCheck.showcaseFailed",
  usageNone: "showcase.usageNone",
};

/** What the page shows for the Showcase: worded now, so a language switch rewords it. */
export function showcaseStateOf(progress: ShowcaseProgress): ShowcaseState {
  return {
    open: progress.open,
    busy: progress.busy,
    src: progress.src,
    usage: progress.usage,
    phone: progress.phone,
    share: progress.share,
    marks: progress.marks,
    failed: progress.open && !progress.busy && progress.src === "",
    holding: progress.copying,
    status: progress.message ? t(SHOWCASE_MESSAGES[progress.message]) : "",
    tone: progress.tone ?? "",
  };
}

function savedMessage(saved: PreviewSaveResult): [ShowcaseMessage | undefined, Tone?] {
  if (saved === "saved") return ["saved", "success"];
  return saved === "closed" ? [undefined] : ["saveFailed", "error"];
}
