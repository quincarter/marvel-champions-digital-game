// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type {
  MediaFolderChoice,
  MediaPackRequest,
  MediaState,
  NativeMediaBridge,
} from "../../platform/native-media.js";
import { MediaDownloadStore } from "./media-download.store.js";

const PACK: MediaPackRequest = { name: "music-title", dir: "music/title", size: 10, url: "", sha256: "aa" };
const CHOICE: MediaFolderChoice = { path: "D:/new", problem: null, asks: true, needed: 5, fits: true };

/** A desktop shell with the music installed in `C:/old`, whose next pick is `choice` (null: the dialog is closed). */
function desktop(over: Partial<MediaFolderChoice> | null = {}) {
  const shell = {
    state: {
      root: "C:/old",
      installed: [{ name: PACK.name, sha256: "aa", dir: PACK.dir, bytes: 1, files: [] }],
      running: false,
      freeBytes: 1e9,
      metered: false,
      missing: false,
    } as MediaState,
    used: [] as boolean[],
    installs: 0,
    cancels: 0,
    /** While the folder dialog is open. */
    picking: async (): Promise<void> => {},
    /** A run ended: the shell says so. */
    finish: (): void => {},
    /** Ends the change under way. */
    end: (_error?: string, _clean?: boolean): void => {},
    report: (_done: number): void => {},
  };
  const choice = over === null ? null : { ...CHOICE, ...over };
  const bridge: NativeMediaBridge = {
    state: async () => shell.state,
    install: async () => void (shell.installs += 1),
    cancel: async () => void (shell.cancels += 1),
    remove: async () => {},
    check: async () => [],
    pick: async () => null,
    urlBase: () => "",
    onProgress: async () => () => {},
    onFinished: async (listener) => ((shell.finish = listener), () => {}),
    folder: {
      pick: async () => (await shell.picking(), choice),
      toDefault: async () => choice!,
      use: (move) => {
        shell.used.push(move);
        return new Promise((resolve, reject) => {
          shell.end = (error, clean = true) => {
            if (error) return reject(new Error(error));
            shell.state = { ...shell.state, root: choice!.path, chosen: true };
            resolve(clean);
          };
        });
      },
      onProgress: async (listener) => {
        shell.report = (done) => listener({ done, total: 10 });
        return () => {};
      },
    },
  };
  /** What "Add from a file" answers. */
  const picks = (pick: NativeMediaBridge["pick"]): void => void (bridge.pick = pick);
  return { shell, picks, store: new MediaDownloadStore(bridge, [PACK]) };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Answers the question, lets the shell finish and waits for it. */
async function answer(
  { shell, store }: ReturnType<typeof desktop>,
  move: boolean,
  error?: string,
  clean?: boolean,
): Promise<void> {
  await store.refresh();
  await store.folder!.pick("");
  const answering = store.folder!.answer(move);
  await settled();
  shell.end(error, clean);
  await answering;
}

describe("the media folder", () => {
  it("asks before it moves, and holds downloads until the move is over", async () => {
    const { shell, store } = desktop();
    const folder = store.folder!;
    await store.refresh();
    await folder.pick("");
    expect(folder.asking.get()?.path).toBe("D:/new");
    expect(shell.used).toEqual([]);

    const moving = folder.answer(true);
    await settled();
    shell.report(4);
    expect(folder.progress.get()).toEqual({ done: 4, total: 10 });
    expect(store.removing.get()).toBe(true);
    shell.state = { ...shell.state, installed: [] };
    const start = store.start("en", new Set(["music"]), { only: new Set([PACK.name]) });
    await settled();
    expect(shell.installs).toBe(0);
    shell.end();
    await moving;
    await start;
    expect(shell.used).toEqual([true]);
    expect(folder.progress.get()).toBeNull();
    expect(folder.outcome.get()).toEqual({ kind: "moved", left: null });
    expect(store.mediaState.get()?.root).toBe("D:/new");
    expect(shell.installs).toBe(1);
  });

  it("names the old folder when files stay in it", async () => {
    const left = desktop();
    await answer(left, false);
    expect(left.store.folder!.outcome.get()).toEqual({ kind: "changed", left: "C:/old" });
    const stuck = desktop();
    await answer(stuck, true, undefined, false);
    expect(stuck.store.folder!.outcome.get()).toEqual({ kind: "moved", left: "C:/old" });
  });

  it("changes nothing for a folder that can't be used, a closed dialog or a No", async () => {
    const refused = desktop({ problem: "noRoom" });
    await refused.store.folder!.pick("");
    expect(refused.store.folder!.outcome.get()).toEqual({ kind: "refused", problem: "noRoom", needed: 5 });
    const closed = desktop(null);
    await closed.store.folder!.pick("");
    expect(closed.store.folder!.outcome.get()).toBeNull();
    const no = desktop();
    await no.store.folder!.pick("");
    no.store.folder!.dismiss();
    await no.store.folder!.answer(true);
    expect([refused, closed, no].flatMap((d) => d.shell.used)).toEqual([]);
  });

  it("uses a folder at once when there is nothing to move", async () => {
    const { shell, store } = desktop({ asks: false });
    const picking = store.folder!.pick("");
    await settled();
    expect(shell.used).toEqual([false]);
    shell.end();
    await picking;
    expect(store.folder!.outcome.get()).toEqual({ kind: "changed", left: null });
  });

  it("tells a cancelled move from one that failed, and lets downloads go on after either", async () => {
    const stopped = desktop();
    await answer(stopped, true, "cancelled");
    expect(stopped.store.folder!.outcome.get()).toEqual({ kind: "stopped" });
    for (const error of [
      "D:/new/a.mp3: disk full",
      "D:/cancelled/a.mp3: full",
      "Device or resource busy (os error 16)",
    ]) {
      const failed = desktop();
      await answer(failed, true, error);
      expect(failed.store.folder!.outcome.get()).toEqual({ kind: "failed" });
      expect(failed.store.removing.get()).toBe(false);
    }
  });

  it("downloads nothing while the folder is missing", async () => {
    const { shell, store } = desktop();
    shell.state = { ...shell.state, installed: [], missing: true };
    expect(await store.start("en", new Set(["music"]), { asked: true })).toBe("missing");
    expect(shell.installs).toBe(0);
    expect(store.stopped("en")).toEqual([]);
  });

  it("stops saying that it downloads the damaged files when the folder goes as a repair starts", async () => {
    const { shell, store } = desktop();
    // Marked damaged, as the shell does.
    shell.state = { ...shell.state, installed: [{ ...shell.state.installed[0]!, sha256: "" }] };
    const look = store.refresh.bind(store);
    store.refresh = async () => {
      if (store.repaired.get() === "repairing") shell.state = { ...shell.state, missing: true };
      await look();
    };
    expect(await store.repair("en")).toBe("repairing");
    expect(store.mediaState.get()?.missing).toBe(true);
    expect(shell.installs).toBe(0);
    expect(store.repaired.get()).toBeNull();
  });

  it("names a folder that is not there when the player leaves it: its files may still be in it", async () => {
    const { shell, store } = desktop({ asks: false });
    shell.state = { ...shell.state, installed: [], chosen: true, missing: true };
    await store.refresh();
    const leaving = store.folder!.useDefault();
    await settled();
    shell.state = { ...shell.state, missing: false };
    shell.end();
    await leaving;
    expect(store.folder!.outcome.get()).toEqual({ kind: "away", left: "C:/old" });
  });

  it("has nothing left elsewhere when the missing folder is chosen again where it was", async () => {
    const { shell, store } = desktop({ asks: false, path: "C:/old" });
    shell.state = { ...shell.state, installed: [], chosen: true, missing: true };
    await store.refresh();
    const again = store.folder!.pick("");
    await settled();
    shell.state = { ...shell.state, missing: false };
    shell.end();
    await again;
    expect(store.folder!.outcome.get()).toEqual({ kind: "changed", left: null });
  });

  it("cancels the move alone: a download that waits for it still starts", async () => {
    const { shell, store } = desktop();
    await store.refresh();
    await store.folder!.pick("");
    const moving = store.folder!.answer(true);
    await settled();
    shell.state = { ...shell.state, installed: [] };
    const start = store.start("en", new Set(["music"]), { asked: true });
    await store.folder!.cancel();
    expect(shell.cancels).toBe(1);
    shell.end("cancelled");
    await moving;
    await start;
    expect(shell.installs).toBe(1);
    expect(store.cancelled.get()).toBe(false);
  });

  it("says to wait when a download began while the dialog was open, or the shell is busy", async () => {
    for (const asks of [true, false]) {
      const { shell, store } = desktop({ asks });
      await store.refresh();
      shell.state = { ...shell.state, installed: [] };
      shell.picking = async () => void (await store.start("en", new Set(["music"])));
      await store.folder!.pick("");
      expect(store.folder!.outcome.get()).toEqual({ kind: "busy" });
      expect(store.folder!.asking.get()).toBeNull();
      expect(shell.used).toEqual([]);
    }
    const shells = desktop();
    await answer(shells, false, "already installing");
    expect(shells.store.folder!.outcome.get()).toEqual({ kind: "busy" });
  });

  it("closes the question once a download, a removal or a repair changes what there is to move", async () => {
    for (const next of ["start", "remove", "repair"] as const) {
      const { store } = desktop();
      await store.refresh();
      await store.folder!.pick("");
      expect(store.folder!.asking.get()).not.toBeNull();
      if (next === "start") await store.start("en", new Set(["music"]));
      else if (next === "remove") await store.remove([PACK.name]);
      else await store.repair("en");
      expect(store.folder!.asking.get()).toBeNull();
    }
  });

  it("follows a move from before the page reloaded, until it ends", async () => {
    const { shell, store } = desktop();
    shell.state = { ...shell.state, running: true, moving: true };
    await store.refresh();
    await settled();
    // The cleanup after a move looks the same and reports nothing: no bar for that one.
    expect(store.folder!.progress.get()).toBeNull();
    shell.report(4);
    expect(store.folder!.progress.get()).toEqual({ done: 4, total: 10 });
    shell.state = { ...shell.state, running: false, moving: false };
    shell.finish();
    await settled();
    expect(store.folder!.progress.get()).toBeNull();
    shell.report(5);
    expect(store.folder!.progress.get()).toBeNull();
  });

  it("adds no file, and says nothing about one, when the folder goes while its dialog is open", async () => {
    const add = (d: ReturnType<typeof desktop>) =>
      d.store.addFromFile(
        "en",
        { title: "", filterName: "" },
        () => true,
        () => {},
      );
    const gone = { installed: [], missing: true, freeBytes: 0 };
    const during = desktop();
    await during.store.refresh();
    during.picks(async () => {
      during.shell.state = { ...during.shell.state, ...gone };
      return ["aa"];
    });
    await add(during);
    expect(during.store.fileAdded.get()).toBeNull();
    // Or right after: the start finds it gone.
    const after = desktop();
    after.shell.state = { ...after.shell.state, installed: [] };
    await after.store.refresh();
    after.picks(async () => ["aa"]);
    const look = after.store.refresh.bind(after.store);
    after.store.refresh = async () => {
      await look();
      after.shell.state = { ...after.shell.state, ...gone };
    };
    await add(after);
    expect(after.shell.installs).toBe(0);
    expect(after.store.fileAdded.get()).toBeNull();
  });

  it("moves nothing to a folder without room for it, and still takes the other answer", async () => {
    const { shell, store } = desktop({ fits: false });
    await store.folder!.pick("");
    await store.folder!.answer(true);
    expect(shell.used).toEqual([]);
    expect(store.folder!.asking.get()).not.toBeNull();
    const leaving = store.folder!.answer(false);
    await settled();
    expect(shell.used).toEqual([false]);
    shell.end();
    await leaving;
  });

  it("stops saying how the change went once a download, a removal or a repair begins, or the folder goes", async () => {
    const after = async (next: (d: ReturnType<typeof desktop>) => Promise<unknown>) => {
      const d = desktop();
      await answer(d, true);
      expect(d.store.folder!.outcome.get()).not.toBeNull();
      await next(d);
      return d.store.folder!.outcome.get();
    };
    expect(await after((d) => d.store.start("en", new Set(["music"])))).toBeNull();
    expect(await after((d) => d.store.remove([PACK.name]))).toBeNull();
    expect(await after((d) => d.store.repair("en"))).toBeNull();
    const gone = after((d) => {
      d.shell.state = { ...d.shell.state, missing: true };
      return d.store.refresh();
    });
    expect(await gone).toBeNull();
  });
});
