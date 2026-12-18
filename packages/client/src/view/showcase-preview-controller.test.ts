import { describe, expect, test, vi } from "vitest";
import type { ShowcaseUsage } from "./deck-showcase-model.js";
import {
  ShowcasePreviewController,
  showcaseStateOf,
  type PreviewJob,
  type PreviewPicture,
  type ShowcaseControllerDeps,
} from "./showcase-preview-controller.js";

/** A picture job the test settles by hand, and whether it was cancelled. */
interface FakeJob extends PreviewJob {
  readonly usage: ShowcaseUsage | null;
  readonly keepForPng: boolean;
  cancelled: boolean;
  finish(marks?: number): PreviewPicture;
  fail(): void;
}

let pictures = 0;

function fakeJob(usage: ShowcaseUsage | null, keepForPng: boolean): FakeJob {
  let settle!: (made: { picture: PreviewPicture; marks: number } | null) => void;
  const picture = new Promise<{ picture: PreviewPicture; marks: number } | null>((resolve) => (settle = resolve));
  const job: FakeJob = {
    usage,
    keepForPng,
    cancelled: false,
    picture,
    cancel: () => {
      job.cancelled = true;
    },
    finish: (marks = 0) => {
      const made: PreviewPicture = {
        jpeg: new Blob([`jpeg ${++pictures}`], { type: "image/jpeg" }),
        png: () => Promise.resolve(new Blob(["png"])),
      };
      settle({ picture: made, marks });
      return made;
    },
    fail: () => settle(null),
  };
  return job;
}

const GAMES: ShowcaseUsage = { games: 2, wins: 1, plays: { "01002": 3 }, activations: {} };

function setup(overrides: Partial<ShowcaseControllerDeps> = {}) {
  const jobs: FakeJob[] = [];
  const urls = new Map<Blob, string>();
  const revoked: string[] = [];
  const changed = vi.fn();
  let usage: () => Promise<ShowcaseUsage | null> = () => Promise.resolve(GAMES);
  const deps: ShowcaseControllerDeps = {
    phone: () => false,
    canShare: () => false,
    usage: () => usage(),
    start: (forUsage, keepForPng) => {
      const job = fakeJob(forUsage, keepForPng);
      jobs.push(job);
      return job;
    },
    objectUrl: (blob) => {
      const url = `blob:${urls.size + 1}`;
      urls.set(blob, url);
      return url;
    },
    revokeUrl: (url) => revoked.push(url),
    copy: vi.fn((png: Promise<Blob | null>) => png.then((blob) => blob !== null)),
    save: vi.fn(() => Promise.resolve("saved" as const)),
    share: vi.fn(() => Promise.resolve("shared" as const)),
    changed,
    ...overrides,
  };
  const controller = new ShowcasePreviewController(deps);
  return {
    controller,
    deps,
    jobs,
    revoked,
    changed,
    setUsage: (next: () => Promise<ShowcaseUsage | null>) => (usage = next),
  };
}

