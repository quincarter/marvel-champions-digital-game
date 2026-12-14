import { SETUP_STEPS } from "../../protocol/admin-protocol.js";
import { textOf } from "../../i18n/index.js";

it("asks who can join after the password, and every step has a short label in both languages", () => {
  expect(SETUP_STEPS).toEqual(["name", "network", "password", "join", "branding", "invite"]);
  for (const lang of ["en", "es"] as const) {
    const { step, ...rest } = textOf(lang).setup;
    for (const key of SETUP_STEPS) {
      expect(step[key].length, key).toBeLessThanOrEqual(14);
      expect(rest[key as "name"].title).toBeTruthy();
    }
  }
});
