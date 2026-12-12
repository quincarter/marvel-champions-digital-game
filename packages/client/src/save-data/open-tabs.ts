/**
 * How many pages of this origin have the game open, whatever version of it they run: what lets the session gate
 * (`session-gate.ts`) notice a tab still on a version from before the gate, which takes no lock and answers no question
 * (Codex review of PR #1447). Only a service worker is told, so a small one is asked (`public/session-tabs.js`),
 * registered the first time an import needs it.
 *
 * (A version change on one of the databases such a tab keeps open would tell as well, and must not be used: Chrome holds
 * the blocked request for as long as that tab is open, even once the page that asked is gone, and every later open waits
 * behind it. The game would not start.)
 */

const SCRIPT = "/session-tabs.js";
/** No page is here: the worker controls none. */
const SCOPE = "/session-tabs/";
/** Registering, starting and answering; a worker that takes longer does not count. */
const ANSWER_MS = 4000;

/** The pages of this origin that are not the game: the release reports, the chat's pop-out and the other static ones. */
export function isGamePage(url: string): boolean {
  const { pathname } = new URL(url);
  if (pathname.startsWith("/releases/")) return false;
  return !pathname.endsWith(".html") || pathname.endsWith("/index.html");
}

/** The worker, once it runs. */
async function activeWorker(container: ServiceWorkerContainer): Promise<ServiceWorker> {
  const registration = await container.register(SCRIPT, { scope: SCOPE });
  const worker = registration.active ?? registration.waiting ?? registration.installing;
  if (!worker) throw new Error("the service worker did not install");
  while (worker.state !== "activated") {
    if (worker.state === "redundant") throw new Error("the service worker did not start");
    await new Promise((resolve) => worker.addEventListener("statechange", resolve, { once: true }));
  }
  return worker;
}

const browserContainer = (): ServiceWorkerContainer | undefined =>
  (globalThis as { navigator?: { serviceWorker?: ServiceWorkerContainer } }).navigator?.serviceWorker;

/**
 * The number of open pages that have the game, this one included, or null where nothing can tell: no service workers (the
 * apps' webviews, which have one window, and some private windows), or one that does not answer in time. Never rejects.
 */
export async function openGamePages(
  container: ServiceWorkerContainer | undefined = browserContainer(),
  ms = ANSWER_MS,
): Promise<number | null> {
  if (!container) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), ms)));
  const ask = async (): Promise<number> => {
    const worker = await activeWorker(container);
    const { port1, port2 } = new MessageChannel();
    try {
      const urls = await new Promise<string[]>((resolve) => {
        port1.onmessage = (event: MessageEvent<string[]>) => resolve(event.data);
        worker.postMessage("pages", [port2]);
        // Given up on: nothing is left waiting for the answer.
        void late.then(() => resolve([]));
      });
      return urls.filter(isGamePage).length;
    } finally {
      port1.close();
    }
  };
  try {
    return await Promise.race([ask(), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
