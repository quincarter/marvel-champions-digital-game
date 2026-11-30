// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, issueRow, mount, stopsOf } from "../../test-support.js";
import "../mc-dossier-issues.js";

afterEach(() => document.body.replaceChildren());

const rows = [
  issueRow,
  { ...issueRow, nodeId: "n2", stop: "issue:n2", kicker: "#2 · ULTRON" },
  {
    ...issueRow,
    nodeId: "n3",
    stop: "issue:n3",
    status: "current" as const,
    kicker: "#3 · KANG",
    result: null,
    grey: false,
  },
];

describe("mc-dossier-issues", () => {
  it("makes only the finished issues stops", async () => {
    const el = await mount("mc-dossier-issues", { model: rows });
    expect(stopsOf(el)).toEqual(["issue:n1", "issue:n2"]);
  });

  it("keeps a row's element when the list reorders, so a press that began on it still ends on it", async () => {
    const el = await mount<HTMLElement & { model: typeof rows }>("mc-dossier-issues", { model: rows });
    const before = findAll(el, "mc-dossier-issue-row")[1]!;
    el.model = [rows[2]!, rows[1]!, rows[0]!];
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const after = findAll(el, "mc-dossier-issue-row");
    expect(after[1]).toBe(before);
  });
});
