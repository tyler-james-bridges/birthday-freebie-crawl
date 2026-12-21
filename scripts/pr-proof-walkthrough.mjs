#!/usr/bin/env node
/**
 * Mobile walkthrough recorder for PR visual proof.
 *
 * Talks to an already-built Next.js server, records a 390×844 Playwright
 * video of the Human → My apps → Agent flow, and writes a lightweight
 * walkthrough.gif plus stills under .prove-it/.
 *
 * Does not start or stop the production server. Start `next start` first.
 */

import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, ".prove-it");
const ARTIFACTS_DIR = path.join(OUT_DIR, "artifacts");
const VIDEO_DIR = path.join(OUT_DIR, "walkthrough-video");
const PORT = Number(process.env.PR_PROOF_PORT || process.env.PORT || 3000);
const HOST = "127.0.0.1";
const ORIGIN = `http://${HOST}:${PORT}`;
const HEALTH_TIMEOUT_MS = 60_000;
const MOBILE = { width: 390, height: 844 };
const GIF_MAX_BYTES = 3 * 1024 * 1024;
const PAUSE_MS = 900;
const APP_NAMES = ["Starbucks", "Chick-fil-A", "Dutch Bros"];

function fail(message) {
  console.error(`FAIL  ${message}`);
  process.exitCode = 1;
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth() {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  let lastError = "no response";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${ORIGIN}/api/health`, {
        headers: { accept: "application/json" },
      });
      const body = await response.json();
      if (response.status === 200 && body && body.status === "healthy") {
        return body;
      }
      lastError = `HTTP ${response.status} ${JSON.stringify(body)}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await sleep(250);
  }
  throw new Error(`/api/health did not become healthy: ${lastError}`);
}

async function firstVisible(locators) {
  for (const locator of locators) {
    if ((await locator.count()) > 0 && (await locator.first().isVisible())) {
      return locator.first();
    }
  }
  return null;
}

async function openMyApps(page) {
  const trigger = await firstVisible([
    page.locator(".chip-apps"),
    page.getByRole("button", { name: /^My apps/ }),
    page.getByRole("button", { name: "Pick your apps" }),
    page.getByRole("button", { name: "Apps I already have" }),
    page.getByRole("button", { name: "Select apps" }),
  ]);
  if (!trigger) {
    throw new Error("Could not find a My apps trigger");
  }
  await trigger.click();
  const dialog = await firstVisible([
    page.getByRole("dialog", { name: "My apps" }),
    page.getByRole("dialog", { name: "Apps I already have" }),
    page.locator("dialog.member-picker"),
  ]);
  if (!dialog) {
    throw new Error("My apps dialog did not open");
  }
  await dialog.waitFor({ state: "visible" });
  return dialog;
}

async function toggleApps(dialog, names) {
  for (const name of names) {
    const checkbox = dialog.getByRole("checkbox", { name, exact: true });
    await checkbox.waitFor({ state: "visible" });
    await checkbox.scrollIntoViewIfNeeded();
    if (!(await checkbox.isChecked())) {
      await checkbox.check();
    }
    await sleep(350);
  }
}

async function expandFirstRow(page) {
  const preferred = page.locator(".row").filter({ hasText: "Joe's Farm Grill" }).locator(".row-main");
  const row = (await preferred.count()) > 0 ? preferred.first() : page.locator(".row-main").first();
  await row.waitFor({ state: "visible" });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await page.locator(".expand").first().waitFor({ state: "visible" });
}

async function screenshot(page, filename) {
  const dest = path.join(ARTIFACTS_DIR, filename);
  await page.screenshot({ path: dest, fullPage: false });
  return dest;
}

async function captureReceipt() {
  const receiptUrl =
    `${ORIGIN}/api/receipt?birthday=12-21&city=${encodeURIComponent("Gilbert, AZ")}` +
    `&stops=joes-farm-grill,eegees,starbucks,chick-fil-a,dutch-bros` +
    `&members=starbucks,chick-fil-a,dutch-bros`;
  const response = await fetch(receiptUrl);
  const buffer = Buffer.from(await response.arrayBuffer());
  const dest = path.join(ARTIFACTS_DIR, "receipt-5-stops.png");
  const pngOk =
    response.status === 200 &&
    buffer.length >= 24 &&
    buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  if (!pngOk) {
    console.warn(`WARN  receipt-5-stops.png skipped (HTTP ${response.status}, ${buffer.length} bytes)`);
    return;
  }
  await writeFile(dest, buffer);
  pass(`receipt-5-stops.png wrote ${buffer.length} bytes`);
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-800)}`));
    });
  });
}

async function convertToGif(webmPath, gifPath, fps, maxColors) {
  const palette = path.join(OUT_DIR, "walkthrough-palette.png");
  await runFfmpeg([
    "-y",
    "-i",
    webmPath,
    "-vf",
    `fps=${fps},scale=390:-1:flags=lanczos,palettegen=max_colors=${maxColors}:stats_mode=diff`,
    palette,
  ]);
  await runFfmpeg([
    "-y",
    "-i",
    webmPath,
    "-i",
    palette,
    "-lavfi",
    `fps=${fps},scale=390:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
    "-loop",
    "0",
    gifPath,
  ]);
  await rm(palette, { force: true });
}

