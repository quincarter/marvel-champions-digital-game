import { fakeWebp, tinyPack } from "./fixtures/load.js";
import { sha256Hex } from "./sha256.js";
import type { PackManifest } from "@mc/content";
import {
  isUnscriptedAbilityIssue,
  publishIssues,
  schemePictureIssues,
  splitIssues,
  validatePack,
  type PackInput,
} from "./validate.js";

const text = (s: string): Uint8Array => new TextEncoder().encode(s);

interface Copy {
  manifest: any;
  files: Map<string, Uint8Array>;
  cards: any[];
  abilities: any;
  decks: any[];
}

/** A mutable copy of the fixture, to break one rule at a time. */
async function broken(change: (pack: Copy) => void): Promise<PackInput> {
  const pack = await tinyPack();
  const copy: Copy = {
    manifest: structuredClone(pack.manifest),
    files: new Map(pack.files),
    cards: structuredClone(pack.cards) as any[],
    abilities: { ...pack.abilities },
    decks: structuredClone(pack.decks ?? []) as any[],
  };
  change(copy);
  return copy as unknown as PackInput;
}

/** `mc-pack validate`'s scheme picture check (`schemePictureIssues`), as `messages` gives `validatePack`'s. */
const shapes = (input: PackInput, options = {}): string =>
  schemePictureIssues(input, options)
    .map((i) => `${i.path}: ${i.message}`)
    .join("\n");

const messages = (input: PackInput, options = {}): string =>
  validatePack(input, options)
    .map((i) => `${i.path}: ${i.message}`)
    .join("\n");

