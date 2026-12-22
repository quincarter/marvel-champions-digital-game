/** Answers the question games ask their network (`@mc/sync-worker/lan-protocol`), so they find the server by themselves. */
import { createSocket, type Socket } from "node:dgram";
import { LAN_PROBE } from "@mc/sync-worker/lan-protocol";
import { hostReach } from "./host-reach.js";

/** `announcement`: what to say, asked again for each question. Rejects when the port can't be had. */
export function answerProbes(announcement: () => string, port: number, host: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    // Shared: one computer can run a room server and host a LAN game, and a broadcast reaches both.
    const socket = createSocket({ type: "udp4", reuseAddr: true });
    socket.once("error", (error) => {
      socket.close();
      reject(error);
    });
    socket.on("message", (message, from) => {
      if (message.toString("utf8") !== LAN_PROBE || hostReach(from.address) === "anywhere") return;
      try {
        socket.send(announcement(), from.port, from.address, () => undefined);
      } catch {
        // A question must not end the server: a locked-down system can refuse to name its addresses.
      }
    });
    socket.bind(port, host, () => {
      socket.removeAllListeners("error");
      // A peer that closed its socket before the answer got there: nothing to do about it.
      socket.on("error", () => undefined);
      resolve(socket);
    });
  });
}
