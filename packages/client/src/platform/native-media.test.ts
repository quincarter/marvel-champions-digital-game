import { afterEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ cardLanguagesChanged: vi.fn(), music: undefined }));
vi.mock("../session.js", () => ({ appSession: () => session }));
import {
  applyMediaState,
  capacitorMediaBase,
  cardArtGroup,
  enableLanguageDownloads,
  installedMedia,
  packRevisions,
  mediaPacksFor,
  type MediaManifest,
} from "./native-media.js";
import {
  artFor,
  artLanguageNow,
  artKeyPath,
  nativeCardArtUrl,
  refreshArtLanguage,
  setArtLanguage,
  setNativeCardArt,
  useTextLanguage,
} from "../art/art-source.js";
import {
  availableCardLanguages,
  setCardLanguagesDownloadable,
  setInstalledCardLanguages,
} from "../art/card-language.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { PART_GROUPS } from "../shared/stores/media-download.store.js";
import { bundlesWithoutChecksum } from "../media-build-checks.js";
import manifest from "../../../../assets/manifest.json" with { type: "json" };
import { partOf } from "../view/media-download-model.js";
import { MUSIC_CATALOG, mergeMusicFiles } from "../audio/music-catalog.js";

const MANIFEST: MediaManifest = {
  repo: "owner/content",
  bundles: [
    {
      name: "cards",
      group: "card-art",
      dir: "assets/card-art/bundles/cards",
      tag: "cards-abc",
      file: "cards.zip",
      size: 10,
      sha256: "a".repeat(64),
    },
    {
      name: "cards-es",
      group: "card-art-es",
      dir: "assets/card-art-locales/es",
      tag: "cards-es-abc",
      file: "cards es.zip",
      size: 20,
      sha256: "b".repeat(64),
    },
    {
      name: "music-title",
      group: "music",
      dir: "music/title",
      tag: "music-title-abc",
      file: "title.zip",
      size: 30,
      sha256: "c".repeat(64),
    },
    {
      name: "music-soundtrack",
      group: "music",
      dir: "music/soundtrack",
      tag: "st-abc",
      file: "st.zip",
      size: 40,
      sha256: "d".repeat(64),
    },
    {
      name: "qa",
      group: "artifacts",
      dir: "artifacts",
      tag: "qa-abc",
      file: "qa.zip",
      size: 50,
      sha256: "e".repeat(64),
    },
  ],
};

describe("media packs to install", () => {
  it("asks for the named groups' bundles at their GitHub release", () => {
    expect(mediaPacksFor(["card-art-es"], MANIFEST)).toEqual([
      {
        name: "cards-es",
        url: "https://github.com/owner/content/releases/download/cards-es-abc/cards%20es.zip",
        size: 20,
        sha256: "b".repeat(64),
        dir: "assets/card-art-locales/es",
      },
    ]);
  });

  it("never asks for the soundtrack download copy", () => {
    expect(mediaPacksFor(["music"], MANIFEST).map((p) => p.name)).toEqual(["music-title"]);
  });

  it("asks for the art, but never the title pictures, which are built in", () => {
    const names = mediaPacksFor(["art"]).map((p) => p.name);
    expect(names).toContain("art-heroes");
    expect(names).not.toContain("art-title");
  });

  it("offers the version 2 pictures, from groups of their own, as their own part in the player's language", () => {
    const v2 = (group: string, dir: string) => ({ ...MANIFEST.bundles[0]!, name: group, group, dir });
    const bundles = [
      v2("card-art-v2", "assets/card-art/bundles/cards-v2"),
      v2("card-art-es-v2", "assets/card-art-locales/es/bundles/cards-v2"),
    ];
    const offered = mediaPacksFor(PART_GROUPS, { ...MANIFEST, bundles });
    expect(offered.map((p) => [p.name, partOf(p, "en")])).toEqual([
      ["card-art-v2", "v2Art"],
      ["card-art-es-v2", null],
    ]);
  });

  it("offers just the bundles whose checksums a build checks", () => {
    const all = manifest.bundles as unknown as MediaManifest["bundles"];
    const packed = all.map((bundle) => ({ ...bundle, sha256: "0".repeat(64) }));
    const offered = mediaPacksFor(PART_GROUPS, { ...MANIFEST, bundles: packed }).map(({ name }) => name);
    expect(bundlesWithoutChecksum(all.map(({ name, dir, group }) => ({ name, dir, group })))).toEqual(offered);
  });

  it("names each language's card picture group", () => {
    expect(cardArtGroup("en")).toBe("card-art");
    expect(cardArtGroup("es")).toBe("card-art-es");
  });

  it("finds every group it asks for in the real manifest", () => {
    // A misspelt group would drop its packs silently: each must name at least one.
    for (const group of ["card-art", "card-art-es", "art", "music"])
      expect(mediaPacksFor([group]).length).toBeGreaterThan(0);
  });

  it("asks only for the content repo's releases, the one place the Windows and Android shells download from", () => {
    // `RELEASES` in src-tauri/src/media_packs.rs and MediaPacksPlugin.java: change them with the manifest's repo.
    for (const pack of mediaPacksFor(["card-art", "card-art-es", "art", "music"])) {
      expect(pack.url.startsWith("https://github.com/quincarter/marvel-champions-content/releases/download/")).toBe(
        true,
      );
    }
  });
});

