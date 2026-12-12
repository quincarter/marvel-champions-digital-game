import { ownLinkOf } from "./links.js";
import { navPageOf, roomPath, routeOf } from "./route.js";

describe("the panel's addresses", () => {
  it("names a page for each, and none for anything else", () => {
    expect(routeOf("/")).toEqual({ page: "overview" });
    expect(routeOf("/people/")).toEqual({ page: "people" });
    expect(routeOf(roomPath("a/b"))).toEqual({ page: "room", id: "a/b" });
    for (const path of ["/rooms/a/b", "/rooms/%", "/admin"]) expect(routeOf(path)).toEqual({ page: "missing" });
    expect(navPageOf({ page: "room", id: "x" })).toBe("rooms");
  });
});

describe("ownLinkOf", () => {
  /** Never dispatched: the DOM stand-in would follow the link itself. */
  const press = (markup: string, init: MouseEventInit = {}): string | null => {
    document.body.innerHTML = markup;
    const path: EventTarget[] = [];
    for (let node = document.body.querySelector("b")!.parentElement; node; node = node.parentElement) path.push(node);
    return ownLinkOf(Object.assign(new MouseEvent("click", init), { composedPath: () => path }));
  };

  it("follows the panel's own links, and leaves the browser the rest", () => {
    expect(press(`<a href="/rooms"><b>Rooms</b></a>`)).toBe("/rooms");
    expect(press(`<a href="/rooms"><b>Rooms</b></a>`, { ctrlKey: true })).toBeNull();
    expect(press(`<a href="/rooms" target="_blank"><b>Rooms</b></a>`)).toBeNull();
    expect(press(`<a href="https://elsewhere.example/rooms"><b>Away</b></a>`)).toBeNull();
    expect(press(`<b>Words</b>`)).toBeNull();
  });
});
