import type { Page } from "@playwright/test";
import { openApp } from "./wave6-helpers-b.js";

/** A real two-hero game's replay file, made in the page: started through the store, then exported from its save. */
export async function twoHeroReplay(page: Page): Promise<Buffer> {
  await openApp(page);
  const base64 = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { start: (config: unknown) => Promise<void> } };
    };
    await appSession().store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
      seed: 858,
    });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("mc-saves", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    let games: { id: string; createdAt: number }[] = [];
    for (let tries = 0; tries < 50 && games.length === 0; tries++) {
      games = await new Promise((resolve) => {
        const request = db.transaction("games").objectStore("games").getAll();
        request.onsuccess = () => resolve(request.result as { id: string; createdAt: number }[]);
      });
      if (games.length === 0) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    db.close();
    const gameId = games.sort((a, b) => b.createdAt - a.createdAt)[0]!.id;
    const { openReplay } = (await import("/src/replay/replay-files.ts")) as unknown as {
      openReplay: (
        source: unknown,
      ) => Promise<{ exportFile: () => Promise<{ bytes: Uint8Array }>; dispose: () => void }>;
    };
    const host = await openReplay({ kind: "stored", gameId });
    const { bytes } = await host.exportFile();
    host.dispose();
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  });
  return Buffer.from(base64, "base64");
}
