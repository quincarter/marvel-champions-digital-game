import { describe, expect, it } from "vitest";
import { seedMojoComposed, type MojoRunStop } from "../../campaign/dev-fixtures.js";
import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { battlesOf, find, heroForm, reveal } from "../battle-story-testing.js";
import { loadCardText } from "../card-text.js";
import { shownClock } from "./step.js";
import { onMojoTv, showOnAir, showStarted, television, TITLE_MS, heroName, titleCardText } from "./title-card.js";

const { battle } = battlesOf<MojoRunStop>("mojo", seedMojoComposed);

describe("tonight's title card", () => {
  it("is Mojo Mania's three scenarios", () => {
    expect(["magog", "spiral", "mojo"].map(onMojoTv)).toEqual([true, true, true]);
    expect(onMojoTv("rhino")).toBe(false);
    expect(onMojoTv(undefined)).toBe(false);
  });

  it("comes up when a new show is revealed over the one on the air, and only then", async () => {
    const before = heroForm(await battle("afterIssue1"));
    expect(showOnAir(before)).toEqual({ instanceId: find(before, "39053").instanceId, genre: "sciFi" });
    const after = reveal(before, "39041").state;
    const fantasy = { instanceId: find(after, "39041").instanceId, genre: "fantasy" };
    expect(showStarted(before, after)).toEqual(fantasy);
    expect(showOnAir(after)).toEqual(fantasy);
    expect(showStarted(after, after)).toBeNull();
  }, 60_000);

  it("names the show and stars the heroes, in the player's language", async () => {
    const game = await battle("afterIssue1");
    const show = showOnAir(game)!;
    useEnglish();
    const english = titleCardText(game, show);
    expect(english.title).toBe("Mojo Runner");
    expect(english.kicker).toBe("Tonight on MojoTV · Sci-fi");
    expect(game.players).toHaveLength(2);
    expect(english.starring).toMatch(/^Starring .+ and .+$/);
    await loadCardText("es");
    useSpanish();
    const spanish = titleCardText(game, show);
    useEnglish();
    expect(spanish.title).not.toBe(english.title);
    expect(spanish.kicker).toBe("Esta noche en MojoTV · Ciencia Ficción");
    expect(spanish.starring).toBe("Con Gambito y Pícara");
  }, 60_000);

  it("starts only when it may, and then runs exactly while it is drawn", () => {
    expect(shownClock(0, 16, { mayStart: false, drawn: true })).toBe(0);
    expect(shownClock(0, 16, { mayStart: true, drawn: false })).toBe(16);
    // Behind the removed-card strip: started, not drawn, not spent.
    expect(shownClock(500, 16, { mayStart: true, drawn: false })).toBe(500);
    // The player picking a target: nothing new may start, but what is drawn runs on.
    expect(shownClock(500, 16, { mayStart: false, drawn: true })).toBe(516);
  });

  it("warms up without ever going dark, closes to a line, and holds still under reduced motion", () => {
    expect(television(0, false).height).toBeLessThan(0.1);
    expect(television(TITLE_MS / 2, false)).toEqual({ height: 1, alpha: 1 });
    expect(television(TITLE_MS, false).height).toBeLessThan(0.1);
    for (let at = 0; at <= TITLE_MS; at += 10) expect(television(at, false).alpha).toBeGreaterThan(0.5);
    expect(television(0, true)).toEqual({ height: 1, alpha: 1 });
  });

  it("names a hero as the player's language prints it, for the flower's labels too", async () => {
    const game = await battle("afterIssue1");
    await loadCardText("es");
    const names = () => game.players.map((seat) => heroName(game, seat.playerId));
    useEnglish();
    expect(names()).toEqual(["Gambit", "Rogue"]);
    useSpanish();
    expect(names()).toEqual(["Gambito", "Pícara"]);
    useEnglish();
  }, 60_000);
});
