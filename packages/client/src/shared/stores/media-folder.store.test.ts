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
    /** Ends the change under way. */
    end: (_error?: string, _clean?: boolean): void => {},
    report: (_done: number): void => {},
  };
  const choice = over === null ? null : { ...CHOICE, ...over };
  const bridge: NativeMediaBridge = {
    state: async () => shell.state,
    install: async () => void (shell.installs += 1),
    cancel: async () => {},
    remove: async () => {},
    check: async () => [],
    pick: async () => null,
    urlBase: () => "",
    onProgress: async () => () => {},
    onFinished: async () => () => {},
    folder: {
      pick: async () => choice,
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
  return { shell, store: new MediaDownloadStore(bridge, [PACK]) };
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
    const failed = desktop();
    await answer(failed, true, "D:/new/a.mp3: disk full");
    expect(failed.store.folder!.outcome.get()).toEqual({ kind: "failed" });
    expect(failed.store.removing.get()).toBe(false);
  });

  it("downloads nothing while the folder is missing", async () => {
    const { shell, store } = desktop();
    shell.state = { ...shell.state, installed: [], missing: true };
    expect(await store.start("en", new Set(["music"]), { asked: true })).toBe("missing");
    expect(shell.installs).toBe(0);
    expect(store.stopped("en")).toEqual([]);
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
