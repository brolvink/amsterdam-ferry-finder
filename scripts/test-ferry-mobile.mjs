// Run npm run build, then node scripts/test-ferry-mobile.mjs.
// Install browsers with npx playwright install chromium webkit, or set
// PLAYWRIGHT_CHROMIUM_EXECUTABLE / PLAYWRIGHT_WEBKIT_EXECUTABLE.
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium, webkit } from "playwright";

const vite = await preview({ logLevel: "silent", preview: { host: "127.0.0.1", port: 0 } });
const origin = new URL(`http://127.0.0.1:${vite.httpServer.address().port}/`);
const now = new Date("2026-12-16T22:07:00Z");
const holiday = new Date("2026-12-31T19:00:00Z");

async function checked(locator, matcher) {
  await locator.waitFor({ state: "visible" });
  assert.match((await locator.innerText()).replace(/\s+/g, " "), matcher);
}

async function exercise(browser, width, height, timezoneId) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: true, isMobile: true,
    permissions: [], timezoneId, serviceWorkers: "block", reducedMotion: "reduce",
  });
  const errors = [];
  await context.route("https://**", (route) => route.abort());
  await context.addInitScript(() => {
    window.locationRequests = 0;
    for (const method of ["watchPosition", "getCurrentPosition"]) {
      navigator.geolocation[method] = () => { window.locationRequests++; return 0; };
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(now);
  await page.goto(origin.href, { waitUntil: 'domcontentloaded' });
  const board = page.getByRole("region", { name: "Departures", exact: true });
  const list = board.getByRole("button", { name: /^F[123467]\b/ });
  await list.last().waitFor();
  assert.equal(await list.count(), 6);
  assert.deepEqual((await list.allTextContents()).map((text) => text.match(/^F\d/)?.[0]), ["F1", "F2", "F3", "F4", "F6", "F7"]);
  for (const button of await list.all()) {
    const rect = await button.boundingBox();
    assert(rect && rect.x >= 0 && rect.x + rect.width <= width && rect.y >= 0 && rect.y + rect.height <= height, `${await button.innerText()} does not fit the first screen`);
    assert((await button.innerText()).includes("↔"), "Readable endpoint pair missing");
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.evaluate(() => window.locationRequests), 0);
  assert.equal(await page.locator(".leaflet-container").count(), 0, "Board eagerly mounts map");
  if (process.env.FERRY_MOBILE_SCREENSHOTS) await page.screenshot({path: `/tmp/ferry-first-board-${width}.png`});

  const f4 = board.getByRole("button", { name: /^F4 / });
  await f4.tap();
  const f4Title = page.getByRole("heading", { name: "F4 departures" });
  await f4Title.waitFor();
  assert.equal(await f4Title.evaluate((el) => document.activeElement === el), true);
  await checked(page.getByRole("region", { name: "From Centraal Station to NDSM" }), /23:15.*(?:8 min|outside sample)/);
  await checked(page.getByRole("region", { name: "From NDSM to Centraal Station" }), /23:30.*(?:23 min|outside sample).*tomorrow 00:00/);
  assert.match(await page.getByText("Typical scheduled times · not live").innerText(), /not live/);
  const fromNDSM = page.getByRole("region", { name: "From NDSM to Centraal Station" });
  assert.equal(await fromNDSM.locator("time:visible").count(), 2);
  await fromNDSM.getByText("Later sailings").tap();
  assert.equal(await fromNDSM.locator("time:visible").count(), 4);
  await checked(fromNDSM, /tomorrow 00:30.*tomorrow 01:00/);
  await fromNDSM.getByText("Later sailings").tap();
  if (process.env.FERRY_MOBILE_SCREENSHOTS) await page.screenshot({path: `/tmp/ferry-first-detail-${width}.png`});

  await page.getByRole("button", { name: "Make Ferry F4 my dock" }).tap();
  await page.goto(origin.href, { waitUntil: 'domcontentloaded' });
  await page.getByRole("button", { name: "Remove Ferry F4 as my dock" }).waitFor();
  await page.getByRole("button", { name: "Remove Ferry F4 as my dock" }).tap();
  await page.keyboard.press("Escape");
  await f4.waitFor();
  assert.equal(await f4.evaluate((el) => document.activeElement === el), true);

  await board.getByRole("button", { name: /^F6 / }).tap();
  await checked(page.getByRole("region", { name: "From Pontsteiger to Distelweg" }), /tomorrow 06:37/);
  const east = page.getByRole("region", { name: "From Distelweg to Pontsteiger" });
  const west = page.getByRole("region", { name: "From Pontsteiger to Distelweg" });
  await checked(east, /23:15.*(?:8 min|outside sample)/);
  assert.equal(await east.getByText("No more scheduled today.").count(), 0);
  if (!((await west.locator("time").first().locator("..").innerText()).includes("outside sample"))) {
    await west.getByText("No more scheduled today.").waitFor();
  }
  await page.getByRole("button", { name: "Close Ferry F6 card" }).tap();
  await board.getByRole("button", { name: "View map" }).tap();
  await page.locator(".leaflet-container").waitFor();
  const open = page.getByRole("button", { name: "Departures", exact: true });
  await open.waitFor();
  assert.equal(await board.count(), 0);
  assert.equal(await page.getByText("Boat icons are illustrative, not live positions.").count(), 0);
  assert.equal(await open.evaluate((el) => document.activeElement === el), true);
  const openRect = await open.boundingBox();
  const credits = await page.locator(".leaflet-control-attribution").boundingBox();
  assert(openRect && credits, "Departures and map attribution must both be visible");
  assert(openRect.x + openRect.width >= width - 24 && openRect.y + openRect.height >= height - 64, "Departures belongs in the bottom-right corner");
  assert(openRect.y + openRect.height <= credits.y, "Departures must not cover map attribution");
  assert(openRect.height >= 44, "Departures needs a touch-sized target");
  if (process.env.FERRY_MOBILE_SCREENSHOTS) await page.screenshot({path: `/tmp/ferry-map-${width}.png`});
  await open.tap();
  await board.waitFor();
  assert.equal(await board.getByRole("heading", { name: "Departures" }).evaluate((el) => document.activeElement === el), true);

  await page.clock.setFixedTime(holiday);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await board.getByRole("button", { name: /^F7 / }).tap();
  await page.getByText(/New Year’s Eve: this line finishes earlier/).waitFor();
  assert.equal(await page.getByRole("region", { name: "F7 departures" }).locator("time").count(), 0);
  assert.equal(await page.getByText("No more scheduled today.").count(), 0);
  assert.equal(await page.getByRole("link", { name: /Holiday changes/ }).getAttribute("href"), "https://www.gvb.nl/en/holidays");
  assert.equal(await page.evaluate(() => window.locationRequests), 0);
  assert.deepEqual(errors, []);
  await context.close();
}

try {
  for (const engine of [chromium, webkit]) {
    if (process.env.FERRY_TEST_ENGINE && engine.name() !== process.env.FERRY_TEST_ENGINE) continue;
    const binary = process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`] || engine.executablePath();
    const browser = await engine.launch({ executablePath: binary });
    try {
      await exercise(browser, 320, 568, "America/Los_Angeles");
      await exercise(browser, 390, 667, "Asia/Tokyo");
      console.log(`PASS ${engine.name()}: first screen, F4/F6 direction, midnight, favorite, keyboard, map, holiday (320 and 390px)`);
    } finally { await browser.close(); }
  }
} finally {
  await new Promise((resolve, reject) => vite.httpServer.close((err) => err ? reject(err) : resolve()));
}
