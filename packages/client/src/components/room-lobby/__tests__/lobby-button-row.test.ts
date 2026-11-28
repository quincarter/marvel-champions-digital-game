// @vitest-environment happy-dom
import "@mc/ui";
import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { lobbyButtonRow } from "../lobby-button-row";
import type { LobbyButtonModel } from "../room-lobby.types";

afterEach(() => document.body.replaceChildren());

const host = (): HTMLElement => document.body.appendChild(document.createElement("div"));

const button = (key: string): LobbyButtonModel => ({
  stop: `epic:${key}`,
  label: key,
  kind: "secondary",
  command: { type: "epic", key: `epic:${key}` },
});

describe("lobbyButtonRow", () => {
  it("draws one lobby button per model, in order, in an mc-button-row", () => {
    render(lobbyButtonRow([button("fewer"), button("more")]), host());
    const row = document.body.querySelector("mc-button-row")!;
    const buttons = [...row.querySelectorAll("mc-lobby-button")];
    expect(buttons.map((b) => (b as unknown as { stop: string }).stop)).toEqual(["epic:fewer", "epic:more"]);
  });

  it("draws nothing for an empty row", () => {
    render(lobbyButtonRow([]), host());
    expect(document.body.querySelector("mc-button-row")).toBeNull();
  });
});