describe("installed media", () => {
  const media = installedMedia(
    {
      installed: [
        {
          name: "cards",
          sha256: "a",
          dir: "assets/card-art/bundles/cards",
          bytes: 1,
          files: ["01001a.png", "01002.png"],
        },
        {
          name: "cards-es",
          sha256: "b",
          dir: "assets/card-art-locales/es/",
          bytes: 1,
          files: ["bundles/cards/01001a.png"],
        },
        {
          name: "music-title",
          sha256: "c",
          dir: "music/title",
          bytes: 1,
          files: ["Main Title.mp3", "cover.png", "Demo.wav"],
        },
        {
          name: "art-heroes",
          sha256: "d",
          dir: "art/heroes",
          bytes: 1,
          files: ["01001a-x/hero one.jpg", "01001a-x/focus.json"],
        },
      ],
    },
    "http://mcmedia.localhost/",
  );

  it("sorts card pictures by language, relative to that language's folder", () => {
    expect([...media.cardArt.get("en")!]).toEqual(["bundles/cards/01001a.png", "bundles/cards/01002.png"]);
    expect([...media.cardArt.get("es")!]).toEqual(["bundles/cards/01001a.png"]);
  });

  it("serves art pictures by their path under art/, escaped, and nothing else in the pack", () => {
    expect(media.art).toEqual({
      "heroes/01001a-x/hero one.jpg": "http://mcmedia.localhost/art/heroes/01001a-x/hero%20one.jpg",
    });
  });

  it("serves music by its path under music/, escaped, and only the track types the catalog takes", () => {
    expect(media.music).toEqual({
      "music/title/Main Title.mp3": "http://mcmedia.localhost/music/title/Main%20Title.mp3",
    });
  });
});

describe("the media folder's URL in the mobile apps", () => {
  // Capacitor's own convertFileSrc: `file://` becomes the app origin's `/_capacitor_file_` route.
  const ios = (path: string) => path.replace("file://", "capacitor://localhost/_capacitor_file_");
  const android = (path: string) => path.replace("file://", "https://localhost/_capacitor_file_");

  it("escapes the space in the iOS app's Application Support folder", () => {
    const root = "/var/mobile/Containers/Data/Application/ABC/Library/Application Support/media";
    expect(capacitorMediaBase(root, ios)).toBe(
      "capacitor://localhost/_capacitor_file_/var/mobile/Containers/Data/Application/ABC/Library/Application%20Support/media/",
    );
  });

  it("leaves the Android app's files folder as it is", () => {
    expect(capacitorMediaBase("/data/user/0/com.quincarter.marvelchampions/files/media", android)).toBe(
      "https://localhost/_capacitor_file_/data/user/0/com.quincarter.marvelchampions/files/media/",
    );
  });
});

