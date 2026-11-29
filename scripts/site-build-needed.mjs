// `node scripts/site-build-needed.mjs <changed-files.txt>`: prints `build=true` when a pull request's changed files
// (one repo-relative path a line) can change the site pages' build, else `build=false` and the reason, for CI's
// "Build the site pages" job (netlify-deploy.yml). With `--list` it prints every file the build reads instead.
// The rule is scripts/lib/site-inputs.mjs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SITE_DATA, siteBuildAffectedBy, siteCodeInputs } from "./lib/site-inputs.mjs";

const repo = resolve(import.meta.dirname, "..");
const code = siteCodeInputs(repo);

if (process.argv[2] === "--list") {
  console.log([...code, ...SITE_DATA].join("\n"));
  process.exit(0);
}

const changed = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean);
// GitHub lists at most 3,000 of a pull request's files: one that big may have changed one it didn't list.
const build = changed.length >= 3000 || siteBuildAffectedBy(changed, code);
console.log(`build=${build}`);
console.error(
  build
    ? "This pull request changes a file the site pages are built from."
    : `None of the ${changed.length} changed files is one of the ${code.length} code files or the data the site pages are built from.`,
);
