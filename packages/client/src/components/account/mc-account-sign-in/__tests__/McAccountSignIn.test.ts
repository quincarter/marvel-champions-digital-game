// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountSignInModel } from "../../shared/account-models.types.js";
import "../mc-account-sign-in.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountSignInModel> = {}): AccountSignInModel => ({
  step: "choose",
  heading: "Sign in",
  busy: false,
  forApp: null,
  google: "Sign in with Google",
  discord: "Continue with Discord",
  email: "Email me a code",
  waiting: "Waiting for sign-in",
  cancel: "Cancel",
  app: {
    intro: "Sign in on the website",
    signInBrowser: "Sign in with your browser",
    waiting: "Finish in your browser",
    codeLabel: "Code from the website",
    codePlaceholder: "ABCD-EFGH",
    codeValue: "AB",
    submit: "Sign in",
    again: "Open the page again",
    doneHeading: "You're signed in",
    returnLabel: "Return to the game",
    typeHint: "Type this code in the game:",
    code: "ABCD-EFGH",
    warning: "Works once. Never give it away.",
  },
  address: {
    label: "Email",
    placeholder: "you@example.com",
    value: "a@b.c",
    send: "Send the code",
    other: "Other ways",
  },
  code: {
    sentTo: "Sent to a@b.c",
    label: "Code",
    placeholder: "123456",
    value: "12",
    verify: "Sign in",
    cancel: "Back",
  },
  ...over,
});

async function mount(m: AccountSignInModel) {
  const el = document.createElement("mc-account-sign-in");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  return { el, seen };
}

const stops = (el: HTMLElement) =>
  [...el.shadowRoot!.querySelectorAll("[data-stop]")].map((node) => node.getAttribute("data-stop"));
const stop = (el: HTMLElement, name: string) => el.shadowRoot!.querySelector(`[data-stop="${name}"]`) as HTMLElement;
const press = (el: HTMLElement, name: string) =>
  stop(el, name).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));