describe("a downloaded card picture's URL", () => {
  const art = {
    base: "http://mcmedia.localhost/",
    files: new Map([
      ["en", new Set(["bundles/cards/01001a.png", "bundles/cards/01002.png"])],
      ["es", new Set(["bundles/cards/01001a.png"])],
    ] as const),
  };

  it("uses the downloaded file when there is one", () => {
    expect(nativeCardArtUrl(art, "en", "bundles/cards/01002.png", ["en"])).toBe(
      "http://mcmedia.localhost/assets/card-art/bundles/cards/01002.png",
    );
    expect(nativeCardArtUrl(art, "es", "bundles/cards/01001a.png", ["en"])).toBe(
      "http://mcmedia.localhost/assets/card-art-locales/es/bundles/cards/01001a.png",
    );
  });

  it("gives the files of a pack replaced this session a new URL and key, and leaves the rest alone", () => {
    const seen = new Map();
    const pack = (sha256: string) => ({
      name: "card-art-core",
      sha256,
      dir: "assets/card-art/bundles/cards",
      bytes: 1,
      files: ["01002.png"],
    });
    expect(packRevisions([pack("aa")], seen).size).toBe(0);
    // Found damaged: its old files stay in use until the download lands.
    expect(packRevisions([pack("")], seen).size).toBe(0);
    const replaced = packRevisions([pack("aa")], seen);
    expect(replaced.get("card-art-core")).toBe(1);
    expect(packRevisions([pack("AA")], seen).get("card-art-core")).toBe(1);
    const { cardArt, revisions } = installedMedia({ installed: [pack("aa")] }, "http://m/", replaced);
    const held = { base: "http://m/", files: cardArt, revisions };
    const url = nativeCardArtUrl(held, "en", "bundles/cards/01002.png", ["en"]);
    expect(url).toBe("http://m/assets/card-art/bundles/cards/01002.png?r=1");
    expect(artKeyPath("art:dl:en.1:bundles/cards/01002.png")).toBe("bundles/cards/01002.png");
  });

  it("keeps the bundle's copy of a file not downloaded yet", () => {
    expect(nativeCardArtUrl(art, "en", "bundles/cards/09999.png", ["en"])).toBeNull();
    expect(nativeCardArtUrl(null, "en", "bundles/cards/01002.png", ["en"])).toBeNull();
  });

  it("draws a card the language's packs lack in English", () => {
    expect(nativeCardArtUrl(art, "es", "bundles/cards/01002.png", ["en"])).toBe(
      "http://mcmedia.localhost/assets/card-art/bundles/cards/01002.png",
    );
    // A Spanish installer that ships no pictures: once Spanish is downloaded, its gaps take the downloaded English.
    expect(nativeCardArtUrl(art, "es", "bundles/cards/01002.png", ["es"])).toBe(
      "http://mcmedia.localhost/assets/card-art/bundles/cards/01002.png",
    );
  });

  it("keeps a Spanish bundle's own pictures until Spanish is downloaded", () => {
    const englishOnly = { ...art, files: new Map([["en" as const, new Set(["bundles/cards/01002.png"])]]) };
    // The bundle's Spanish folder is already resolved to English where Spanish has no scan.
    expect(nativeCardArtUrl(englishOnly, "es", "bundles/cards/01002.png", ["es"])).toBeNull();
  });
});

describe("downloaded music over the bundle's", () => {
  it("replaces the bundle's copy of a track instead of adding a second", () => {
    expect(
      mergeMusicFiles(
        { "../../../../music/title/a.mp3": "/assets/a-123.mp3", "../../../../music/title/b.mp3": "/assets/b-123.mp3" },
        { "music/title/a.mp3": "http://mcmedia.localhost/music/title/a.mp3" },
      ),
    ).toEqual({
      "music/title/a.mp3": "http://mcmedia.localhost/music/title/a.mp3",
      "music/title/b.mp3": "/assets/b-123.mp3",
    });
  });
});

describe("a downloaded card picture's texture key", () => {
  it("differs from the bundle's, so a picture that downloads later is loaded rather than the cached one", () => {
    const card = CARDS_BY_ID.get("01001a");
    const bundled = artFor(card, { kind: "hero" })!;
    setNativeCardArt({
      base: "http://mcmedia.localhost/",
      files: new Map([["en", new Set(["bundles/cards/01001a.png"])]]),
    });
    try {
      const downloaded = artFor(card, { kind: "hero" })!;
      expect(downloaded.url).toBe("http://mcmedia.localhost/assets/card-art/bundles/cards/01001a.png");
      expect(downloaded.key).not.toBe(bundled.key);
    } finally {
      setNativeCardArt(null);
    }
  });

  it("changes when a card drawn from its English download gets its Spanish one", () => {
    const card = CARDS_BY_ID.get("01001a");
    const en = new Set(["bundles/cards/01001a.png"]);
    setInstalledCardLanguages(["en", "es"]);
    setNativeCardArt({
      base: "http://mcmedia.localhost/",
      files: new Map([
        ["en", en],
        ["es", new Set<string>()],
      ]),
    });
    setArtLanguage("es");
    try {
      const before = artFor(card, { kind: "hero" })!;
      setNativeCardArt({
        base: "http://mcmedia.localhost/",
        files: new Map([
          ["en", en],
          ["es", en],
        ]),
      });
      const after = artFor(card, { kind: "hero" })!;
      expect(before.url).toContain("/assets/card-art/");
      expect(after.url).toContain("/assets/card-art-locales/es/");
      expect(after.key).not.toBe(before.key);
    } finally {
      setArtLanguage("en");
      setNativeCardArt(null);
      setInstalledCardLanguages([]);
    }
  });
});

