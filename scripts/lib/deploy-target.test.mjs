import { strict as assert } from "node:assert";
import { test } from "node:test";
import { deployTarget, uploadDecision } from "./deploy-target.mjs";

/**
 * A model of one GitHub Actions concurrency group: one run at a time, and one pending slot that a newer arrival
 * takes over (the older pending run is dropped, as GitHub does). A run resolves its target when it starts, builds,
 * then decides at upload; a `redispatch` enqueues a fresh run. `events` happen between steps.
 */
function simulate(channel, script) {
  const world = { latestRelease: undefined, mainHead: undefined };
  const live = { ref: undefined };
  let pending = null;
  const log = [];
  const enqueue = (run) => {
    if (pending) log.push(`dropped ${pending.name}`);
    pending = run;
  };
  const runOne = (run, during = () => {}) => {
    const built = deployTarget({ channel, rollback: run.rollback ?? false, requested: run.ref }, world);
    during();
    const decision = uploadDecision({ channel, rollback: run.rollback ?? false, built }, world);
    if (decision === "deploy") live.ref = built;
    else enqueue({ name: `${run.name}+redispatch`, ref: built });
    log.push(`${run.name}: built ${built}, ${decision}`);
  };
  script({ world, enqueue, runOne, next: () => ((pending = null), pending) });
  // Drain whatever is still queued.
  while (pending) {
    const run = pending;
    pending = null;
    runOne(run);
  }
  return { live: live.ref, log };
}

test("A running, B pending, an older rerun C replacing B: the live game still ends on B", () => {
  const { live, log } = simulate("release", ({ world, enqueue, runOne }) => {
    world.latestRelease = "v1.0.0";
    // A (v1.0.0) runs; during its build v1.1.0 (B) is published and queues; then a rerun of v0.9.0 (C) drops B.
    runOne({ name: "A", ref: "v1.0.0" }, () => {
      world.latestRelease = "v1.1.0";
      enqueue({ name: "B", ref: "v1.1.0" });
      enqueue({ name: "C", ref: "v0.9.0" });
    });
  });
  assert.equal(live, "v1.1.0");
  assert.ok(log.includes("dropped B"));
  // A saw the newer release at upload and handed over rather than skipping.
  assert.ok(log.some((line) => line.startsWith("A: built v1.0.0, redispatch")));
});

test("an older release published by hand, or a rerun, deploys the latest release, not its own tag", () => {
  const { live } = simulate("release", ({ world, runOne }) => {
    world.latestRelease = "v1.2.0";
    runOne({ name: "rerun", ref: "v1.0.0" });
  });
  assert.equal(live, "v1.2.0");
});

test("a rollback by hand deploys the tag it names", () => {
  const { live } = simulate("release", ({ world, runOne }) => {
    world.latestRelease = "v1.2.0";
    runOne({ name: "rollback", ref: "v1.1.0", rollback: true });
  });
  assert.equal(live, "v1.1.0");
});

test("beta: A running, B pending, an older rerun C replacing B: the beta site still ends on main's head", () => {
  const { live, log } = simulate("beta", ({ world, enqueue, runOne }) => {
    world.mainHead = "aaa";
    runOne({ name: "A", ref: "aaa" }, () => {
      world.mainHead = "bbb";
      enqueue({ name: "B", ref: "bbb" });
      enqueue({ name: "C", ref: "000" });
    });
  });
  assert.equal(live, "bbb");
  assert.ok(log.includes("dropped B"));
});

test("a run whose target is still current deploys it", () => {
  assert.equal(
    uploadDecision({ channel: "release", rollback: false, built: "v1.0.0" }, { latestRelease: "v1.0.0" }),
    "deploy",
  );
  assert.equal(uploadDecision({ channel: "beta", rollback: false, built: "aaa" }, { mainHead: "aaa" }), "deploy");
  assert.equal(uploadDecision({ channel: "beta", rollback: false, built: "aaa" }, { mainHead: "bbb" }), "redispatch");
  assert.throws(() => deployTarget({ channel: "release", rollback: false }, {}), /no latest release/);
});
