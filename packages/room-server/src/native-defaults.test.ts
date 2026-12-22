import { nativeDefaults } from "./native-defaults.js";

const folder = (env: NodeJS.ProcessEnv, platform: NodeJS.Platform) =>
  nativeDefaults(env, platform, "/home/ana").DATA_DIR.replaceAll("\\", "/");

describe("what a download starts with", () => {
  it("keeps the data in a folder of the user's own on each system", () => {
    expect(folder({ LOCALAPPDATA: "C:/Users/ana/AppData/Local" }, "win32")).toBe(
      "C:/Users/ana/AppData/Local/Marvel Champions Room Server",
    );
    expect(folder({}, "win32")).toBe("/home/ana/AppData/Local/Marvel Champions Room Server");
    expect(folder({}, "darwin")).toBe("/home/ana/Library/Application Support/Marvel Champions Room Server");
    expect(folder({}, "linux")).toBe("/home/ana/.local/share/marvel-champions-room-server");
    expect(folder({ XDG_DATA_HOME: "/data" }, "linux")).toBe("/data/marvel-champions-room-server");
    expect(folder({ XDG_DATA_HOME: "data" }, "linux")).toBe("/home/ana/.local/share/marvel-champions-room-server");
  });

  it("turns the panel on, and leaves what the environment says", () => {
    expect(nativeDefaults({}, "linux", "/home/ana").ADMIN_PORT).toBe("8788");
    expect(nativeDefaults({ ADMIN_PORT: "", DATA_DIR: "/srv/mc" }, "linux", "/home/ana")).toEqual({
      ADMIN_PORT: "",
      DATA_DIR: "/srv/mc",
    });
  });
});
