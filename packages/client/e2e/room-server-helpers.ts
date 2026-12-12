import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { RoomAccess, serverPassword, type ServerPassword } from "../../room-server/src/access.js";
import { createRoomServer, type RoomServer } from "../../room-server/src/server.js";

/** The real self-hosted room server (`packages/room-server`) for a spec, on a free port of this machine. */
export interface Hosted {
  readonly address: string;
  restart(password: string): Promise<void>;
  /** Starts again with no rooms, as after every one of them has closed; the password and players' access stay. */
  restartEmpty(): Promise<void>;
  /** Takes it off the network, until `restart`. */
  down(): Promise<void>;
  /** A room on its Live now list, hosted by `name`; it stays until the server stops. */
  listRoom(name: string): Promise<void>;
  stop(): Promise<void>;
}

/** Starts one for a game served from `origin`. */
export async function hosted(origin: string, password: string): Promise<Hosted> {
  const dir = mkdtempSync(join(tmpdir(), "mc-room-server-"));
  let server: RoomServer | null = null;
  let port = 0;
  let access: ServerPassword;
  const start = async (password: string): Promise<void> => {
    access = serverPassword(join(dir, "access.json"), password);
    server = createRoomServer({ access, database: join(dir, "rooms.sqlite"), allowedOrigins: origin, log: () => {} });
    port = await server.listen(port, "127.0.0.1");
  };
  const down = async (): Promise<void> => {
    await server?.close();
    server = null;
  };
  await start(password);
  const address = `http://127.0.0.1:${port}`;
  return {
    address,
    down,
    listRoom: async (name) => {
      const entered = new RoomAccess(access).signIn(access.password, "e2e", 0);
      if (!entered.ok) throw new Error("the server refused its own password");
      const made = await fetch(`${address}/room`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${entered.token}` },
        body: JSON.stringify({ lobby: true }),
      });
      const room = (await made.json()) as RoomCreated;
      const ws = new WebSocket(
        `${address.replace("http", "ws")}/room/${room.roomId}/ws`,
        accessSubprotocols(entered.token),
      );
      const say = (message: object) => ws.send(JSON.stringify({ v: 1, ch: "room", ...message }));
      await new Promise<void>((resolve, reject) => {
        ws.onerror = () => reject(new Error("the room's socket failed"));
        ws.onopen = () =>
          say({
            kind: "hello",
            token: room.hostToken,
            name,
            build: { appVersion: "e2e", contentVersion: "e2e" },
            caps: ["seats"],
          });
        ws.onmessage = (event) => {
          const message = JSON.parse(String(event.data)) as { kind?: string; settings?: { listed?: boolean } };
          if (message.kind === "welcome")
            say({ kind: "lobby-set", seats: [{ id: "s1" }, { id: "s2" }], settings: { listed: true } });
          if (message.kind === "lobby" && message.settings?.listed) resolve();
        };
      });
    },
    restartEmpty: async () => {
      await down();
      for (const file of readdirSync(dir)) if (file.startsWith("rooms.sqlite")) rmSync(join(dir, file));
      await start(access.password);
    },
    restart: async (password) => {
      await down();
      await start(password);
    },
    stop: async () => {
      await down();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
