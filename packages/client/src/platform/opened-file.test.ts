import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gameFragmentOf, withOpenedFiles, type AppLinkSource } from "./app-links.js";
import { openedFileLinkOf, takeOpenedFile, takeOpenedFileLink, type OpenedFiles } from "./opened-file.js";

// The real one replaces the global bridge as it loads, and finds no iOS under it.
vi.mock("@capacitor/core", () => ({
  Capacitor: { convertFileSrc: (path: string) => path.replace("file://", "capacitor://localhost/_capacitor_file_") },
}));

const INBOX = "file:///private/var/mobile/Containers/Data/Documents/Inbox/mi%20partida%20%231.mcreplay";

/** What the address holds after `fragment` was put on it, and the token Boot reads back. */
function read(fragment: string | null) {
  const location = { hash: fragment ?? "", pathname: "/", search: "?a=1" };
  const history = { state: null, replaceState: vi.fn() };
  return { token: takeOpenedFileLink(location, history), replaceState: history.replaceState };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("an opened file's way to Boot", () => {
  it.each(["1766412796000", INBOX])("carries %s whole, and clears it from the address", (token) => {
    const { token: back, replaceState } = read(gameFragmentOf(openedFileLinkOf(token)));
    expect(back).toBe(token);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/?a=1");
  });

  it("leaves other fragments alone", () => {
    const { token, replaceState } = read("#replay=xqfaQSjheyfI");
    expect(token).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("can't be named by a link from outside the app", () => {
    expect(gameFragmentOf("marvelchampions://openfile/123")).toBeNull();
    expect(gameFragmentOf("marvelchampions://open#openfile=123")).toBeNull();
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/#openfile=123")).toBeNull();
    expect(gameFragmentOf("content://media/external/file/12")).toBeNull();
  });
});

describe("withOpenedFiles", () => {
  const links: AppLinkSource = { launchLinks: async () => ["marvelchampions://replay/abc"], listen: () => undefined };
  const files = (over: Partial<OpenedFiles>): OpenedFiles => ({
    pending: async () => null,
    listen: async () => undefined,
    take: async () => new Uint8Array(),
    ...over,
  });

  it("puts a waiting file before the shell's launch link", async () => {
    await expect(withOpenedFiles(links, files({ pending: async () => "7" })).launchLinks()).resolves.toEqual([
      openedFileLinkOf("7"),
      "marvelchampions://replay/abc",
    ]);
  });

  it("keeps the launch link when no file waits, or the shell can't say", async () => {
    for (const pending of [async () => null, async () => Promise.reject(new Error("old shell"))]) {
      await expect(withOpenedFiles(links, files({ pending })).launchLinks()).resolves.toEqual([
        "marvelchampions://replay/abc",
      ]);
    }
  });

  it("hears of a file opened while the game runs", () => {
    const heard: string[] = [];
    const listen = async (onFile: (token: string) => void) => onFile("8");
    withOpenedFiles(links, files({ listen })).listen((link) => heard.push(link));
    expect(heard).toEqual([openedFileLinkOf("8")]);
  });
});

describe("takeOpenedFile", () => {
  /** The iOS app: a native bridge without Android's plugin. */
  const onIos = (body: Uint8Array) => {
    vi.stubGlobal("Capacitor", { isNativePlatform: () => true, PluginHeaders: [{ name: "App" }] });
    const fetch = vi.fn(async () => new Response(body as BodyInit));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("reads a file iOS copied into the app, up to the limit", async () => {
    const fetch = onIos(new Uint8Array([1, 2, 3]));
    await expect(takeOpenedFile(INBOX, 3)).resolves.toEqual(new Uint8Array([1, 2, 3]));
    expect(fetch).toHaveBeenCalledWith(INBOX.replace("file://", "capacitor://localhost/_capacitor_file_"));
    await expect(takeOpenedFile(INBOX, 2)).rejects.toThrow("too large");
  });

  it("reads nothing in a browser, whatever the address says", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(takeOpenedFile(INBOX, 100)).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("the shells register .mcreplay", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  const TYPE_ID = "com.quincarter.marvelchampions.replay";

  it("on the desktop, as one type everywhere", () => {
    const { bundle } = JSON.parse(read("src-tauri/tauri.conf.json"));
    const [replay] = bundle.fileAssociations;
    expect(replay).toMatchObject({ ext: ["mcreplay"], mimeType: "application/x-mcreplay" });
    expect(replay.exportedType.identifier).toBe(TYPE_ID);
    // Linux finds a file's type by this description, which each package has to carry.
    const description = "linux/mcreplay-mime.xml";
    expect(Object.values(bundle.linux.deb.files)).toContain(description);
    expect(Object.values(bundle.linux.rpm.files)).toContain(description);
    expect(read(`src-tauri/${description}`)).toContain(`<mime-type type="${replay.mimeType}">`);
  });

  it("on iOS, where the type the app opens is the one it declares", () => {
    const plist = read("ios/App/App/Info.plist");
    expect(plist.split(`<string>${TYPE_ID}</string>`)).toHaveLength(3);
    expect(plist).toContain("<string>mcreplay</string>");
  });

  it("on Android, for the type file managers give a file they don't know", () => {
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    expect(manifest).toContain('<data android:mimeType="application/octet-stream" />');
    expect(read("android/app/src/main/java/com/quincarter/marvelchampions/MainActivity.java")).toContain(
      "registerPlugin(OpenedFilePlugin.class)",
    );
  });
});
