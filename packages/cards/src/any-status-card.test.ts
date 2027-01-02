/**
 * Official cards that say "a status card" and offer the three printed types by name also work on the preview ones a
 * pack can bring (weakened, empowered; issue #1827), and say nothing of them in a game without them
 * (`previewStatusOptions`).
 */
import type { EffectSpec } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { PLAYABLE_DEPS } from "./index.js";

type Option = Extract<EffectSpec, { kind: "chooseOne" }>["options"][number];

/** The status types a `chooseOne` offers to take away, by ability id: each option's first removal or replacement. */
function takenByChoice(): Map<string, { readonly status: string; readonly option: Option }[]> {
  const found = new Map<string, { status: string; option: Option }[]>();
  const removes = (value: unknown): string | undefined => {
    if (value === null || typeof value !== "object") return undefined;
    const effect = value as { kind?: unknown; status?: unknown; replacing?: unknown };
    if (effect.kind === "removeStatus") return String(effect.status);
    if (effect.kind === "giveStatus" && typeof effect.replacing === "string") return effect.replacing;
    return Object.values(value)
      .map(removes)
      .find((status) => status !== undefined);
  };
  const walk = (id: string, value: unknown): void => {
    if (value === null || typeof value !== "object") return;
    const effect = value as { kind?: unknown; options?: unknown };
    if (effect.kind === "chooseOne") {
      const offered = (effect.options as readonly Option[]).flatMap((option) => {
        const status = removes(option.effects);
        return status === undefined ? [] : [{ status, option }];
      });
      if (new Set(offered.map(({ status }) => status)).size > 2) found.set(id, offered);
    }
    Object.values(value).forEach((child) => walk(id, child));
  };
  for (const [id, definition] of Object.entries(PLAYABLE_DEPS.abilities)) walk(id, definition);
  return found;
}

describe("official cards that take 'a status card' (#1827)", () => {
  const cards = takenByChoice();

  it("are the ones known here", () => {
    expect([...cards.keys()].sort()).toEqual([
      "09019.the-night-nurse-action",
      "09035.vapors-of-valtorr-special",
      "16155.creative-solution-action",
      "21031b.adam-warlock-action",
      "25024.godlike-stamina-action",
      "49021.white-queen-response",
      "52017.dr-sinclair-action",
      "56044.the-night-nurse-action",
      "58024.jarvis-response",
      "60016.sister-maggie-response",
      "64017.the-night-nurse-action",
    ]);
  });

  it.each([...cards])("%s offers every type, the preview ones unlisted until they can be chosen", (_id, offered) => {
    expect(offered.map(({ status }) => status).sort()).toEqual([
      "confused",
      "empowered",
      "stunned",
      "tough",
      "weakened",
    ]);
    for (const { status, option } of offered)
      expect(option.unlisted, status).toBe(status === "weakened" || status === "empowered" ? true : undefined);
  });
});