describe("mc-account-sign-in", () => {
  it("draws nothing without a model", async () => {
    const el = document.createElement("mc-account-sign-in");
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("h2")).toBeNull();
  });

  it("draws the choose step and says which way in was pressed", async () => {
    const { el, seen } = await mount(model());
    expect(stops(el)).toEqual(["google", "discord", "email"]);
    press(el, "google");
    press(el, "discord");
    press(el, "email");
    expect(seen).toEqual([
      { type: "sign-in", method: "google" },
      { type: "sign-in", method: "discord" },
      { type: "email-open" },
    ]);
  });

  it("draws each way in as a provider button with its own provider and words", async () => {
    const { el } = await mount(model());
    const pairs = ["google", "discord", "email"].map((name) => [
      stop(el, name).getAttribute("provider"),
      (stop(el, name) as unknown as { label: string }).label,
    ]);
    expect(pairs).toEqual([
      ["google", "Sign in with Google"],
      ["discord", "Continue with Discord"],
      ["email", "Email me a code"],
    ]);
  });

  it("heads the choose and email steps with who the sign-in is for when the website was opened by an app", async () => {
    const forApp = { heading: "Sign in to your game app", note: "Continue only if you pressed Sign in in your game." };
    for (const step of ["choose", "email-address", "email-code", "waiting"] as const) {
      const { el } = await mount(model({ step, forApp }));
      expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("Sign in to your game app");
      expect(el.shadowRoot!.querySelector(".warn")!.textContent).toBe(forApp.note);
    }
    const { el } = await mount(model());
    expect(el.shadowRoot!.querySelector(".warn")).toBeNull();
  });

  it("draws one browser button in an installed app, with no provider buttons", async () => {
    const { el, seen } = await mount(model({ step: "app-browser" }));
    expect(stops(el)).toEqual(["app-browser"]);
    expect(el.shadowRoot!.textContent).toMatch(/Sign in on the website/);
    press(el, "app-browser");
    expect(seen).toEqual([{ type: "app-browser" }]);
  });

  it("draws the app waiting step: code field, sign in, open again and cancel, in focus order", async () => {
    const { el, seen } = await mount(model({ step: "app-waiting" }));
    expect(stops(el)).toEqual(["app-code-field", "app-code-submit", "app-again", "cancel"]);
    const field = stop(el, "app-code-field");
    expect(field.getAttribute("maxlength")).toBe("12");
    expect((field as unknown as { value: string }).value).toBe("AB");
    expect((field as unknown as { placeholder: string }).placeholder).toBe("ABCD-EFGH");
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "ABCD" }, bubbles: true, composed: true }));
    field.dispatchEvent(new CustomEvent("mc-submit", { detail: { value: "ABCD" }, bubbles: true, composed: true }));
    press(el, "app-code-submit");
    press(el, "app-again");
    press(el, "cancel");
    expect(seen).toEqual([
      { type: "app-code-input", value: "ABCD" },
      { type: "app-code-submit" },
      { type: "app-code-submit" },
      { type: "app-browser" },
      { type: "cancel" },
    ]);
  });

  it("keeps Cancel live but makes the rest inert while the app code is checked", async () => {
    const { el, seen } = await mount(model({ step: "app-waiting", busy: true }));
    press(el, "app-code-submit");
    press(el, "app-again");
    press(el, "cancel");
    expect(seen).toEqual([{ type: "cancel" }]);
  });

  it("draws the website's code step: Return first, then the grouped code and the warning", async () => {
    const { el, seen } = await mount(model({ step: "app-code" }));
    expect(stops(el)).toEqual(["app-return"]);
    expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("You're signed in");
    expect(el.shadowRoot!.querySelector(".app-code")!.textContent).toBe("ABCD-EFGH");
    expect(el.shadowRoot!.querySelector(".warn")!.textContent).toBe("Works once. Never give it away.");
    press(el, "app-return");
    expect(seen).toEqual([{ type: "app-return" }]);
  });

  it("draws the address step: an email field with its hints, send and other", async () => {
    const { el, seen } = await mount(model({ step: "email-address" }));
    expect(stops(el)).toEqual(["email-field", "email-send", "email-other"]);
    const field = stop(el, "email-field");
    expect(field.getAttribute("type")).toBe("email");
    expect(field.getAttribute("autocomplete")).toBe("email");
    expect(field.getAttribute("maxlength")).toBe("254");
    expect(field.hasAttribute("inputmode")).toBe(false);
    expect((field as unknown as { value: string }).value).toBe("a@b.c");
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "x@y.z" }, bubbles: true, composed: true }));
    field.dispatchEvent(new CustomEvent("mc-submit", { detail: { value: "x@y.z" }, bubbles: true, composed: true }));
    press(el, "email-send");
    press(el, "email-other");
    expect(seen).toEqual([
      { type: "email-input", value: "x@y.z" },
      { type: "email-send" },
      { type: "email-send" },
      { type: "cancel" },
    ]);
  });

  it("draws the code step: a one-time-code numeric field, verify and cancel", async () => {
    const { el, seen } = await mount(model({ step: "email-code" }));
    expect(stops(el)).toEqual(["code-field", "code-verify", "code-cancel"]);
    const field = stop(el, "code-field");
    expect(field.getAttribute("autocomplete")).toBe("one-time-code");
    expect(field.getAttribute("inputmode")).toBe("numeric");
    expect(field.getAttribute("maxlength")).toBe("10");
    field.dispatchEvent(new CustomEvent("mc-input", { detail: { value: "123456" }, bubbles: true, composed: true }));
    field.dispatchEvent(new CustomEvent("mc-submit", { detail: { value: "123456" }, bubbles: true, composed: true }));
    press(el, "code-verify");
    press(el, "code-cancel");
    expect(seen).toEqual([
      { type: "code-input", value: "123456" },
      { type: "code-verify" },
      { type: "code-verify" },
      { type: "cancel" },
    ]);
  });

  it("ignores presses and typing while busy, and disables the controls", async () => {
    const { el, seen } = await mount(model({ step: "email-address", busy: true }));
    expect(stop(el, "email-send").hasAttribute("disabled")).toBe(true);
    expect(stop(el, "email-field").hasAttribute("disabled")).toBe(true);
    press(el, "email-send");
    stop(el, "email-field").dispatchEvent(
      new CustomEvent("mc-input", { detail: { value: "q" }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([]);
  });

  it("keeps Cancel enabled and working while waiting, even when busy", async () => {
    const { el, seen } = await mount(model({ step: "waiting", busy: true }));
    expect(stops(el)).toEqual(["cancel"]);
    expect(stop(el, "cancel").hasAttribute("disabled")).toBe(false);
    press(el, "cancel");
    expect(seen).toEqual([{ type: "cancel" }]);
  });
});
