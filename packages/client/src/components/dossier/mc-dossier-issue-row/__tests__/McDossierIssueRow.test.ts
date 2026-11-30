// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { issueRow } from "../../test-support.js";
import "../mc-dossier-issue-row.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-issue-row", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-issue-row", { model: issueRow });
    const words = wordsOf(el);
    expect(words).toContain("#1 · CROSSBONES");
    expect(words).toContain("CROSSBONES");
    expect(words).toContain("Won · 3 delay");
  });
});
