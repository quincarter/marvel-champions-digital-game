/** The panel's worker: one `AdminHost`, which does everything that isn't drawing. */
import type { AdminCommand, AdminUpdate } from "../protocol/admin-protocol.js";
import { AdminHost } from "./admin-host.js";

/** The package compiles with the DOM lib, so this names the members of the worker global actually used. */
interface WorkerGlobal {
  postMessage(message: AdminUpdate): void;
  onmessage: ((event: MessageEvent<AdminCommand>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;
const host = new AdminHost({ fetch: (path, init) => fetch(path, init), post: (update) => worker.postMessage(update) });

worker.onmessage = ({ data }) => void host.handle(data);
