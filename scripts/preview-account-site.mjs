#!/usr/bin/env node
// A pull request's app build talks to the staging sync Worker, so its sign-in (issue #1482) has to happen on that pull
// request's own website (its Netlify preview, netlify-deploy.yml), not on the released game. Run in the workflow before
// the app is built, with the pull request's number in PR:
//  - sets VITE_ACCOUNT_SITE_URL for the steps after it (sync/account/accounts-offered.ts);
//  - lets the desktop shell open that one site (src-tauri/capabilities/ is read whole at build time). The file is
//    git-ignored and never made for a release, whose list stays capabilities/default.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The Netlify preview's address (its `--alias pr-<number>`), or null for anything that is not a number. */
export const previewSiteOf = (pr) =>
  /^[1-9]\d*$/.test(String(pr ?? "")) ? `https://pr-${pr}--marvel-champions-digital-game.netlify.app/` : null;

export const previewCapabilityOf = (site) => ({
  identifier: "preview-account-site",
  description: "A pull request's build only: opens its own preview site to sign in (scripts/preview-account-site.mjs).",
  windows: ["main"],
  permissions: [{ identifier: "opener:allow-open-url", allow: [{ url: `${site}*` }] }],
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = previewSiteOf(process.env.PR);
  if (!site || !process.env.GITHUB_ENV) {
    console.error("[preview-account-site] Needs PR (a pull request number) and GITHUB_ENV.");
    process.exit(1);
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const file = path.join(root, "packages/client/src-tauri/capabilities/preview-account-site.json");
  fs.writeFileSync(file, `${JSON.stringify(previewCapabilityOf(site), null, 2)}\n`);
  fs.appendFileSync(process.env.GITHUB_ENV, `VITE_ACCOUNT_SITE_URL=${site}\n`);
  console.log(`[preview-account-site] The app signs in on ${site}`);
}
