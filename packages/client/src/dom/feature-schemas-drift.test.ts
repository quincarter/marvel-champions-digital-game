import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("the generated feature schemas", () => {
  it("match the types they are generated from (run `pnpm features:gen` after changing a feature's detail type)", () => {
    const repo = fileURLToPath(new URL("../../../../", import.meta.url));
    const run = () =>
      execFileSync(process.execPath, ["scripts/gen-feature-schemas.cjs", "--check"], {
        cwd: repo,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    expect(run).not.toThrow();
  }, 180_000);
});