describe("sha256Hex", () => {
  it("matches the known vectors", () => {
    expect(sha256Hex(text(""))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex(text("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex(text("a".repeat(1000)))).toBe("41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3");
  });
});

describe("validatePack", () => {
  it("passes the fixture", async () => {
    expect(validatePack(await tinyPack())).toEqual([]);
  });

  it("rejects bad schema fields", async () => {
    const issues = messages(
      await broken((p) => {
        p.manifest.version = "one";
        p.manifest.authors = [];
      }),
    );
    expect(issues).toMatch(/version: must be semver/);
    expect(issues).toMatch(/authors: must list at least one author/);
  });

  it("rejects a bad pack id", async () => {
    expect(messages(await broken((p) => (p.manifest.id = "Bad_Id")))).toMatch(/pack.json id/);
  });

  it("rejects a card code outside the pack's prefix", async () => {
    expect(messages(await broken((p) => (p.cards[1].id = "x.other.02")))).toMatch(
      /card code must start with "x.tiny-pack."/,
    );
  });

  it("rejects a name or subtitle typed in capitals, which a title match would never find", async () => {
    expect(messages(await broken((p) => (p.cards[1].subtitle = "SUE STORM")))).toMatch(
      /subtitle "SUE STORM" is written in capitals/,
    );
    expect(messages(await broken((p) => (p.cards[1].name = "MACH-IV")))).not.toMatch(/written in capitals/);
    expect(messages(await broken((p) => (p.cards[1].name = "Assault on NORAD")))).not.toMatch(/written in capitals/);
  });

  it("rejects duplicate card codes", async () => {
    expect(messages(await broken((p) => (p.cards[1].id = p.cards[0].id)))).toMatch(/used by two cards/);
  });

  it("rejects two faces of one card that do not name each other, or that share a set without a/b codes", async () => {
    const face = (id: string, otherFaceId: string, sets = ["x.tiny-pack.set"]) => ({
      id,
      type: "environment",
      name: "Face",
      otherFaceId,
      encounterSetIds: sets,
    });
    const withFaces = (...faces: object[]) => broken((p) => p.cards.push(...faces));
    // The dealt front sorts first: "05b" before "06" would deal the back.
    const reversed = messages(
      await withFaces(face("x.tiny-pack.05b", "x.tiny-pack.06"), face("x.tiny-pack.06", "x.tiny-pack.05b")),
    );
    expect(reversed).toMatch(/both list an encounter set: give them the codes <code>a \(front\) and <code>b \(back\)/);
    expect(reversed.match(/both list an encounter set/g)).toHaveLength(1);
    // A main scheme's other face is never dealt, and a face naming a base-game card is not checked here.
    const scheme = { ...face("x.tiny-pack.06", "x.tiny-pack.05b"), type: "main_scheme" };
    expect(messages(await withFaces(face("x.tiny-pack.05b", "x.tiny-pack.06"), scheme))).not.toMatch(
      /both list an encounter set/,
    );
    expect(messages(await withFaces(face("x.tiny-pack.05b", "01001")))).not.toMatch(
      /both list an encounter set|does not name this card back/,
    );
    expect(
      messages(await withFaces(face("x.tiny-pack.05a", "x.tiny-pack.05b"), face("x.tiny-pack.05b", "x.tiny-pack.05a"))),
    ).not.toMatch(/both list an encounter set|does not name this card back/);
    // Only the front lists the set: nothing to order.
    expect(
      messages(
        await withFaces(face("x.tiny-pack.05b", "x.tiny-pack.06"), face("x.tiny-pack.06", "x.tiny-pack.05b", [])),
      ),
    ).not.toMatch(/both list an encounter set/);
    expect(
      messages(await withFaces(face("x.tiny-pack.05a", "x.tiny-pack.05b"), face("x.tiny-pack.05b", "x.tiny-pack.02"))),
    ).toMatch(/cards\/x\.tiny-pack\.05a: otherFaceId names "x\.tiny-pack\.05b", whose otherFaceId does not name/);
  });

  it("rejects an ability a card names that nobody defines", async () => {
    const issues = messages(await broken((p) => (p.cards[1].abilities = [{ id: "x.tiny-pack.02.missing" }])));
    expect(issues).toMatch(/defined by neither the pack nor the base game/);
  });

  it("accepts an ability a card names from the base game", async () => {
    const pack = await broken((p) => {
      p.cards[1].abilities = [{ id: "01093.tenacity-action" }];
      delete p.abilities["x.tiny-pack.02.test-rally-action"];
    });
    expect(messages(pack)).not.toMatch(/defined by neither/);
  });

  it("rejects an ability that fails validateDefinition", async () => {
    const issues = messages(
      await broken((p) => {
        // An attack effect with no (attack) label: the DSL's own check.
        p.abilities["x.tiny-pack.02.test-rally-action"] = {
          trigger: { kind: "action" },
          effects: [{ kind: "attack" }],
        };
      }),
    );
    expect(issues).toMatch(/abilities\/x.tiny-pack.02.test-rally-action: an attack effect belongs to/);
  });

  // Review of #1172: on a card printed with cost X, var "x" is the X paid for it; a `chooseX` cost may not bind it too.
  it("rejects a chooseX cost binding var x on a card printed with cost X", async () => {
    const withChooseX = (specialCost: boolean) =>
      broken((p) => {
        if (specialCost) p.cards[1].specialCost = "X";
        p.abilities["x.tiny-pack.02.test-rally-action"] = {
          trigger: { kind: "action" },
          cost: { chooseX: { min: 1, max: 3, bind: "x" } },
          effects: [{ kind: "draw", player: { kind: "controller" }, count: { kind: "var", name: "x" } }],
        };
      });
    const clash = /abilities\/x.tiny-pack.02.test-rally-action: cost chooseX: on a card printed with cost X/;
    expect(messages(await withChooseX(true))).toMatch(clash);
    expect(messages(await withChooseX(false))).not.toMatch(clash);
  });

  // Issue #1012: a keyword grant written as a bare string was ignored without a word.
  it("rejects a keyword written as a bare string instead of a keyword object", async () => {
    const issues = messages(
      await broken((p) => {
        p.abilities["x.tiny-pack.02.test-rally-action"] = {
          trigger: { kind: "action" },
          effects: [
            { kind: "grantKeywordUntil", keyword: "villainous", target: { kind: "self" }, until: "endOfRound" },
          ],
        };
      }),
    );
    expect(issues).toMatch(/test-rally-action: effects\[0\]\.keyword: a keyword is an object/);
  });

  it("rejects a feature the client lacks", async () => {
    const issues = messages(await tinyPack(), { supportedFeatures: ["trigger:action"] });
    expect(issues).toMatch(/uses DSL feature "effect:thwart"/);
  });

  it("rejects requires.dslFeatures that disagrees with the abilities", async () => {
    const issues = messages(await broken((p) => (p.manifest.requires.dslFeatures = ["trigger:action"])));
    expect(issues).toMatch(/requires.dslFeatures: must list exactly/);
  });

  it("rejects an unsafe path, a missing file and a wrong size or hash", async () => {
    const unsafe = await broken((p) => p.manifest.files.push({ path: "../evil", bytes: 1, sha256: "0".repeat(64) }));
    expect(messages(unsafe)).toMatch(/unsafe file path/);
    const missing = await broken((p) => p.files.delete("data/decks.json"));
    expect(messages(missing)).toMatch(/data\/decks.json: listed in pack.json but missing/);
    const size = await broken((p) =>
      p.files.set("CREDITS.md", text("a much longer credits text than the fixture has")),
    );
    expect(messages(size)).toMatch(/CREDITS.md: size is/);
    const hash = await broken((p) => p.files.set("CREDITS.md", new Uint8Array(p.files.get("CREDITS.md")!).fill(65)));
    expect(messages(hash)).toMatch(/CREDITS.md: sha256 does not match/);
  });

  describe("a store cover", () => {
    /** The fixture with `bytes` added as a listed file at `path` and named as its cover. */
    const withCover = (bytes: Uint8Array, path = "cover.webp", cover: unknown = path) =>
      broken((p) => {
        p.files.set(path, bytes);
        p.manifest.files.push({ path, bytes: bytes.length, sha256: sha256Hex(bytes) });
        p.manifest.totalBytes += bytes.length;
        p.manifest.cover = cover;
      });

    it("passes a portrait WebP file of the pack", async () => {
      expect(validatePack(await withCover(fakeWebp(600, 984)))).toEqual([]);
      expect(validatePack(await withCover(fakeWebp(600, 984), "art/box.webp"))).toEqual([]);
    });

    it("rejects a cover the pack does not ship", async () => {
      expect(messages(await broken((p) => (p.manifest.cover = "cover.webp")))).toMatch(
        /pack.json cover: "cover.webp" is not a file of the pack/,
      );
    });

    it("rejects a file that is not a WebP picture, or a path that is not a .webp", async () => {
      expect(messages(await withCover(text("a PNG, really, not a WebP")))).toMatch(
        /cover: "cover.webp" is not a WebP picture/,
      );
      expect(messages(await withCover(fakeWebp(600, 984), "cover.png"))).toMatch(/cover: must be the path of a .webp/);
      expect(messages(await withCover(fakeWebp(600, 984), "cover.webp", "../cover.webp"))).toMatch(
        /cover: must be the path of a .webp/,
      );
    });

    it("rejects a landscape, tiny or oversized cover", async () => {
      expect(messages(await withCover(fakeWebp(984, 600)))).toMatch(/is 984x600: a cover is portrait/);
      expect(messages(await withCover(fakeWebp(100, 160)))).toMatch(/is 100x160: its height must be 300 to 4096/);
      expect(messages(await withCover(fakeWebp(600, 984, 1_000_001)))).toMatch(/is 1000001 bytes, more than/);
    });
  });

  it("rejects an unlisted file and a wrong totalBytes", async () => {
    expect(messages(await broken((p) => p.files.set("extra.txt", text("x"))))).toMatch(
      /extra.txt: in the pack but not listed/,
    );
    expect(messages(await broken((p) => (p.manifest.totalBytes += 1)))).toMatch(/totalBytes/);
  });

  it("requires CREDITS.md and PERMISSION.md", async () => {
    for (const name of ["CREDITS.md", "PERMISSION.md"]) {
      const pack = await broken((p) => {
        p.files.delete(name);
        p.manifest.files = p.manifest.files.filter((f: { path: string }) => f.path !== name);
        p.manifest.totalBytes = p.manifest.files.reduce((s: number, f: { bytes: number }) => s + f.bytes, 0);
      });
      expect(messages(pack)).toContain(`${name}: required file is missing`);
    }
  });

  it("rejects a deck card that exists nowhere", async () => {
    const issues = messages(await broken((p) => p.decks[0].cards.push({ cardId: "x.tiny-pack.99", quantity: 1 })));
    expect(issues).toMatch(/card "x.tiny-pack.99" is in neither/);
  });

  it("rejects an ability id outside the pack's prefix", async () => {
    const issues = messages(
      await broken((p) => {
        p.abilities["x.other.02.rally"] = p.abilities["x.tiny-pack.02.test-rally-action"];
      }),
    );
    expect(issues).toMatch(/ability id must be "x.tiny-pack./);
  });

  it("reports an ability a card names that is an Object.prototype key", async () => {
    const issues = messages(await broken((p) => (p.cards[1].abilities = [{ id: "constructor" }])));
    expect(issues).toMatch(/ability "constructor" is defined by neither/);
  });

  it("reports an ability id whose card number has no card, and card schema problems", async () => {
    const noCard = await broken((p) => {
      p.abilities["x.tiny-pack.77.rally"] = p.abilities["x.tiny-pack.02.test-rally-action"];
    });
    expect(messages(noCard)).toMatch(/x.tiny-pack.77.rally: ability id names a card number/);
    const badCard = await broken((p) => (p.cards[1].cost = "free"));
    expect(messages(badCard)).toMatch(/x.tiny-pack.02: /);
  });

  it("checks deck ids and the content schema's deck rules", async () => {
    expect(messages(await broken((p) => (p.decks[0].id = "other-deck")))).toMatch(
      /deck id must start with "tiny-pack-"/,
    );
    expect(messages(await broken((p) => p.decks.push({ ...p.decks[0] })))).toMatch(/deck id is used by two decks/);
    expect(messages(await broken((p) => (p.decks[0].cards = [])))).toMatch(/tiny-pack-precon: starter deck must list/);
  });

  it("checks scenarios with the content schema", async () => {
    const pack = await broken(() => {});
    const issues = messages({ ...pack, scenarios: [{ id: "x" }] } as PackInput);
    expect(issues).toMatch(/x: scenario missing name/);
  });

  it("accepts cards of required packs through requiredPackCards", async () => {
    const pack = await broken((p) => p.decks[0].cards.push({ cardId: "x.other-pack.01", quantity: 1 }));
    expect(messages(pack)).toMatch(/x.other-pack.01/);
    expect(messages(pack, { requiredPackCards: new Set(["x.other-pack.01"]) })).not.toMatch(/x.other-pack.01/);
  });

  it("never throws on malformed input, it reports it", async () => {
    const good = await tinyPack();
    const garbage: unknown[] = [
      null,
      undefined,
      42,
      {},
      { manifest: null },
      { ...good, abilities: null },
      {
        ...good,
        abilities: { "x.tiny-pack.02.a": null, "x.tiny-pack.02.b": 5, "x.tiny-pack.02.c": { trigger: null } },
      },
      { ...good, cards: null },
      { ...good, cards: [null, 3, "x", { id: 5 }, { id: "x.tiny-pack.01", type: "event" }] },
      { ...good, decks: "no" },
      {
        ...good,
        decks: [
          null,
          { id: "tiny-pack-a", cards: "no" },
          { id: "tiny-pack-b", identityCardId: 1, cards: [null, 4, {}] },
        ],
      },
      { ...good, scenarios: [null, 7, {}] },
      { ...good, files: null },
      { ...good, files: new Map([["CREDITS.md", "not bytes"]]) },
      {
        ...good,
        manifest: {
          ...good.manifest,
          files: [null, 1, { path: 3 }, { path: "a", sha256: "0".repeat(64), bytes: "x" }],
        },
      },
      { ...good, manifest: { ...good.manifest, pictures: { hero: null, other: { a: 1 } } } },
      { ...good, manifest: { ...good.manifest, pictures: 5, contents: null, requires: null, authors: null } },
      { ...good, manifest: { ...good.manifest, pictureCredits: { "villain-wins": { a: "" }, other: 3 } } },
      { ...good, manifest: { ...good.manifest, pictureCredits: 5 } },
    ];
    for (const input of garbage) {
      expect(() => validatePack(input as PackInput)).not.toThrow();
      expect(validatePack(input as PackInput).length).toBeGreaterThan(0);
    }
  });
});

/** Adds a file to a broken copy, listed in its manifest, so only the rule under test fails. */
function addFile(pack: Copy, path: string, content = "x"): void {
  const bytes = text(content);
  pack.files.set(path, bytes);
  pack.manifest.files.push({ path, bytes: bytes.length, sha256: sha256Hex(bytes) });
  pack.manifest.files.sort((a: any, b: any) => (a.path < b.path ? -1 : 1));
  pack.manifest.totalBytes += bytes.length;
}

describe("validatePack: unscripted abilities", () => {
  it("marks a missing ability script as its own category, apart from real defects", async () => {
    const pack = await broken((p) => (p.cards[1].abilities = [{ id: "x.tiny-pack.02.missing" }]));
    const issues = validatePack(pack);
    const { unscripted, defects } = splitIssues(issues);
    expect(unscripted).toHaveLength(1);
    expect(unscripted[0]).toMatchObject({ category: "unscripted-ability", path: "cards/x.tiny-pack.02" });
    expect(isUnscriptedAbilityIssue(unscripted[0]!)).toBe(true);
    expect(defects).toEqual([]);
  });

  it("keeps real defects uncategorized", async () => {
    const issues = validatePack(await broken((p) => (p.manifest.version = "one")));
    expect(splitIssues(issues).unscripted).toEqual([]);
    expect(splitIssues(issues).defects).toHaveLength(1);
  });
});

describe("validatePack: pictureCredits", () => {
  const withCredits = async (pictureCredits: unknown): Promise<string> =>
    messages(await broken((p) => void ((p.manifest as any).pictureCredits = pictureCredits)));

  it("accepts credit lines by role and card code, and their absence", async () => {
    expect(await withCredits({ "villain-wins": { "x.tiny-pack.01": "Sub-Mariner #1 (Marvel, 1968)" } })).toBe("");
    expect(await withCredits(undefined)).toBe("");
  });
  it("names the field that is malformed", async () => {
    expect(await withCredits(5)).toMatch(/pack\.json pictureCredits: must map roles/);
    expect(await withCredits({ other: 3 })).toMatch(/pack\.json pictureCredits\.other: must map card codes/);
    expect(await withCredits({ "villain-wins": { a: "" } })).toMatch(
      /pack\.json pictureCredits\.villain-wins\.a: must be a non-empty credit line/,
    );
  });
});

describe("validatePack: links", () => {
  it("refuses a link that is not an https address, which the game would leave out without a word", async () => {
    const withLink = async (url: string): Promise<string> =>
      messages(await broken((p) => void (p.manifest.links = [{ label: "Forum", url }])));
    expect(await withLink("https://forum.example/pack")).toBe("");
    expect(await withLink("http://forum.example/pack")).toMatch(
      /^pack\.json links: \[0\] url must be an https address/,
    );
  });
});

describe("validatePack: languages, per-language pictures and alternate art", () => {
  const withLanguages = (p: Copy): void => {
    p.manifest.languages = { base: "en", available: ["en", "es"] };
    addFile(p, "cards/en/x.tiny-pack.01a.webp");
    addFile(p, "cards/en/x.tiny-pack.01b.webp");
    addFile(p, "cards/es/x.tiny-pack.02.webp");
  };

  it("accepts pictures of a card and of its other face in each language", async () => {
    expect(validatePack(await broken(withLanguages))).toEqual([]);
  });

  it("needs languages for pictures, a base among the available, and known languages", async () => {
    expect(messages(await broken((p) => addFile(p, "cards/en/x.tiny-pack.02.webp")))).toMatch(/need "languages"/);
    const baseMissing = await broken((p) => {
      withLanguages(p);
      p.manifest.languages.base = "fr";
    });
    expect(messages(baseMissing)).toMatch(/languages.base: must be one of the available/);
    const unknownLanguage = await broken((p) => {
      withLanguages(p);
      addFile(p, "cards/fr/x.tiny-pack.02.webp");
    });
    expect(messages(unknownLanguage)).toMatch(/language "fr" is not in languages.available/);
  });

  it("needs every stage picture of a main scheme once the pack ships any picture of it", async () => {
    const asScheme = (p: Copy): void => {
      withLanguages(p);
      p.cards[1] = { ...p.cards[1], type: "main_scheme", stages: [{}, {}] };
    };
    // Card 02's own number has a picture (es only counts in its own language), so the base language needs all four.
    const partial = await broken((p) => {
      asScheme(p);
      addFile(p, "cards/en/x.tiny-pack.02a.webp");
      addFile(p, "cards/en/x.tiny-pack.02b.webp");
    });
    expect(messages(partial)).toMatch(/stage picture "cards\/en\/x.tiny-pack.02c.webp" is not a listed file/);
    expect(messages(partial)).not.toMatch(/stage picture "cards\/en\/x.tiny-pack.02a.webp"/);
    const none = await broken(asScheme);
    expect(messages(none)).not.toMatch(/stage picture/);
  });

  it("rejects a scheme picture stored on its side (#1278)", async () => {
    const webpFile = (p: Copy, path: string, width: number, height: number): void => {
      const bytes = fakeWebp(width, height);
      p.files.set(path, bytes);
      p.manifest.files.push({ path, bytes: bytes.length, sha256: sha256Hex(bytes) });
      p.manifest.files.sort((a: any, b: any) => (a.path < b.path ? -1 : 1));
      p.manifest.totalBytes += bytes.length;
    };
    const scheme = (type: string, width: number, height: number) =>
      broken((p) => {
        p.manifest.languages = { base: "en", available: ["en", "es"] };
        p.cards[1] = { ...p.cards[1], type, ...(type === "main_scheme" ? { stages: [{}] } : {}) };
        const codes = type === "main_scheme" ? ["02", "02b"] : ["02"];
        for (const code of codes) webpFile(p, `cards/en/x.tiny-pack.${code}.webp`, width, height);
        webpFile(p, "alt-art/es/x.tiny-pack.02-alt.webp", width, height);
        p.manifest.altArt = { es: { "x.tiny-pack.02": "alt-art/es/x.tiny-pack.02-alt.webp" } };
      });
    for (const type of ["main_scheme", "side_scheme", "player_side_scheme"]) {
      expect(shapes(await scheme(type, 900, 644))).not.toMatch(/landscape card/);
      const sideways = shapes(await scheme(type, 644, 900));
      expect(sideways).toMatch(/cards\/x.tiny-pack.02: picture "cards\/en\/x.tiny-pack.02.webp" is 644x900: a scheme/);
      expect(sideways).toMatch(/picture "alt-art\/es\/x.tiny-pack.02-alt.webp" is 644x900/);
      if (type === "main_scheme") expect(sideways).toMatch(/picture "cards\/en\/x.tiny-pack.02b.webp" is 644x900/);
      // Never a load error: the game loads installed packs through validatePack and drops one with any issue.
      expect(messages(await scheme(type, 644, 900))).not.toMatch(/landscape card/);
    }
    // Any other card is drawn in its own shape, portrait or not.
    expect(shapes(await scheme("minion", 644, 900))).not.toMatch(/landscape card/);

    // Alternate art of a base-game scheme (an art-only pack) and of a required pack's scheme is checked too.
    const altArtOf = (code: string, width: number, height: number) =>
      broken((p) => {
        p.manifest.languages = { base: "en", available: ["en"] };
        webpFile(p, `alt-art/en/${code}.webp`, width, height);
        p.manifest.altArt = { en: { [code]: `alt-art/en/${code}.webp` } };
      });
    expect(shapes(await altArtOf("01097a", 644, 900))).toMatch(/cards\/01097a: picture "alt-art\/en\/01097a.webp"/);
    expect(shapes(await altArtOf("01097a", 900, 644))).not.toMatch(/landscape card/);
    const required = { cards: [{ id: "x.other.04a", type: "main_scheme", stages: [{}] }], encounterSets: [] } as any;
    expect(shapes(await altArtOf("x.other.04b", 644, 900), { requiredPackContent: required })).toMatch(
      /cards\/x.other.04a: picture "alt-art\/en\/x.other.04b.webp" is 644x900/,
    );
  });

  it("rejects a picture of a card the pack does not have", async () => {
    const pack = await broken((p) => {
      withLanguages(p);
      addFile(p, "cards/en/x.tiny-pack.77.webp");
    });
    expect(messages(pack)).toMatch(/"x.tiny-pack.77" is not a card of this pack/);
  });

  it("checks alternate art: language, card, and a listed file", async () => {
    const good = await broken((p) => {
      withLanguages(p);
      addFile(p, "alt-art/en/01088.webp");
      addFile(p, "alt-art/en/x.tiny-pack.01b.webp");
      p.manifest.altArt = {
        en: { "01088": "alt-art/en/01088.webp", "x.tiny-pack.01b": "alt-art/en/x.tiny-pack.01b.webp" },
      };
    });
    expect(validatePack(good)).toEqual([]);
    const bad = await broken((p) => {
      withLanguages(p);
      p.manifest.altArt = { fr: { "99999": "alt-art/fr/nope.webp" }, en: "no" };
    });
    const issues = messages(bad);
    expect(issues).toMatch(/altArt.fr: language is not in languages.available/);
    expect(issues).toMatch(/altArt.fr.99999: is a card neither/);
    expect(issues).toMatch(/altArt.fr.99999: "alt-art\/fr\/nope.webp" is not a listed file/);
    expect(issues).toMatch(/altArt.en: must map card codes to file paths/);
  });

  it("checks permission, template credit and translators when present", async () => {
    expect(
      validatePack(
        await broken((p) => {
          p.manifest.permission = { by: "Creator", date: "2026-11-05", scope: "inclusion", evidence: "a DM" };
          p.manifest.templateCredit = "Hitch";
          p.manifest.translators = { es: "Someone" };
        }),
      ),
    ).toEqual([]);
    const issues = messages(
      await broken((p) => {
        p.manifest.permission = { by: "", date: "yesterday" };
        p.manifest.templateCredit = "";
        p.manifest.translators = { "NOT A TAG": "x", es: "" };
      }),
    );
    expect(issues).toMatch(/permission.by: must say who/);
    expect(issues).toMatch(/permission.date: must be YYYY-MM-DD/);
    expect(issues).toMatch(/templateCredit: must be text/);
    expect(issues).toMatch(/translators.NOT A TAG/);
    expect(issues).toMatch(/translators.es/);
  });

  it("checks the permission's status, languages and, when granted, its full record", async () => {
    const issues = messages(
      await broken((p) => {
        p.manifest.permission = { by: "Creator", status: "maybe", languages: ["NOT A TAG"], note: "" };
      }),
    );
    expect(issues).toMatch(/permission.status: must be one of granted, pending/);
    expect(issues).toMatch(/permission.languages: must be a list of language tags/);
    expect(issues).toMatch(/permission.note: must be text/);
    const granted = messages(
      await broken((p) => {
        p.manifest.permission = { by: "Creator", status: "granted" };
      }),
    );
    for (const field of ["date", "evidence", "scope", "languages"])
      expect(granted).toMatch(new RegExp(`permission.${field}: is required when the status is granted`));
    // Pending (or no status) keeps the record as far as it goes.
    expect(
      validatePack(
        await broken((p) => {
          p.manifest.permission = { by: "Creator", status: "pending", note: "no date on record" };
        }),
      ),
    ).toEqual([]);
  });

  it("never throws on malformed language and art fields", async () => {
    const good = await tinyPack();
    for (const manifest of [
      { ...good.manifest, languages: 5 },
      { ...good.manifest, languages: { base: 1, available: "en" } },
      { ...good.manifest, altArt: [] },
      { ...good.manifest, altArt: { en: null } },
      { ...good.manifest, permission: "yes", translators: [], templateCredit: 3 },
    ]) {
      expect(() => validatePack({ ...good, manifest } as unknown as PackInput)).not.toThrow();
      expect(validatePack({ ...good, manifest } as unknown as PackInput).length).toBeGreaterThan(0);
    }
  });
});

describe("publishIssues", () => {
  const grant = {
    by: "Creator",
    status: "granted",
    date: "2026-11-05",
    evidence: "https://example.invalid/dm",
    scope: "inclusion and translation",
    languages: ["en", "es"],
  };
  const manifest = (extra: object): PackManifest => ({ ...({} as PackManifest), id: "x", ...extra });
  const issuesOf = (m: PackManifest): string =>
    publishIssues({ manifest: m })
      .map((i) => `${i.path}: ${i.message}`)
      .join("\n");

  it("passes a granted permission that covers every shipped language", () => {
    expect(
      publishIssues({ manifest: manifest({ permission: grant, languages: { base: "en", available: ["en", "es"] } }) }),
    ).toEqual([]);
    expect(publishIssues({ manifest: manifest({ permission: grant }) })).toEqual([]);
  });

  it("counts the translated titles of a campaign's pictures to earn as languages the pack ships", () => {
    const campaigns = [{ art: { extras: [{ file: "a.webp", translations: { es: { title: "y" } } }] } }];
    const issues = publishIssues({ manifest: manifest({ permission: { ...grant, languages: ["en"] } }), campaigns });
    expect(issues.map((issue) => issue.path)).toEqual(["pack.json permission.languages"]);
  });

  it("counts a campaign story's translations as languages the pack ships (#1275)", () => {
    const campaigns = [{ story: { blurb: "x", translations: { es: { blurb: "y" } } } }];
    expect(publishIssues({ manifest: manifest({ permission: grant }), campaigns })).toEqual([]);
    expect(
      publishIssues({ manifest: manifest({ permission: { ...grant, languages: ["en"] } }), campaigns }).map(
        (i) => i.message,
      ),
    ).toEqual(["does not cover es: a translation needs the creator's permission too"]);
  });

  it("refuses a pack with no permission, or one not granted, naming what is missing", () => {
    expect(issuesOf(manifest({}))).toMatch(/permission: is required to publish/);
    expect(issuesOf(manifest({ permission: { by: "Creator" } }))).toMatch(/permission.status: is missing, not granted/);
    expect(issuesOf(manifest({ permission: { by: "Creator", status: "pending", note: "no date" } }))).toMatch(
      /is pending, not granted, so the pack is not published: no date/,
    );
  });

  it("refuses a translation the grant does not cover", () => {
    const m = manifest({
      permission: { ...grant, languages: ["en"] },
      languages: { base: "en", available: ["en", "es"] },
    });
    expect(issuesOf(m)).toMatch(/permission.languages: does not cover es/);
  });
});

describe("validatePack: tags, wave and unlock", () => {
  const withFields = async (fields: object) => broken((pack) => void Object.assign(pack.manifest, fields));

  it("accepts a pack with none of them and one with valid values", async () => {
    expect(messages(await withFields({ tags: ["Symbiote", "Aggression"], wave: "cycle5", unlock: "wins" }))).toBe("");
    expect(messages(await withFields({ unlock: "open", wave: "core" }))).toBe("");
  });

  it("refuses too many tags, too long, duplicates ignoring case, an unknown wave and an unknown unlock mode", async () => {
    expect(messages(await withFields({ tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }))).toContain(
      "tags has 9 entries, over the 8 limit",
    );
    expect(messages(await withFields({ tags: ["z".repeat(25)] }))).toContain("over the 24 limit");
    expect(messages(await withFields({ tags: ["Venom", "venom "] }))).toContain('repeats "Venom"');
    expect(messages(await withFields({ tags: "Venom" }))).toContain("tags must be a list of text");
    expect(messages(await withFields({ wave: "cycle2" }))).toContain('wave "cycle2" is not a known wave');
    expect(messages(await withFields({ unlock: "never" }))).toContain('unlock "never" is not a known mode');
  });
});

describe("validatePack: achievements", () => {
  const heroId = async () => {
    const pack = await tinyPack();
    return pack.cards.find((c) => c.type === "hero_identity")!.id as string;
  };
  const withAchievements = async (list: unknown) => broken((pack) => void (pack.manifest.achievements = list));
  const entry = (when: unknown, over: object = {}) => ({
    id: "a-one",
    name: "A One",
    description: "Does it.",
    when,
    ...over,
  });

  it("accepts a pack with no achievements and one whose conditions name its own hero", async () => {
    expect(messages(await broken(() => {}))).toBe("");
    const hero = await heroId();
    expect(
      messages(await withAchievements([entry({ win: true, hero }), entry({ gamesWon: 3 }, { id: "b-two" })])),
    ).toBe("");
  });

  it("refuses a condition that names another pack's hero, a base hero or a scenario the pack lacks", async () => {
    expect(messages(await withAchievements([entry({ win: true, hero: "x.other.01a" })]))).toContain(
      "pack.json achievements: [0] when.hero",
    );
    expect(messages(await withAchievements([entry({ win: true, hero: "01001a" })]))).toContain(
      "is not one of this pack's heroes",
    );
    expect(messages(await withAchievements([entry({ win: true, villain: "rhino" })]))).toContain(
      "is not one of this pack's scenarios",
    );
    expect(messages(await withAchievements([entry({ campaignWon: "x-saga" })]))).toContain(
      "is not one of this pack's campaigns",
    );
  });

  it("refuses code-shaped conditions, a missing measure, duplicate ids and an over-long list", async () => {
    expect(messages(await withAchievements([entry({ win: true, script: "1" })]))).toContain(
      "when.script is not a condition",
    );
    expect(messages(await withAchievements([entry({})]))).toContain("exactly one of");
    expect(messages(await withAchievements([entry({ win: true }), entry({ play: true })]))).toContain(
      "used by two achievements",
    );
    const many = Array.from({ length: 25 }, (_, i) => entry({ win: true }, { id: `a-${i}` }));
    expect(messages(await withAchievements(many))).toContain("over the 24 limit");
    expect(messages(await withAchievements("nope"))).toContain("must be a list");
  });

  it("refuses over-long text and houseRule on a pack that is not a trait house rule", async () => {
    expect(messages(await withAchievements([entry({ win: true }, { name: "n".repeat(60) })]))).toContain(
      "name is 60 characters",
    );
    expect(messages(await withAchievements([entry({ win: true, houseRule: "tiny-pack" })]))).toContain(
      "house-rule pack",
    );
  });
});

describe("validatePack: settings", () => {
  const withSettings = async (list: unknown) => broken((pack) => void (pack.manifest.settings = list as never));
  const toggle = { id: "hard-mode", kind: "toggle", default: false, label: "Hard mode" };

  it("accepts a manifest without settings and one with a toggle and a choice", async () => {
    expect(messages(await broken(() => {}))).toBe("");
    const choice = {
      id: "art",
      kind: "choice",
      default: "a-one",
      label: { en: "Art", es: "Arte" },
      options: [
        { value: "a-one", label: "One" },
        { value: "b-two", label: "Two" },
      ],
    };
    expect(messages(await withSettings([toggle, choice]))).toBe("");
  });

  it("refuses duplicate ids, a default that does not fit, long text and code-shaped fields", async () => {
    expect(messages(await withSettings([toggle, toggle]))).toContain("pack.json settings: [1] id");
    expect(messages(await withSettings([{ ...toggle, default: "yes" }]))).toContain("default must be true or false");
    const choice = { ...toggle, kind: "choice", default: "zzz", options: [{ value: "a", label: "A" }] };
    expect(messages(await withSettings([choice]))).toContain("default must be the value of one of the options");
    expect(messages(await withSettings([{ ...toggle, detail: "d".repeat(201) }]))).toContain(
      "detail is 201 characters, over the 200 limit",
    );
    expect(messages(await withSettings([{ ...toggle, script: "x" }]))).toContain("script is not a setting field");
    expect(messages(await withSettings("nope"))).toContain("must be a list");
  });
});

describe("validatePack: setting effects (#1443)", () => {
  const hide = (effect: unknown, withSet = true) =>
    broken((pack) => {
      pack.manifest.settings = [{ id: "no-mods", kind: "toggle", default: false, label: "No mods", effect }] as never;
      if (withSet) {
        (pack as any).encounterSets = [
          { id: "tiny-pack-extra", name: "Extra", packCodes: ["tiny-pack"], description: "x" },
        ];
      }
    });

  it("accepts hideModularSets for every set the pack brings, or for named ones it brings", async () => {
    for (const effect of [{ kind: "hideModularSets" }, { kind: "hideModularSets", sets: ["tiny-pack-extra"] }]) {
      const text = messages(await hide(effect));
      expect(text).not.toContain("effect");
    }
  });

  it("refuses a bad effect: unknown kind, empty or repeated sets, a set it does not bring, a choice", async () => {
    expect(messages(await hide({ kind: "boom" }))).toContain("effect.kind must be one of hideModularSets");
    expect(messages(await hide({ kind: "hideModularSets", sets: [] }))).toContain("non-empty list");
    expect(messages(await hide({ kind: "hideModularSets", sets: ["a", "a"] }))).toContain("listed twice");
    expect(messages(await hide({ kind: "hideModularSets", sets: ["core-sentinels"] }))).toContain(
      'names "core-sentinels", which is not a modular set this pack brings',
    );
    expect(messages(await hide({ kind: "hideModularSets" }, false))).toContain("it brings none");
    const choice = await broken((pack) => {
      pack.manifest.settings = [
        {
          id: "c",
          kind: "choice",
          default: "a",
          label: "C",
          options: [
            { value: "a", label: "A" },
            { value: "b", label: "B" },
          ],
          effect: { kind: "hideModularSets" },
        },
      ] as never;
    });
    expect(messages(choice)).toContain("effect is only for a toggle");
  });
});

describe("validatePack: identity deckbuilding rules (#1164)", () => {
  const withRules = async (deckbuilding: unknown, declare: readonly string[] = []): Promise<PackInput> =>
    broken((p) => {
      p.cards.find((c) => c.type === "hero_identity").deckbuilding = deckbuilding;
      p.manifest.requires.dslFeatures = [...p.manifest.requires.dslFeatures, ...declare].sort();
    });
  const rules = {
    alliesShareTrait: {},
    copyLimits: [{ filter: { anyAspect: true, trait: "TECH" }, max: 1 }],
    offAspectAllowance: { maxCardsPerAspect: 2 },
  };
  const keys = ["identity:alliesShareTrait", "identity:copyLimits", "identity:offAspectAllowance.maxCardsPerAspect"];

  it("accepts alliesShareTrait, copyLimits and a per-aspect off-aspect allowance", async () => {
    expect(messages(await withRules(rules, keys))).toBe("");
  });

  it("needs the manifest to declare them, so an app without them refuses the pack", async () => {
    const issues = messages(await withRules(rules));
    expect(issues).toContain("pack.json requires.dslFeatures: must list exactly");
    for (const key of keys) expect(issues).toContain(key);
  });

  it("rejects malformed copy limits, allies rule and per-aspect cap", async () => {
    const issues = messages(
      await withRules({
        alliesShareTrait: { includeIdentitySpecific: "yes" },
        copyLimits: [{ filter: {}, max: 0 }],
        offAspectAllowance: { maxCardsPerAspect: 0 },
      }),
    );
    expect(issues).toMatch(/copyLimits max must be a positive whole number/);
    expect(issues).toMatch(/copyLimits filter needs an anyAspect, a trait or a cardType/);
    expect(issues).toMatch(/alliesShareTrait must be an object/);
    expect(issues).toMatch(/maxCardsPerAspect must be a positive whole number/);
  });
});

describe("validatePack: includes (a box set's packs)", () => {
  it("accepts a list of other pack ids", async () => {
    expect(messages(await broken((p) => (p.manifest.includes = { packs: ["hero-a", "hero-b"] })))).toBe("");
  });

  it.each([
    [{ packs: [] }, "must be a non-empty list of pack ids"],
    [{ packs: ["Not An Id"] }, "must be a non-empty list of pack ids"],
    [["hero-a"], "must be a non-empty list of pack ids"],
    [{ packs: ["tiny-pack"] }, "a pack cannot include itself"],
    [{ packs: ["hero-a", "hero-a"] }, "lists a pack twice"],
  ])("refuses %j", async (includes, message) => {
    expect(messages(await broken((p) => (p.manifest.includes = includes)))).toBe(
      `pack.json includes.packs: ${message}`,
    );
  });

  it("refuses a pack requires.packs already names", async () => {
    const pack = await broken((p) => {
      p.manifest.requires.packs = ["scenario-a"];
      p.manifest.includes = { packs: ["scenario-a"] };
    });
    expect(messages(pack)).toContain("includes.packs: lists a pack that requires.packs already names");
  });
});
