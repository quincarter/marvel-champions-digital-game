// What a run of game-deploy.yml builds and whether it uploads (CONTRIBUTING.md, "Deploy channels").
//
// Each run reconciles to the desired state instead of deploying whatever it was started for. GitHub keeps one pending
// run per concurrency group and drops an older pending one when another arrives, so a run can't count on the run it
// displaced: an older rerun can take the place of a newer release's pending deploy. So every run resolves its target
// when it starts (the release channel: GitHub's latest release; beta: main's head), builds that, and checks again
// just before the upload. If the target moved during the build, it doesn't skip and hope: it starts a fresh run
// (`redispatch`), which resolves the newer target in turn. Whatever the order of triggers, reruns and drops, the last
// run to finish has deployed the current target, or started a run that will. Only a run by hand with `rollback` names
// its own release tag, and deploys it as asked.

/**
 * The ref a run builds: for `release`, GitHub's latest release tag (or, on a rollback, the tag it was given); for
 * `beta`, main's head commit. `world` is what GitHub says now: `{ latestRelease, mainHead }`.
 */
export function deployTarget({ channel, rollback, requested }, world) {
  if (channel === "beta") return world.mainHead;
  if (channel !== "release") throw new Error(`unknown channel ${channel}`);
  if (rollback) return requested;
  if (!world.latestRelease) throw new Error("GitHub names no latest release");
  return world.latestRelease;
}

/**
 * Just before the upload: `deploy` when what was built is still the target, else `redispatch` (start a fresh run,
 * which builds the newer target). A rollback always deploys what it was asked for.
 */
export function uploadDecision({ channel, rollback, built }, world) {
  if (channel === "release" && rollback) return "deploy";
  return deployTarget({ channel, rollback: false, requested: built }, world) === built ? "deploy" : "redispatch";
}
