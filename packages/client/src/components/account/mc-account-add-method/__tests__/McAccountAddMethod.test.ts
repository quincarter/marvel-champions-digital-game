// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountAddMethodModel } from "../../shared/account-methods.types.js";
import "../mc-account-add-method.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountAddMethodModel> = {}): AccountAddMethodModel => ({
  heading: "Add Discord",
  lines: ["Confirm it's you"],
  error: null,
  providers: [],
  field: null,
  resend: null,
  site: null,
  again: null,
  leave: "Cancel",
  ...over,
});

async function draw(m: AccountAddMethodModel) {
  const el = document.createElement("mc-account-add-method");
  el.model = m;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  const root = el.shadowRoot!;
  const press = () => {
    for (const node of root.querySelectorAll<HTMLElement>("mc-button")) node.dispatchEvent(new CustomEvent("mc-press"));
  };
  return { root, seen, press };
}

describe("mc-account-add-method", () => {
  it("confirms with a provider, an email field and Cancel", async () => {
    const t = await draw(
      model({
        providers: [{ provider: "google", label: "Confirm with Google" }],
        field: { kind: "email", label: "Email", placeholder: "you@x.test", value: "", submit: "Send" },
      }),
    );
    const field = t.root.querySelector('[data-stop="method-field"]')!;
    expect(field.getAttribute("autocomplete")).toBe("email");
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "a@b.test" } }));
    field.dispatchEvent(new CustomEvent("mc-submit", { detail: { value: "a@b.test" } }));
    t.press();
    expect(t.seen.map((detail) => detail.type)).toEqual([
      "method-input",
      "method-submit",
      "method-confirm-with",
      "method-submit",
      "method-cancel",
    ]);
  });

  it("takes a code as a one-time code and says a wrong one", async () => {
    const t = await draw(
      model({
        error: "Wrong code",
        field: { kind: "code", label: "Code", placeholder: "", value: "", submit: "Confirm" },
      }),
    );
    expect(t.root.querySelector('[data-stop="method-field"]')!.getAttribute("autocomplete")).toBe("one-time-code");
    expect(t.root.querySelector('[role="alert"]')!.textContent).toBe("Wrong code");
  });

  it("offers a new code once the sent one has expired", async () => {
    const t = await draw(model({ error: "Expired", resend: "Send a new code" }));
    t.press();
    expect(t.seen).toEqual([{ type: "method-new-code" }, { type: "method-cancel" }]);
  });

  it("opens the website, or tries again", async () => {
    const t = await draw(model({ site: "Open the website", again: { kind: "discord", label: "Try again" } }));
    t.press();
    expect(t.seen).toEqual([
      { type: "method-open-site" },
      { type: "method-add", kind: "discord" },
      { type: "method-cancel" },
    ]);
  });
});
