import { expect, test } from "@playwright/test";
import { activeScenes, installPageHelpers, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1576 (a Discord report from the macOS preview): a hero carrying a stun, Retaliate, the hand size note, the
 * exhausted badge, vengeance counters and four upgrades squeezed the identity panel's THW/ATK/DEF badges to a few
 * pixels and ran the HP plate out of the panel. The `crowded-hero` dev fixture is that Drax
 * (`store/dev-crowded-hero-game.ts`): his badges keep a readable size, the HP plate stays inside his panel, and no
 * attachment strip is laid over his card picture.
 */

interface PanelRead {
  readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** Every stat badge's number size, the HP plate's bounds, and the text drawn over the card picture. */
  readonly badgeFonts: readonly number[];
  readonly hp: { readonly y: number; readonly bottom: number } | null;
  readonly overArt: readonly string[];
}

const readPanel = (page: import("@playwright/test").Page): Promise<PanelRead | null> =>
  page.evaluate(() => {
    interface Bounds {
      x: number;
      y: number;
      width: number;
      height: number;
    }
    interface Obj {
      type: string;
      visible: boolean;
      text?: string;
      style?: { fontSize: string };
      list?: Obj[];
      getBounds?: () => Bounds;
    }
    // Drax's four upgrades: a chip strip laid over his card picture names one of them (not the empty slot's "art").
    const UPGRADE_WORDS = /knife|mastery|indomitable|attached/i;
    const debug = (
      window as unknown as {
        __mcBoardDebug?: {
          tableGame(): { players: { identity: { instanceId: string } }[] } | null;
          hitRect(id: string): PanelRead["rect"] | null;
        };
      }
    ).__mcBoardDebug;
    const game = debug?.tableGame();
    const id = game?.players[0]?.identity.instanceId;
    const rect = id ? debug!.hitRect(id) : null;
    const scene = (
      window as unknown as { __mcGame?: { scene: { getScene(key: string): { children: { list: Obj[] } } } } }
    ).__mcGame?.scene.getScene("Board");
    if (!rect || !scene) return null;
    // A Graphics object has no bounds of its own: only texts, images and containers are read.
    const boundsOf = (object: Obj): Bounds | null => (object.getBounds ? object.getBounds() : null);
    // Anything that overlaps the panel counts, so an HP plate run right out of it is still read.
    const inside = (bounds: Bounds | null): boolean =>
      bounds !== null &&
      bounds.x + bounds.width > rect.x &&
      bounds.x < rect.x + rect.width &&
      bounds.y + bounds.height > rect.y &&
      bounds.y < rect.y + rect.height;
    const badgeFonts: number[] = [];
    let hp: PanelRead["hp"] = null;
    const overArt: string[] = [];
    // The text column starts where the hero's name does, the panel's topmost text, right of the card picture.
    const texts = scene.children.list.filter((o) => o.visible && o.type === "Text" && inside(boundsOf(o)));
    const columnLeft = [...texts].sort((a, b) => boundsOf(a)!.y - boundsOf(b)!.y)[0]?.getBounds?.().x ?? rect.x;
    for (const object of scene.children.list) {
      const bounds = boundsOf(object);
      if (!object.visible || !bounds || !inside(bounds)) continue;
      if (object.type === "Container") {
        const words = (object.list ?? []).filter((child) => child.type === "Text");
        const captions = words.map((child) => child.text ?? "");
        if (captions.includes("HP")) {
          hp = { y: bounds.y, bottom: bounds.y + bounds.height };
        } else if (captions.some((caption) => ["THW", "ATK", "DEF"].includes(caption))) {
          badgeFonts.push(Number.parseFloat(words[0]?.style?.fontSize ?? "0"));
        }
      } else if (object.type === "Text" && bounds.x < columnLeft - 8 && UPGRADE_WORDS.test(object.text ?? "")) {
        overArt.push(object.text ?? "");
      }
    }
    return { rect, badgeFonts, hp, overArt };
  });

test("issue #1576: a crowded hero panel keeps its stat badges readable and its HP plate inside", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=crowded-hero");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const panel = await waitFor(async () => {
    const read = await readPanel(page);
    return read && read.badgeFonts.length === 3 && read.hp ? read : null;
  }, "Drax's identity panel with three stat badges and an HP plate");
  // Before the fix the numbers were drawn at 10px, the floor a starburst squeezed past readable shrinks to.
  for (const size of panel.badgeFonts) expect(size, "a stat badge's number").toBeGreaterThanOrEqual(14);
  expect(panel.hp!.bottom, "the HP plate's foot").toBeLessThanOrEqual(panel.rect.y + panel.rect.height);
  expect(panel.overArt, "attachment strips laid over the card picture").toEqual([]);

  const name = `crowded-hero-panel-${info.project.name}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });
  expect(errors).toEqual([]);
});
