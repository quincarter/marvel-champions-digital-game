// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { wallets } from "../../test-support.js";
import "../mc-dossier-wallets.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-wallets", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-wallets", { model: wallets });
    const words = wordsOf(el);
    expect(words).toContain("GROOT · SEAT #1");
    expect(words).toContain("6U");
    expect(words).toContain("I am Groot");
  });
});
