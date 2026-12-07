import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { affectedBy, everything } from "./test-plan.mjs";

const ALL = everything().projects;
const projects = (...paths) => affectedBy(paths).projects;

describe("affectedBy: files outside packages/", () => {
  it("runs no unit tests for docs, .claude/, root or .github Markdown and unreleased fragments", () => {
    for (const path of [
      "docs/phase7-wave9.md",
      "docs/guided-mode.md",
      ".claude/agents/lit-expert.md",
      ".claude/skills/release-announcement/SKILL.md",
      "README.md",
      "CLAUDE.md",
      ".github/pull_request_template.md",
      ".github/ISSUE_TEMPLATE/bug.md",
      ".changes/unreleased/Changed-20261207-151011.yaml",
    ])
      assert.deepEqual(projects(path), [], path);
  });

  it("runs the client's tests for the docs the client's tests read", () => {
    for (const path of [
      "docs/rules/mc_rulesreference_v18_compressed.md",
      "docs/rules/mc_rulesreference_v18_compressed.pdf",
      "docs/rulings/marvel-champions-rulings-post-rrg-1-7.md",
      "docs/releases/history.json",
      "docs/releases/es/v1.4.1.md",
      "docs/screenshots/releases/v1.4.1/release-notes-header.md",
      "docs/progression.md",
      ".changes/v1.4.1.md",
    ])
      assert.deepEqual(projects(path), ["client"], path);
  });

  it("runs everything for the campaign rulebooks, a workflow, the lockfile and Markdown a test reads", () => {
    for (const path of [
      "docs/campaign-modes/markdown/mc50_agents_of_shield.md",
      ".github/workflows/tests.yml",
      "pnpm-lock.yaml",
      "art/campaigns/trors/rulebook/SOURCE.md",
    ])
      assert.deepEqual(projects(path), ALL, path);
  });

  it("keeps a skipped doc from hiding a package change beside it", () => {
    assert.deepEqual(projects("docs/phase7-wave9.md", "packages/engine/src/x.ts"), [
      "engine",
      "cards",
      "client",
      "mod-sdk",
    ]);
  });
});

// Every `docs/` path the packages' code names (a glob, a URL, a file read) must run some tests when it changes, so a new
// test that reads docs can't silently fall into the "affects nothing" rule.
describe("affectedBy: docs the packages read", () => {
  const DOC_PATH = /\.\.\/(docs\/[A-Za-z0-9_./*-]+)/g;
  // Native shells, static files and build output hold no test code.
  const SKIP = new Set(["node_modules", "dist", "android", "ios", "src-tauri", "public", "resources"]);
  function* sources(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) yield* sources(path);
      else if (/\.(ts|mts|mjs)$/.test(entry.name)) yield path;
    }
  }

  it("runs some tests for every one of them", () => {
    const found = new Set();
    for (const file of sources("packages")) {
      const text = readFileSync(file, "utf8");
      if (!text.includes("../docs/")) continue;
      for (const match of text.matchAll(DOC_PATH)) found.add(match[1].replace(/\*.*$/, "x"));
    }
    assert.ok(found.size > 0, "found no docs paths in packages/");
    for (const path of found) assert.notDeepEqual(projects(path), [], `${path} is read by a package but runs no tests`);
  });
});

describe("ci-test-plan.mjs", () => {
  const plan = (lines) => {
    const dir = mkdtempSync(join(tmpdir(), "mc-test-plan-"));
    const file = join(dir, "changed.txt");
    writeFileSync(file, lines.join("\n"));
    return JSON.parse(execFileSync(process.execPath, ["scripts/ci-test-plan.mjs", file], { encoding: "utf8" }));
  };

  it("plans no job for a docs-only pull request", () => {
    assert.deepEqual(plan(["docs/phase7-wave9.md", "README.md"]), { include: [] });
  });

  it("plans the client's jobs for a rulings change", () => {
    const names = plan(["docs/rulings/marvel-champions-rulings-post-rrg-1-7.md"]).include.map((job) => job.name);
    assert.ok(names.length > 0 && names.every((name) => name.startsWith("client")), names.join(", "));
  });

  it("plans every job when there is no list of changed files", () => {
    const out = JSON.parse(execFileSync(process.execPath, ["scripts/ci-test-plan.mjs"], { encoding: "utf8" }));
    assert.ok(out.include.some((job) => job.name.startsWith("cards wave")));
  });
});
