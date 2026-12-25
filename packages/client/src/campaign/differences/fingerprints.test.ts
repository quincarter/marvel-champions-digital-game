/**
 * The "What's different in this mission" points (#1681) restate cards, so each card a point lists is fingerprinted here:
 * its text and printed numbers, in `fingerprints/<campaignId>.json`. A changed card (an errata, a data fix) fails this
 * test until the points that mention it have been read again and the file refreshed:
 *
 *   UPDATE_CARD_FINGERPRINTS=1 pnpm --filter @mc/client exec vitest run src/campaign/differences/fingerprints.test.ts
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { POOL_CARDS } from "../../content/pool-cards.js";
import { MISSION_DIFFERENCES } from "./index.js";

const REFRESH =
  "UPDATE_CARD_FINGERPRINTS=1 pnpm --filter @mc/client exec vitest run src/campaign/differences/fingerprints.test.ts";
/** What a card's data holds that no point can restate. */
const NOT_RULES = new Set(["image", "images", "flavor", "collectorNumber", "artist"]);

/** The card's rules data in a stable order; a text with a printed and a current wording counts by the current one. */
function rulesOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(rulesOf);
  if (value === null || typeof value !== "object") return value;
  const fields = value as Record<string, unknown>;
  if (typeof fields.current === "string" && "printed" in fields) return fields.current;
  return Object.keys(fields)
    .filter((key) => !NOT_RULES.has(key))
    .sort()
    .map((key) => [key, rulesOf(fields[key])]);
}

/** FNV-1a, 32 bits: enough to notice a change. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
  return (value >>> 0).toString(16).padStart(8, "0");
}

const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
/** A listed side stands for the whole card: `16182a` brings `16182b`, where the pool has it as a card of its own. */
const sidesOf = (id: string): string[] => {
  const other = id.endsWith("a") ? `${id.slice(0, -1)}b` : id.endsWith("b") ? `${id.slice(0, -1)}a` : id;
  return [...new Set([id, other])].filter((side) => side === id || cards.has(side));
};
const fileOf = (campaignId: string): string =>
  fileURLToPath(new URL(`./fingerprints/${campaignId}.json`, import.meta.url));

describe("the cards the mission's points restate", () => {
  for (const [campaignId, byNode] of Object.entries(MISSION_DIFFERENCES)) {
    it(`${campaignId}: are as they were when the points were written`, () => {
      const points = Object.values(byNode).flat();
      const ids = [...new Set(points.flatMap((point) => (point.cards ?? []).flatMap(sidesOf)))].sort();
      const now = Object.fromEntries(ids.map((id) => [id, hash(JSON.stringify(rulesOf(cards.get(id))))]));
      const file = fileOf(campaignId);
      if (process.env.UPDATE_CARD_FINGERPRINTS) {
        if (ids.length === 0) rmSync(file, { force: true });
        else {
          mkdirSync(fileURLToPath(new URL("./fingerprints/", import.meta.url)), { recursive: true });
          writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
        }
      }
      const kept = (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}) as Record<string, string>;
      const changed = [...new Set([...ids, ...Object.keys(kept)])]
        .filter((id) => now[id] !== kept[id])
        .map((id) => {
          const mentions = points
            .filter((point) => point.cards?.some((card) => sidesOf(card).includes(id)))
            .map((point) => point.id);
          return `${id} ${cards.get(id)?.name ?? "(not in the pool)"}: points ${mentions.join(", ") || "(none now)"}`;
        });
      expect(
        changed,
        `These cards changed. Read their points again in ${campaignId}.ts, then refresh: ${REFRESH}`,
      ).toEqual([]);
    });
  }
});
