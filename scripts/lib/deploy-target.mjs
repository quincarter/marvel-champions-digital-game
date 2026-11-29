// What a run of game-deploy.yml builds and whether it uploads (CONTRIBUTING.md, "Deploy channels").
//
// Each run reconciles to the desired state instead of deploying whatever it was started for. GitHub keeps one pending
// run per concurrency group and drops an older pending one when another arrives, so a run can't count on the run it
// displaced: an older rerun can take the place of a newer deploy's pending run. So every run resolves its target when
// it starts, builds that, and checks again just before the upload. If the target moved during the build, it doesn't
// skip and hope: it starts a fresh run (`redispatch`), which resolves the newer target in turn. Whatever the order of
// triggers, reruns and drops, the last run to finish has deployed the current target, or started a run that will.
//
// The targets:
//  - release: GitHub's latest release tag. A release is cut from a main commit that passed CI (release-on-merge.yml's
//    own checks and tests gate the cut), so the tag needs no check here. Only a run by hand with `rollback` names its
//    own tag, and deploys it as asked.
//  - beta: the newest commit on main whose CI "Tests passed" check succeeded (BETA_GATE), never just main's head: a
//    newer commit whose tests are still running or failed is passed over for the newest passing one before it. Every
//    run checks this for itself, a fresh run started by `redispatch` included, so none relies on its caller's `needs`.

/** The check a main commit must have passed to go to the beta site: netlify-deploy.yml's "Tests passed" job. */
export const BETA_GATE = "Tests passed";

/**
 * The newest eligible commit of `commits` (main's history, newest first, each `{ sha, gate }` with `gate` the
 * BETA_GATE check's state: "success", "pending" or "failure"), or null when none in it passed.
 */
export function newestPassing(commits) {
  return commits.find((commit) => commit.gate === "success")?.sha ?? null;
}

/**
 * The ref a run builds, or null when there is nothing eligible to deploy. `world` is what GitHub says now:
 * `{ latestRelease }` for the release channel, `{ mainCommits }` (newest first, as `newestPassing` takes) for beta.
 */
export function deployTarget({ channel, rollback, requested }, world) {
  if (channel === "beta") return newestPassing(world.mainCommits);
  if (channel !== "release") throw new Error(`unknown channel ${channel}`);
  if (rollback) return requested;
  if (!world.latestRelease) throw new Error("GitHub names no latest release");
  return world.latestRelease;
}

/**
 * Just before the upload: `deploy` when what was built is still the target, else `redispatch` (start a fresh run,
 * which resolves the newer target, and checks it, for itself). A rollback always deploys what it was asked for.
 */
export function uploadDecision({ channel, rollback, built }, world) {
  if (channel === "release" && rollback) return "deploy";
  const target = deployTarget({ channel, rollback: false, requested: built }, world);
  return target === built ? "deploy" : "redispatch";
}