/** Lets every settled promise's handlers run. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("the Showcase preview's run (#1556)", () => {
  test("opening makes the picture without usage, kept for Copy on a computer, and shows it once made", async () => {
    const { controller, jobs, changed } = setup();
    controller.open();
    expect(controller.state).toMatchObject({ open: true, busy: true, usage: false, src: "" });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ usage: null, keepForPng: true });
    jobs[0]!.finish();
    await settle();
    expect(controller.state).toMatchObject({ open: true, busy: false, src: "blob:1", marks: 0 });
    expect(changed).toHaveBeenLastCalledWith(controller.state);
  });

  test("a phone's picture is not kept for Copy", () => {
    const { controller, jobs } = setup({ phone: () => true, canShare: () => true });
    controller.open();
    expect(controller.state).toMatchObject({ phone: true, share: true });
    expect(jobs[0]!.keepForPng).toBe(false);
  });

  test("a phone whose share sheet takes no files is told so when the preview opens", () => {
    const { controller } = setup({ phone: () => true, canShare: () => false });
    controller.open();
    expect(controller.state).toMatchObject({ phone: true, share: false });
    expect(showcaseStateOf(controller.state)).toMatchObject({ phone: true, share: false });
  });

  test("Show usage flips the switch only when its picture is on show, and the old picture's URL and job go", async () => {
    const { controller, jobs, revoked } = setup();
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("usage");
    await settle();
    // Being made: the switch still says off, over the picture it describes.
    expect(controller.state).toMatchObject({ busy: true, usage: false, src: "blob:1" });
    expect(jobs[1]!.usage).toBe(GAMES);
    jobs[1]!.finish(5);
    await settle();
    expect(controller.state).toMatchObject({ busy: false, usage: true, src: "blob:2", marks: 5 });
    expect(revoked).toEqual(["blob:1"]);
    expect(jobs[0]!.cancelled).toBe(true);
    expect(jobs[1]!.cancelled).toBe(false);
  });

  test("a remake that fails keeps the picture, the switch and the marks, and says it failed", async () => {
    const { controller, jobs, revoked } = setup();
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("usage");
    await settle();
    jobs[1]!.fail();
    await settle();
    expect(controller.state).toMatchObject({
      busy: false,
      usage: false,
      src: "blob:1",
      marks: 0,
      message: "failed",
      tone: "error",
    });
    expect(revoked).toEqual([]);
    // The picture on show is still the one Copy hands out.
    expect(jobs[0]!.cancelled).toBe(false);
  });

  test("Show usage with no finished games shows the picture unmarked and says so", async () => {
    const { controller, jobs, setUsage } = setup();
    setUsage(() => Promise.resolve(null));
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("usage");
    await settle();
    jobs[1]!.finish();
    await settle();
    expect(controller.state).toMatchObject({ usage: true, message: "usageNone", tone: "error" });
  });

  test("Close while a picture is being made cancels it, and its late result is dropped", async () => {
    const { controller, jobs, revoked, changed } = setup();
    controller.open();
    controller.close();
    expect(jobs[0]!.cancelled).toBe(true);
    expect(controller.state.open).toBe(false);
    const calls = changed.mock.calls.length;
    jobs[0]!.finish();
    await settle();
    expect(controller.state.open).toBe(false);
    expect(controller.state.src).toBe("");
    expect(changed.mock.calls.length).toBe(calls);
    expect(revoked).toEqual([]);
  });

  test("Close while the deck's games are still read starts no picture", async () => {
    let answer!: (usage: ShowcaseUsage | null) => void;
    const { controller, jobs, setUsage } = setup();
    controller.open();
    jobs[0]!.finish();
    await settle();
    setUsage(() => new Promise((resolve) => (answer = resolve)));
    controller.press("usage");
    controller.close();
    answer(GAMES);
    await settle();
    expect(jobs).toHaveLength(1);
  });

  test("Close revokes the picture's URL and ends its job", async () => {
    const { controller, jobs, revoked } = setup();
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.close();
    expect(revoked).toEqual(["blob:1"]);
    expect(jobs[0]!.cancelled).toBe(true);
    expect(controller.state).toMatchObject({ open: false, src: "", picture: null });
  });

  test("the scene's end revokes the URL, ends every job and says nothing afterwards", async () => {
    const { controller, jobs, revoked, changed } = setup();
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("usage");
    await settle();
    const calls = changed.mock.calls.length;
    controller.dispose();
    expect(revoked).toEqual(["blob:1"]);
    expect(jobs.every((job) => job.cancelled)).toBe(true);
    jobs[1]!.finish();
    await settle();
    expect(changed.mock.calls.length).toBe(calls);
    // Nothing reopens it.
    controller.open();
    expect(jobs).toHaveLength(2);
  });

  test("a picture superseded while being made is cancelled, and only the newest is shown", async () => {
    const { controller, jobs } = setup();
    controller.open();
    // Reopening while open does nothing; Close and open again supersedes the first.
    controller.open();
    expect(jobs).toHaveLength(1);
    controller.close();
    controller.open();
    expect(jobs[0]!.cancelled).toBe(true);
    jobs[1]!.finish();
    jobs[0]!.finish();
    await settle();
    expect(controller.state.src).toBe("blob:1");
    expect(controller.state.picture?.jpeg).toBeDefined();
    expect(jobs[1]!.cancelled).toBe(false);
  });

  test("hand-out presses wait while a picture is being made", async () => {
    const { controller, jobs, deps } = setup();
    controller.open();
    controller.press("save");
    controller.press("copy");
    controller.press("usage");
    expect(deps.save).not.toHaveBeenCalled();
    expect(deps.copy).not.toHaveBeenCalled();
    expect(jobs).toHaveLength(1);
  });

  test("Save, Copy and Share hand out the picture on show and say how it went", async () => {
    const { controller, jobs, deps } = setup();
    controller.open();
    const made = jobs[0]!.finish();
    await settle();
    controller.press("save");
    await settle();
    expect(deps.save).toHaveBeenCalledWith(made.jpeg, true);
    expect(controller.state).toMatchObject({ message: "saved", tone: "success" });
    controller.press("copy");
    await settle();
    expect(controller.state).toMatchObject({ message: "copied", tone: "success" });
    controller.press("share");
    await settle();
    expect(deps.share).toHaveBeenCalledWith(made.jpeg);
    expect(controller.state).toMatchObject({ message: "shared", tone: "success" });
  });

  test("a Copy that fails says so", async () => {
    const { controller, jobs } = setup({ copy: () => Promise.resolve(false) });
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("copy");
    await settle();
    expect(controller.state).toMatchObject({ message: "copyFailed", tone: "error" });
  });

  test("a share sheet that refuses saves instead, never offering the sheet again", async () => {
    const save = vi.fn(() => Promise.resolve("saved" as const));
    const { controller, jobs } = setup({ share: () => Promise.resolve("refused"), save });
    controller.open();
    const made = jobs[0]!.finish();
    await settle();
    controller.press("share");
    await settle();
    expect(save).toHaveBeenCalledWith(made.jpeg, false);
    expect(controller.state).toMatchObject({ message: "saved", tone: "success" });
  });

  test("a press's result that arrives after Close is dropped", async () => {
    let saved!: (result: "saved") => void;
    const { controller, jobs } = setup({ save: () => new Promise((resolve) => (saved = resolve)) });
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("save");
    controller.close();
    saved("saved");
    await settle();
    expect(controller.state.open).toBe(false);
    expect(controller.state.message).toBeUndefined();
  });

  test("Show usage waits while a Copy makes its PNG, so the copy finishes and says how it went", async () => {
    let copied!: (done: boolean) => void;
    const { controller, jobs } = setup({ copy: () => new Promise((resolve) => (copied = resolve)) });
    controller.open();
    jobs[0]!.finish();
    await settle();
    controller.press("copy");
    expect(controller.state.copying).toBe(true);
    // Pressed right after Copy: held, so the job the PNG comes from is not cancelled under it.
    controller.press("usage");
    controller.press("copy");
    await settle();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.cancelled).toBe(false);
    expect(controller.state).toMatchObject({ busy: false, usage: false });
    copied(false);
    await settle();
    expect(controller.state).toMatchObject({ copying: false, message: "copyFailed", tone: "error" });
    // Once the copy is done the switch works again.
    controller.press("usage");
    await settle();
    expect(jobs).toHaveLength(2);
  });

  test("a picture that could not be made at all is made again by Try again, with the switch as it is", async () => {
    const { controller, jobs } = setup();
    controller.open();
    jobs[0]!.fail();
    await settle();
    expect(controller.state).toMatchObject({ busy: false, src: "", picture: null, message: "failed" });
    expect(showcaseStateOf(controller.state).failed).toBe(true);
    controller.press("retry");
    expect(jobs).toHaveLength(2);
    expect(jobs[1]).toMatchObject({ usage: null, keepForPng: true });
    expect(showcaseStateOf(controller.state).failed).toBe(false);
    jobs[1]!.finish();
    await settle();
    expect(controller.state).toMatchObject({ src: "blob:1", message: undefined });
    // With a picture on show, Try again does nothing.
    controller.press("retry");
    expect(jobs).toHaveLength(2);
  });

  test("the page's state is worded for the language on show", async () => {
    const { controller, jobs } = setup();
    controller.open();
    jobs[0]!.finish(3);
    await settle();
    controller.press("copy");
    await settle();
    expect(showcaseStateOf(controller.state)).toMatchObject({
      open: true,
      src: "blob:1",
      marks: 3,
      failed: false,
      holding: false,
      status: "Picture copied to the clipboard.",
      tone: "success",
    });
  });
});
