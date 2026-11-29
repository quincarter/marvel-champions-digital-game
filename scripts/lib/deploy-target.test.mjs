import { strict as assert } from "node:assert";
import { test } from "node:test";
import { deployTarget, newestPassing, uploadDecision } from "./deploy-target.mjs";

/**
 * A model of one GitHub Actions concurrency group: one run at a time, and one pending slot that a newer arrival
 * takes over (the older pending run is dropped, as GitHub does). A run resolves its target when it starts, builds,
 * then decides at upload; a `redispatch` enqueues a fresh run, which resolves (and, for beta, checks) for itself.
 * `during` changes the world while a run builds. A run with no eligible target deploys nothing.
 */
function simulate(channel, script) {
  const world = { latestRelease: undefined, mainCommits: [] };
  const live = { ref: undefined };
  let pending = null;
  const log = [];
  const enqueue = (run) => {
    if (pending) log.push(`dropped ${pending.name}`);
    pending = run;
  };
  const runOne = (run, during = () => {}) => {
    const built = deployTarget({ channel, rollback: run.rollback ?? false, requested: run.ref }, world);
    if (built === null) {
      log.push(`${run.name}: nothing eligible`);
      return;
    }
    during();
    const decision = uploadDecision({ channel, rollback: run.rollback ?? false, built }, world);
    if (decision === "deploy") live.ref = built;
    else enqueue({ name: `${run.name}+redispatch`, ref: built });
    log.push(`${run.name}: built ${built}, ${decision}`);
  };
  script({ world, enqueue, runOne });
  while (pending) {
    const run = pending;
    pending = null;
    runOne(run);
  }
  return { live: live.ref, log };
}

/** Main's history, newest first, from `sha:gate` pairs. */
const main = (...pairs) =>
  pairs.map((pair) => {
    const [sha, gate] = pair.split(":");
    return { sha, gate };
  });

test("release: A running, B pending, an older rerun C replacing B: the live game still ends on B", () => {
  const { live, log } = simulate("release", ({ world, enqueue, runOne }) => {
    world.latestRelease = "v1.0.0";
    runOne({ name: "A", ref: "v1.0.0" }, () => {
      world.latestRelease = "v1.1.0";
      enqueue({ name: "B", ref: "v1.1.0" });
      enqueue({ name: "C", ref: "v0.9.0" });
    });
  });
  assert.equal(live, "v1.1.0");
  assert.ok(log.includes("dropped B"));
  assert.ok(log.some((line) => line.startsWith("A: built v1.0.0, redispatch")));
});

test("release: an older release published by hand, or a rerun, deploys the latest release, not its own tag", () => {
  const { live } = simulate("release", ({ world, runOne }) => {
    world.latestRelease = "v1.2.0";
    runOne({ name: "rerun", ref: "v1.0.0" });
  });
  assert.equal(live, "v1.2.0");
});

test("release: a rollback by hand deploys the tag it names", () => {
  const { live } = simulate("release", ({ world, runOne }) => {
    world.latestRelease = "v1.2.0";
    runOne({ name: "rollback", ref: "v1.1.0", rollback: true });
  });
  assert.equal(live, "v1.1.0");
});

test("beta: every commit passing deploys main's head", () => {
  const { live } = simulate("beta", ({ world, runOne }) => {
    world.mainCommits = main("ccc:success", "bbb:success", "aaa:success");
    runOne({ name: "A", ref: "aaa" });
  });
  assert.equal(live, "ccc");
});

test("beta: a newer commit whose tests are still running is passed over for the last passing one", () => {
  const { live } = simulate("beta", ({ world, runOne }) => {
    world.mainCommits = main("ccc:pending", "bbb:success", "aaa:success");
    runOne({ name: "A", ref: "aaa" });
  });
  assert.equal(live, "bbb");
});

