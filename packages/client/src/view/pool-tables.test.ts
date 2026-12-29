import { beforeEach, describe, expect, it } from "vitest";
import { resetV2TextForTest } from "../art/v2-text.js";
import type { PoolArgs, PoolOpName } from "./pool-protocol.js";
import { tablesFor } from "./pool-tables.js";

const asking = (field: "text" | "type", value: string) =>
  ({ filter: { lang: "en", clauses: [{ field, op: ":", values: [value] }] } }) as unknown as PoolArgs<PoolOpName>;

beforeEach(() => resetV2TextForTest());

describe("the tables an English question waits for", () => {
  it("is the V2 wording for one on rules text, once, and nothing for any other", async () => {
    expect(tablesFor(asking("type", "ally"))).toBeNull();
    expect(await tablesFor(asking("text", "toughen"))).toBe(true);
    expect(tablesFor(asking("text", "toughen"))).toBeNull();
  });
});
