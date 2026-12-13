import assert from "node:assert/strict";
import { test } from "node:test";
import { previewCapabilityOf, previewSiteOf } from "./preview-account-site.mjs";

test("a pull request's app signs in on that pull request's preview", () => {
  assert.equal(previewSiteOf("1483"), "https://pr-1483--marvel-champions-digital-game.netlify.app/");
});

test("anything but a pull request number is refused", () => {
  for (const bad of ["", undefined, "0", "12/../x", "12 ", "main"]) assert.equal(previewSiteOf(bad), null);
});

test("the desktop shell may open that one site and nothing else", () => {
  const site = previewSiteOf("7");
  assert.deepEqual(previewCapabilityOf(site).permissions, [
    { identifier: "opener:allow-open-url", allow: [{ url: `${site}*` }] },
  ]);
});