test("beta: a newer commit whose tests failed is passed over too, and nothing passing deploys nothing", () => {
  assert.equal(newestPassing(main("ccc:failure", "bbb:pending", "aaa:success")), "aaa");
  const { live, log } = simulate("beta", ({ world, runOne }) => {
    world.mainCommits = main("bbb:failure", "aaa:pending");
    runOne({ name: "A", ref: "aaa" });
  });
  assert.equal(live, undefined);
  assert.ok(log.includes("A: nothing eligible"));
});

test("beta: a redispatched run checks the gate itself, and never deploys a commit that failed meanwhile", () => {
  const { live, log } = simulate("beta", ({ world, runOne }) => {
    world.mainCommits = main("aaa:success");
    // While A builds, bbb lands and passes, then ccc lands; A hands over to a fresh run.
    runOne({ name: "A", ref: "aaa" }, () => {
      world.mainCommits = main("ccc:pending", "bbb:success", "aaa:success");
    });
    // ccc fails before the fresh run starts: it must not reach beta.
    world.mainCommits = main("ccc:failure", "bbb:success", "aaa:success");
  });
  assert.equal(live, "bbb");
  assert.ok(log.some((line) => line.startsWith("A: built aaa, redispatch")));
  assert.ok(log.some((line) => line.startsWith("A+redispatch: built bbb, deploy")));
});

test("beta: A running, B pending, an older rerun C replacing B: the beta site still ends on B once it passes", () => {
  const { live, log } = simulate("beta", ({ world, enqueue, runOne }) => {
    world.mainCommits = main("aaa:success");
    runOne({ name: "A", ref: "aaa" }, () => {
      world.mainCommits = main("bbb:success", "aaa:success");
      enqueue({ name: "B", ref: "bbb" });
      enqueue({ name: "C", ref: "000" });
    });
  });
  assert.equal(live, "bbb");
  assert.ok(log.includes("dropped B"));
});

// The beta deploy runs when a CI run for a push to main ends, however it ends (game-deploy.yml's `workflow_run`), and
// CI's cancellation of an older run can't reach it. `ciEnds` is that event: one deploy run, reconciling for itself.

test("beta: A passes, B's push cancels A's CI run, B fails: A still deploys", () => {
  const { live } = simulate("beta", ({ world, runOne }) => {
    // A's tests passed; B landed and its CI cancelled A's run, which still ends and so starts a deploy.
    world.mainCommits = main("bbb:pending", "aaa:success");
    runOne({ name: "A's CI ended (cancelled)", ref: "aaa" });
    // B's tests fail; its CI run ends too, and its deploy reconciles to A again.
    world.mainCommits = main("bbb:failure", "aaa:success");
    runOne({ name: "B's CI ended (failed)", ref: "bbb" });
  });
  assert.equal(live, "aaa");
});

test("beta: a gate that completes late still deploys the newest commit once its CI run ends", () => {
  const { live, log } = simulate("beta", ({ world, runOne }) => {
    world.mainCommits = main("aaa:success");
    runOne({ name: "A's CI ended", ref: "aaa" });
    // B's tests finished before lint, so "Tests passed" was still pending while other jobs ran; a deploy started then
    // would pass B over. The deploy starts only when B's CI run has ended, with the gate final.
    world.mainCommits = main("bbb:pending", "aaa:success");
    world.mainCommits = main("bbb:success", "aaa:success");
    runOne({ name: "B's CI ended", ref: "bbb" });
  });
  assert.equal(live, "bbb");
  assert.ok(log.includes("B's CI ended: built bbb, deploy"));
});

test("a run whose target is still current deploys it", () => {
  assert.equal(
    uploadDecision({ channel: "release", rollback: false, built: "v1.0.0" }, { latestRelease: "v1.0.0" }),
    "deploy",
  );
  assert.equal(
    uploadDecision({ channel: "beta", rollback: false, built: "aaa" }, { mainCommits: main("aaa:success") }),
    "deploy",
  );
  assert.throws(() => deployTarget({ channel: "release", rollback: false }, {}), /no latest release/);
});
