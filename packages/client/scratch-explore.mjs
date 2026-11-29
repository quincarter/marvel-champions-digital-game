import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("console", (m) => console.log("console:", m.text().slice(0, 200)));
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
await page.goto("http://localhost:5207/?unlock=all");
await page.waitForTimeout(8000);
const runId = await page.evaluate(async () => (await window.__mcCampaign.seedDesignWon("fresh")).runId);
await page.evaluate((id) => {
  const game = window.__mcGame;
  for (const scene of game.scene.getScenes(true))
    if (scene.sys.settings.key !== "MusicScene") game.scene.stop(scene.sys.settings.key);
  game.scene.start("CampaignAftermath", { runId: id });
}, runId);
await page.waitForTimeout(9000);
await page.evaluate(() => {
  window.__events = [];
  for (const t of ["mc-aftermath", "mc-pressed"])
    document.addEventListener(t, (e) => window.__events.push(t + ":" + JSON.stringify(e.detail)), true);
});
await page.mouse.click(1235, 386);
await page.waitForTimeout(800);
console.log(JSON.stringify(await page.evaluate(() => window.__events)));
await page.screenshot({ path: "../../../explore1.png" });
await browser.close();
