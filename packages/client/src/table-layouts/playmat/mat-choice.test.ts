import { describe, expect, it } from "vitest";
import { NO_EXTRAS_PROGRESS } from "../../progression/extras.js";
import type { TableCharacter } from "../table-layout.js";
import type { MatArtSources } from "./mat-art.js";
import { chosenMat, ownCrop, type MatChoice } from "./mat-choice.js";
import { DEFAULT_MAT_OPTIONS, type MatOptions } from "./mat-options.js";

const sources: MatArtSources = {
  hero: (cardId) => ({ key: `hero:${cardId}`, url: `/art/${cardId}.jpg` }),
  villain: () => null,
};
const ironMan: TableCharacter = { cardId: "01029a", scan: null, scenarioId: null };
const spiderMan: TableCharacter = { cardId: "01001a", scan: null, scenarioId: null };
const fit = { focus: { x: 0.5, y: 0.35 }, zoom: 1, darken: 0 };
const own = { url: "blob:own", version: 7, width: 800, height: 600, fit };

const choice = (options: Partial<MatOptions>, more: Partial<MatChoice> = {}): MatChoice => ({
  options: { ...DEFAULT_MAT_OPTIONS, match: false, ...options },
  who: { progress: NO_EXTRAS_PROGRESS, everything: false },
  own: null,
  ...more,
});
const shown = (character: TableCharacter, made: MatChoice) => chosenMat("hero", character, made, sources);

describe("which mat a table shows", () => {
  it("matches the hero whether or not that hero's mat is open", () => {
    const mat = shown(ironMan, choice({ match: true, heroMat: "quiet" }));
    expect(mat.id).toBe("hero:hero:01029a");
    expect(mat.motif).toBe("hex");
  });

  it("puts an open mat under another hero, and falls back quietly from a locked one", () => {
    expect(shown(ironMan, choice({ heroMat: "web-slinger" })).id).toBe("hero:hero:01001a");
    expect(shown(spiderMan, choice({ heroMat: "hex-plate" })).id).toBe("hero:hero:01001a");
    const all = choice({ heroMat: "hex-plate" }, { who: { progress: NO_EXTRAS_PROGRESS, everything: true } });
    expect(shown(spiderMan, all)).toMatchObject({ kind: "named", id: "hero:hero:01029a" });
  });

  it("matches the hero with no picture of the player's own, and waits bare while one is read", () => {
    expect(shown(ironMan, choice({ heroMat: "own" })).kind).toBe("character");
    expect(shown(ironMan, choice({ heroMat: "own" }, { own: "loading" })).picture).toBeNull();
    expect(shown(ironMan, choice({ heroMat: "own" }, { own })).picture?.url).toBe("blob:own");
  });

  it("prints anew when the picture, its crop, its shade or the strength changes, as one subject", () => {
    const made = (patch: Partial<typeof own> = {}, strength = 0.7) => {
      const mat = shown(ironMan, choice({ heroMat: "own", strength }, { own: { ...own, ...patch } }));
      // What `drawMat` caches a print under.
      return { look: `${mat.id}|${mat.strength}`, subject: mat.subject };
    };
    const changed = [
      made(),
      made({}, 0.3),
      made({ fit: { ...fit, zoom: 2 } }),
      made({ fit: { ...fit, darken: 0.5 } }),
      made({ fit: { ...fit, focus: { x: 0.1, y: 0.35 } } }),
    ];
    expect(new Set(changed.map((m) => m.look)).size).toBe(changed.length);
    expect(new Set(changed.map((m) => m.subject)).size).toBe(1);
    expect(made({ version: 8 }).subject).not.toBe(changed[0]!.subject);
  });

  it("keeps a zoomed crop inside the picture, with the focus where it was", () => {
    const { crop, focus } = ownCrop({ focus: { x: 1, y: 0 }, zoom: 4, darken: 0 });
    expect(crop).toEqual({ x: 0.75, y: 0, width: 0.25, height: 0.25 });
    expect(focus).toEqual({ x: 1, y: 0 });
  });
});
