// game-deploy.yml's two decisions (the rule is scripts/lib/deploy-target.mjs), reading GitHub through `gh`:
//   node scripts/game-deploy-target.mjs target   -> prints `ref=<what to build>`
//   node scripts/game-deploy-target.mjs upload   -> prints `decision=deploy` or `decision=redispatch`
// From the environment: CHANNEL (release|beta), ROLLBACK ("true" for a rollback by hand), REF (the tag a rollback
// names), BUILT (upload: the ref that was built), GITHUB_REPOSITORY, GH_TOKEN.
import { execFileSync } from "node:child_process";
import { deployTarget, uploadDecision } from "./lib/deploy-target.mjs";

const repo = process.env.GITHUB_REPOSITORY;
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const channel = process.env.CHANNEL;
const rollback = process.env.ROLLBACK === "true";

function world() {
  return channel === "beta"
    ? { mainHead: gh("api", `repos/${repo}/commits/main`, "--jq", ".sha") }
    : { latestRelease: gh("api", `repos/${repo}/releases/latest`, "--jq", ".tag_name") };
}

const step = process.argv[2];
if (step === "target") {
  console.log(`ref=${deployTarget({ channel, rollback, requested: process.env.REF }, world())}`);
} else if (step === "upload") {
  console.log(`decision=${uploadDecision({ channel, rollback, built: process.env.BUILT }, world())}`);
} else {
  throw new Error("usage: game-deploy-target.mjs target|upload");
}