async function writeWalkthroughGif(webmPath) {
  const gifPath = path.join(OUT_DIR, "walkthrough.gif");
  const attempts = [
    { fps: 8, maxColors: 128 },
    { fps: 7, maxColors: 96 },
    { fps: 6, maxColors: 64 },
  ];
  let lastSize = 0;
  for (const attempt of attempts) {
    await convertToGif(webmPath, gifPath, attempt.fps, attempt.maxColors);
    lastSize = (await stat(gifPath)).size;
    if (lastSize > 0 && lastSize < GIF_MAX_BYTES) {
      await copyFile(gifPath, path.join(ARTIFACTS_DIR, "walkthrough.gif"));
      pass(`walkthrough.gif wrote ${lastSize} bytes at ${attempt.fps} fps`);
      return gifPath;
    }
    console.warn(`WARN  walkthrough.gif is ${lastSize} bytes at ${attempt.fps} fps; retrying smaller`);
  }
  throw new Error(`walkthrough.gif is ${lastSize} bytes; expected under ${GIF_MAX_BYTES}`);
}

async function findRecordedVideo() {
  const entries = await readdir(VIDEO_DIR);
  const webm = entries.find((name) => name.endsWith(".webm"));
  if (!webm) {
    throw new Error(`Playwright did not write a .webm in ${VIDEO_DIR}`);
  }
  return path.join(VIDEO_DIR, webm);
}

async function recordWalkthrough(browser) {
  await rm(VIDEO_DIR, { recursive: true, force: true });
  await mkdir(VIDEO_DIR, { recursive: true });

  const context = await browser.newContext({
    viewport: MOBILE,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    recordVideo: {
      dir: VIDEO_DIR,
      size: MOBILE,
    },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);

  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    try {
      window.localStorage.removeItem("birthday-crawl.memberships.v1");
    } catch {
      // ignore
    }
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Birthday Crawl" }).waitFor();
  await page.getByRole("button", { name: "Human" }).waitFor();
  await sleep(PAUSE_MS);
  await screenshot(page, "human-mobile-default.png");
  pass("Captured default Human mobile load");

  const dialog = await openMyApps(page);
  await sleep(PAUSE_MS);
  await screenshot(page, "human-mobile-my-apps.png");
  pass("Opened My apps");

  await toggleApps(dialog, APP_NAMES);
  await sleep(PAUSE_MS);
  await dialog.getByRole("button", { name: "Done" }).click();
  await dialog.waitFor({ state: "hidden" });
  pass(`Toggled ${APP_NAMES.join(", ")}`);

  await expandFirstRow(page);
  await sleep(PAUSE_MS);
  await screenshot(page, "human-mobile-expanded.png");
  pass("Expanded a brand row");

  await page.getByRole("button", { name: "Agent", exact: true }).click();
  await page.getByRole("heading", { name: /Hand this to Grok Bot/ }).waitFor();
  await sleep(PAUSE_MS + 400);
  pass("Switched to Agent view");

  await context.close();
}

async function main() {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  await waitForHealth();
  pass(`Server healthy at ${ORIGIN}`);

  const browser = await chromium.launch({ headless: true });
  try {
    await recordWalkthrough(browser);
    await captureReceipt();
  } finally {
    await browser.close().catch(() => {});
  }

  const recorded = await findRecordedVideo();
  const webmPath = path.join(ARTIFACTS_DIR, "walkthrough.webm");
  await copyFile(recorded, webmPath);
  const webmStat = await stat(webmPath);
  if (webmStat.size < 1024) {
    throw new Error(`walkthrough.webm is too small (${webmStat.size} bytes)`);
  }
  pass(`walkthrough.webm wrote ${webmStat.size} bytes`);

  await writeWalkthroughGif(webmPath);

  const gif = await readFile(path.join(OUT_DIR, "walkthrough.gif"));
  if (gif.subarray(0, 6).toString("ascii") !== "GIF89a" && gif.subarray(0, 6).toString("ascii") !== "GIF87a") {
    fail("walkthrough.gif is not a GIF");
    return;
  }
  if (gif.length >= GIF_MAX_BYTES) {
    fail(`walkthrough.gif is ${gif.length} bytes; expected under 3 MB`);
  }
}

try {
  await main();
} catch (error) {
  fail(error instanceof Error ? error.stack || error.message : String(error));
}

if (process.exitCode) {
  process.exit(process.exitCode);
}

console.log("\nWalkthrough proof wrote .prove-it/walkthrough.gif");
