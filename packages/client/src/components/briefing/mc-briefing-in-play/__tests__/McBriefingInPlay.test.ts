// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount } from "../../test-support.js";
import "../mc-briefing-in-play.js";

afterEach(() => document.body.replaceChildren());

const stage = (stageIndex: number) => ({ kind: "mainSchemeStage", stageIndex, side: "B" }) as const;
const card = (cardId: string, stageIndex: number) => ({
  cardId,
  name: cardId,
  picture: { src: `${cardId}-${stageIndex}.png` },
  wide: true,
  face: stage(stageIndex),
});

describe("mc-briefing-in-play", () => {
  it("draws nothing with no cards", async () => {
    const el = await mount("mc-briefing-in-play", { cards: [] });
    expect(find(el, "h3")).toBeNull();
  });

  it("shows one card at two stages as two cards, each opening its own face", async () => {
    const el = await mount("mc-briefing-in-play", { cards: [card("27110", 0), card("27110", 2)] });
    const thumbs = [...el.shadowRoot!.querySelectorAll("mc-briefing-card-thumb")] as unknown as {
      stop: string;
      card: { face: unknown };
    }[];
    expect(thumbs.map((thumb) => thumb.stop)).toEqual(["in-play:27110", "in-play:27110:2"]);
    expect(thumbs[1]!.card.face).toEqual(stage(2));
  });
});