describe("applying what is installed", () => {
  it("turns on a saved language once its pictures install, and draws its cards from the download", () => {
    const card = CARDS_BY_ID.get("01001a");
    setArtLanguage("es");
    const state = {
      root: "/m",
      running: false,
      freeBytes: 1e9,
      metered: false,
      installed: [
        {
          name: "card-art-es",
          sha256: "aa",
          dir: "assets/card-art-locales/es",
          bytes: 1,
          files: ["bundles/cards/01001a.png"],
        },
      ],
    };
    try {
      session.cardLanguagesChanged.mockClear();
      applyMediaState(state, "http://mcmedia.localhost/");
      expect(artLanguageNow()).toBe("es");
      // A new language on the device: the default card language is worked out again.
      expect(session.cardLanguagesChanged).toHaveBeenCalledTimes(1);
      applyMediaState(state, "http://mcmedia.localhost/");
      expect(session.cardLanguagesChanged).toHaveBeenCalledTimes(1);
      expect(artFor(card, { kind: "hero" })!.url).toBe(
        "http://mcmedia.localhost/assets/card-art-locales/es/bundles/cards/01001a.png",
      );
    } finally {
      applyMediaState({ ...state, installed: [] }, "http://mcmedia.localhost/");
      setArtLanguage("en");
    }
  });
});

describe("a language's version 2 pictures without its cards", () => {
  it("do not count as that language's cards", () => {
    const state = {
      root: "/m",
      running: false,
      freeBytes: 1e9,
      metered: false,
      installed: [
        {
          name: "card-art-es-v2",
          sha256: "aa",
          dir: "assets/card-art-locales/es/bundles/cards-v2",
          bytes: 1,
          files: ["01001a.png"],
        },
      ],
    };
    session.cardLanguagesChanged.mockClear();
    applyMediaState(state, "http://mcmedia.localhost/");
    expect(session.cardLanguagesChanged).not.toHaveBeenCalled();
    applyMediaState({ ...state, installed: [] }, "http://mcmedia.localhost/");
  });
});

describe("a build that carries its media, over an install that downloaded some", () => {
  const MEDIA = "http://mcmedia.localhost/";
  const pack = (name: string, dir: string, file: string) => ({ name, sha256: "aa", dir, bytes: 1, files: [file] });
  const state = {
    root: "/m",
    running: false,
    freeBytes: 1e9,
    metered: false,
    installed: [
      pack("card-art-core", "assets/card-art/bundles/cards", "01001a.png"),
      pack("card-art-es", "assets/card-art-locales/es", "bundles/cards/01001a.png"),
      pack("music-title", "music/title", "downloaded-only.mp3"),
    ],
  };
  const hero = () => artFor(CARDS_BY_ID.get("01001a"), { kind: "hero" })!.url;
  const downloadedTrack = () => MUSIC_CATALOG.title.some((track) => track.url.startsWith(MEDIA));

  afterEach(() => {
    vi.unstubAllGlobals();
    setArtLanguage("en");
    applyMediaState({ ...state, installed: [] }, MEDIA);
  });

  it("draws and plays its own copies, and still takes a language it lacks from the download", () => {
    applyMediaState(state, MEDIA);
    expect(hero()).toBe(`${MEDIA}assets/card-art/bundles/cards/01001a.png`);
    expect(downloadedTrack()).toBe(true);

    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    applyMediaState(state, MEDIA);
    expect(hero()).not.toContain(MEDIA);
    expect(downloadedTrack()).toBe(false);
    setArtLanguage("es");
    expect(hero()).toContain(`${MEDIA}assets/card-art-locales/es/`);
  });
});

describe("the search worker's language", () => {
  it("takes the page's language even when its module knows of no download, and leaves the player's request alone", () => {
    setInstalledCardLanguages([]);
    setArtLanguage("en");
    try {
      useTextLanguage("es");
      expect(artLanguageNow()).toBe("es");
      refreshArtLanguage();
      expect(artLanguageNow()).toBe("en");
    } finally {
      setArtLanguage("en");
    }
  });
});

describe("language downloads", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setCardLanguagesDownloadable(false);
  });

  it("offers the other languages in an app that downloads its media", () => {
    enableLanguageDownloads();
    expect(availableCardLanguages()).toEqual(["en", "es"]);
  });

  it("offers none while the installer ships its media", () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    enableLanguageDownloads();
    expect(availableCardLanguages()).toEqual(["en"]);
  });
});
