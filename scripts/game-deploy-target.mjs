// game-deploy.yml's two decisions (the rule is scripts/lib/deploy-target.mjs), reading GitHub through `gh`:
//   node scripts/game-deploy-target.mjs target   -> prints `ref=<what to build>`, or `ref=` when nothing is eligible
//   node scripts/game-deploy-target.mjs upload   -> prints `decision=deploy` or `decision=redispatch`
// From the environment: CHANNEL (release|beta), ROLLBACK ("true" for a rollback by hand), REF (the tag a rollback
// names), BUILT (upload: the ref that was built), GITHUB_REPOSITORY, GH_TOKEN.
import { execFileSync } from "node:child_process";
import { BETA_GATE, deployTarget, uploadDecision } from "./lib/deploy-target.mjs";

const repo = process.env.GITHUB_REPOSITORY;
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const channel = process.env.CHANNEL;
const rollback = process.env.ROLLBACK === "true";
/** How far back on main beta looks for a commit whose tests passed. */
const BETA_LOOKBACK = 30;

/** The BETA_GATE check's state on `sha`: "success", "failure" (any other finished result) or "pending". */
function gateOf(sha) {
  const runs = JSON.parse(
    gh("api", `repos/${repo}/commits/${sha}/check-runs?check_name=${encodeURIComponent(BETA_GATE)}&filter=latest`),
  ).check_runs;
  if (runs.length === 0 || runs.some((run) => run.status !== "completed")) return "pending";
  return runs.every((run) => run.conclusion === "success") ? "success" : "failure";
}

function world() {
  if (channel !== "beta") return { latestRelease: gh("api", `repos/${repo}/releases/latest`, "--jq", ".tag_name") };
  const shas = gh("api", `repos/${repo}/commits?sha=main&per_page=${BETA_LOOKBACK}`, "--jq", ".[].sha").split("\n");
  // Newest first, stopping at the first commit that passed: nothing older is ever the target.
  const mainCommits = [];
  for (const sha of shas.filter(Boolean)) {
    const gate = gateOf(sha);
    mainCommits.push({ sha, gate });
    if (gate === "success") break;
  }
  for (const { sha, gate } of mainCommits) console.error(`${sha.slice(0, 7)}: ${BETA_GATE} ${gate}`);
  return { mainCommits };
}

const step = process.argv[2];
if (step === "target") {
  console.log(`ref=${deployTarget({ channel, rollback, requested: process.env.REF }, world()) ?? ""}`);
} else if (step === "upload") {
  console.log(`decision=${uploadDecision({ channel, rollback, built: process.env.BUILT }, world())}`);
} else {
  throw new Error("usage: game-deploy-target.mjs target|upload");
}
