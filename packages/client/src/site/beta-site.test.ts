import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { GAME_URL } from "./site-urls.js";

/**
 * The beta site's address is set once, as the `beta` environment's custom domain in wrangler.game.jsonc
 * (CONTRIBUTING.md, "Deploy channels"). The sync Worker only answers origins in its `ALLOWED_ORIGINS`, so the beta
 * site's rooms, replays and sync work only while that list names the same address.
 */
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");

/** The `"pattern"` of each route in a block of the game's Worker config. */
const patternsOf = (block: string): string[] =>
  [...block.matchAll(/"pattern":\s*"([^"]+)"/g)].map((match) => match[1]!);

function gameConfig(): { live: string[]; beta: string[] } {
  const config = read("../../wrangler.game.jsonc");
  const at = config.indexOf('"beta": {');
  expect(at).toBeGreaterThan(0);
  return { live: patternsOf(config.slice(0, at)), beta: patternsOf(config.slice(at)) };
}

/** The sync Worker's `ALLOWED_ORIGINS` entries: production's (the first list) and staging's (the second). */
function allowedOrigins(): { production: string[]; staging: string[] } {
  const lists = [...read("../../../sync-worker/wrangler.jsonc").matchAll(/"ALLOWED_ORIGINS":\s*"([^"]*)"/g)].map(
    (match) => match[1]!.split(",").map((entry) => entry.trim()),
  );
  expect(lists).toHaveLength(2);
  return { production: lists[0]!, staging: lists[1]! };
}

describe("the beta site", () => {
  test("has its own custom domain, apart from the live game's", () => {
    const { live, beta } = gameConfig();
    expect(beta).toEqual(["beta.champions-digital-game.com"]);
    expect(live).toEqual([new URL(GAME_URL).host]);
  });

  test("is an origin the production sync Worker answers, as the live game is, and not one staging does", () => {
    const { beta } = gameConfig();
    const { production, staging } = allowedOrigins();
    expect(production).toContain(`https://${beta[0]}`);
    expect(production).toContain(GAME_URL.replace(/\/$/, ""));
    expect(staging).not.toContain(`https://${beta[0]}`);
  });
});
