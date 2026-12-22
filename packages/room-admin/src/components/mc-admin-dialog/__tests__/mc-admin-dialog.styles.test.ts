import { McDialog } from "@mc/ui/panel";
import { describe, expect, it } from "vitest";
import { McAdminDialogStyles } from "../mc-admin-dialog.styles.js";

describe("the admin dialog's screen", () => {
  it("declares the container the shared dialog's small-screen rules ask", () => {
    expect([McDialog.styles].flat(3).join("\n")).toContain("@container mc-screen");
    expect(McAdminDialogStyles.cssText).toMatch(/:host\s*\{[^}]*container: mc-screen \/ size;/);
  });
});
