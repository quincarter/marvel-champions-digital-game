/** For tests: a server's password, and what a player who gave it sends with every call and socket. */
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import { RoomAccess } from "./access.js";

export const ACCESS = { password: "open sesame", key: "test-key" };
const entered = new RoomAccess(ACCESS).signIn(ACCESS.password, "test", 0);
if (!entered.ok) throw new Error("the test password was refused");
export const TOKEN = entered.token;
export const ENTERED = { Authorization: `Bearer ${TOKEN}` };
export const PROTOCOLS = accessSubprotocols(TOKEN);
