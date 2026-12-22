import { isIP } from "node:net";
import { join } from "node:path";

const NAME = "Marvel Champions Room Server";

/** Where a program keeps its own files for this user. */
function dataFolder(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, home: string): string {
  if (platform === "win32") return join(env.LOCALAPPDATA || join(home, "AppData", "Local"), NAME);
  if (platform === "darwin") return join(home, "Library", "Application Support", NAME);
  // The XDG specification has a relative path ignored.
  const data = env.XDG_DATA_HOME?.startsWith("/") ? env.XDG_DATA_HOME : join(home, ".local", "share");
  return join(data, "marvel-champions-room-server");
}

const hostIn = (host: string): string => (isIP(host) !== 0 || host === "localhost" ? host : "0.0.0.0");

/** What the downloads for Windows, macOS and Linux start with where the environment says nothing: the panel, and a folder of the user's own. */
export const nativeDefaults = (
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  home: string,
): { readonly HOST: string; readonly ADMIN_PORT: string; readonly DATA_DIR: string } => ({
  // Some shells set HOST to the computer's name, or to what they build for: neither is where an owner asked it to listen.
  HOST: hostIn(env.HOST?.trim() ?? ""),
  ADMIN_PORT: env.ADMIN_PORT ?? "8788",
  DATA_DIR: env.DATA_DIR || dataFolder(env, platform, home),
});
