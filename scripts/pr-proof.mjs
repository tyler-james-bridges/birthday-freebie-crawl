#!/usr/bin/env node
/**
 * Deterministic PR visual proof for Birthday Freebie Crawl.
 *
 * Starts the production Next.js server, verifies Human + Agent surfaces with
 * Playwright, writes PNGs under .prove-it/, and exits non-zero on failure.
 *
 * Runtime: Node + Playwright (Chromium). No native image libraries.
 */

import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, ".prove-it");
const ARTIFACTS_DIR = path.join(OUT_DIR, "artifacts");
const PORT = Number(process.env.PR_PROOF_PORT || process.env.PORT || 3000);
const HOST = "127.0.0.1";
const ORIGIN = `http://${HOST}:${PORT}`;
const HEALTH_TIMEOUT_MS = 60_000;
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

const failures = [];
const pageErrors = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL  ${message}`);
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

function pngMagicOk(buffer) {
  return (
    buffer.length >= 24 &&
    buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
  );
}

function pngSize(buffer) {
  if (!pngMagicOk(buffer) || buffer.length < 24) return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

async function assertPng(filePath, label, expectedSize) {
  const buffer = await readFile(filePath);
  if (!pngMagicOk(buffer) || buffer.length < 1024) {
    fail(`${label} is missing or not a valid PNG (${filePath}, ${buffer.length} bytes)`);
    return;
  }
  if (expectedSize) {
    const size = pngSize(buffer);
    if (!size || size.width !== expectedSize.width || size.height !== expectedSize.height) {
      fail(
        `${label} expected ${expectedSize.width}×${expectedSize.height}, got ${size ? `${size.width}×${size.height}` : "unreadable"}`,
      );
      return;
    }
  }
  pass(`${label} wrote ${buffer.length} bytes`);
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
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`/api/health did not become healthy: ${lastError}`);
}

async function fetchJson(urlPath) {
  const response = await fetch(`${ORIGIN}${urlPath}`, {
    headers: { accept: "application/json" },
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

async function fetchText(urlPath) {
  const response = await fetch(`${ORIGIN}${urlPath}`);
  const text = await response.text();
  return { status: response.status, text };
}

function isLocalVercelInsightsMiss(msg) {
  const url = msg.location()?.url ?? "";
  return url.includes("/_vercel/insights/");
}

function attachErrorCollectors(page, label) {
  page.on("pageerror", (error) => {
    pageErrors.push(`${label} pageerror: ${error.message}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      // Local next start does not serve Vercel Web Analytics routes.
      if (isLocalVercelInsightsMiss(msg)) return;
      pageErrors.push(`${label} console.error: ${msg.text()}`);
    }
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  if (metrics.scrollWidth > metrics.innerWidth || metrics.bodyScrollWidth > metrics.innerWidth) {
    fail(
      `${label} horizontal overflow: scrollWidth=${metrics.scrollWidth} body=${metrics.bodyScrollWidth} innerWidth=${metrics.innerWidth}`,
    );
    return metrics;
  }
  pass(
    `${label} no horizontal overflow (scrollWidth ${metrics.scrollWidth} <= innerWidth ${metrics.innerWidth})`,
  );
  return metrics;
}

async function screenshot(page, filename) {
  const dest = path.join(ARTIFACTS_DIR, filename);
  await page.screenshot({ path: dest, fullPage: false });
  return dest;
}

async function assertFilterTabsFit(page, label) {
  const metrics = await page.evaluate(() => {
    const filters = document.querySelector(".filters");
    if (!filters) return { ok: false, reason: "missing .filters" };
    const buttons = [...filters.querySelectorAll("button")];
    const overflowing = buttons
      .filter((button) => button.scrollWidth > button.clientWidth + 1)
      .map((button) => button.textContent?.trim() ?? "");
    const clipped = buttons
      .filter((button) => {
        const box = button.getBoundingClientRect();
        return box.left < 0 || box.right > window.innerWidth + 0.5;
      })
      .map((button) => button.textContent?.trim() ?? "");
    return {
      ok:
        buttons.length === 5 &&
        overflowing.length === 0 &&
        clipped.length === 0 &&
        filters.scrollWidth <= filters.clientWidth + 1,
      count: buttons.length,
      labels: buttons.map((button) => button.textContent?.trim() ?? ""),
      overflowing,
      clipped,
      scrollWidth: filters.scrollWidth,
      clientWidth: filters.clientWidth,
    };
  });
  if (!metrics.ok) {
    fail(
      `${label} filter tabs clipped or overflowing: ${JSON.stringify(metrics)}`,
    );
    return metrics;
  }
  pass(`${label} filter tabs fit cleanly (${metrics.labels.join(" · ")})`);
  return metrics;
}

function startProductionServer() {
  const nextBin = path.join(ROOT, "node_modules", ".bin", "next");
  const child = spawn(nextBin, ["start", "-H", HOST, "-p", String(PORT)], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOSTNAME: HOST,
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });

  child.stdout.on("data", (chunk) => {
    process.stdout.write(`[next] ${chunk}`);
  });
  child.stderr.on("data", (chunk) => {
    process.stderr.write(`[next] ${chunk}`);
  });

  return child;
}

async function stopProductionServer(child) {
  if (!child || child.exitCode !== null) return;
  const pid = child.pid;
  if (!pid) return;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // already gone
    }
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        // ignore
      }
      resolve();
    }, 4000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function renderComposite(browser, summary) {
  const mobilePng = await readFile(path.join(ARTIFACTS_DIR, "human-mobile.png"));
  const desktopPng = await readFile(path.join(ARTIFACTS_DIR, "human-desktop.png"));
  const agentPng = await readFile(path.join(ARTIFACTS_DIR, "agent-view.png"));

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>PR visual proof</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      html, body { margin: 0; background: #f4f1ea; color: #1d1815; font-family: ui-sans-serif, system-ui, sans-serif; }
      .wrap { padding: 28px 32px 36px; width: 1680px; }
      h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: -0.03em; }
      .sub { margin: 0 0 18px; color: #635850; font-size: 14px; }
      .badges { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 22px; }
      .badge { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; border: 1px solid #dfd8ce; background: #fff; }
      .badge.ok { background: #e5f0ea; color: #1f5a3e; border-color: #b7d4c4; }
      .badge.bad { background: #fde8e8; color: #b91c1c; border-color: #f0b4b4; }
      .grid { display: grid; grid-template-columns: 390px 1fr 390px; gap: 18px; align-items: start; }
      figure { margin: 0; background: #fff; border: 1px solid #dfd8ce; border-radius: 16px; overflow: hidden; }
      figcaption { padding: 10px 12px; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #635850; border-bottom: 1px solid #dfd8ce; }
      img { display: block; width: 100%; height: auto; background: #f6f3ee; }
      .desktop img { width: 100%; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>Birthday Freebie Crawl · PR visual proof</h1>
      <p class="sub">Human mobile 390×844 · Human desktop 1280×800 · Agent view · live agent endpoints</p>
      <div class="badges">
        <span class="badge ${summary.healthOk ? "ok" : "bad"}">GET /api/health · ${escapeHtml(summary.healthLabel)}</span>
        <span class="badge ${summary.skillOk ? "ok" : "bad"}">GET /SKILL.md · ${escapeHtml(summary.skillLabel)}</span>
        <span class="badge ${summary.overflowOk ? "ok" : "bad"}">Human 390px overflow · ${escapeHtml(summary.overflowLabel)}</span>
      </div>
      <div class="grid">
        <figure>
          <figcaption>Human mobile · 390×844</figcaption>
          <img alt="Human mobile" src="data:image/png;base64,${mobilePng.toString("base64")}" />
        </figure>
        <figure class="desktop">
          <figcaption>Human desktop · 1280×800</figcaption>
          <img alt="Human desktop" src="data:image/png;base64,${desktopPng.toString("base64")}" />
        </figure>
        <figure>
          <figcaption>Agent view · 390×844</figcaption>
          <img alt="Agent view" src="data:image/png;base64,${agentPng.toString("base64")}" />
        </figure>
      </div>
    </div>
  </body>
</html>`;

  const page = await browser.newPage({
    viewport: { width: 1680, height: 1200 },
    deviceScaleFactor: 2,
  });
  await page.setContent(html, { waitUntil: "load" });
  await page.locator(".wrap").screenshot({
    path: path.join(OUT_DIR, "visual-proof.png"),
  });
  await page.close();
}

async function waitUntilAboveDock(page, selector) {
  try {
    await page.waitForFunction((target) => {
      const node = document.querySelector(target);
      const bar = document.querySelector(".dock");
      if (!node || !bar) return false;
      const box = node.getBoundingClientRect();
      const toolbar = bar.getBoundingClientRect();
      return box.height > 0 && box.top >= 0 && box.bottom <= toolbar.top + 0.5;
    }, selector, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

async function proveHumanMobile(browser) {
  const context = await browser.newContext({
    viewport: MOBILE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  attachErrorCollectors(page, "human-mobile");
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Birthday Crawl" }).waitFor();
  await page.getByRole("button", { name: "Human" }).waitFor();
  await page.getByText("Real birthday freebies for your date and city").waitFor();
  if (await page.getByText("Hand to Agent").count()) {
    fail("Human view still shows the Hand to Agent bar");
  } else {
    pass("Human view has no Hand to Agent bar");
  }
  await page.getByRole("button", { name: "Pick your apps" }).waitFor();

  const overflow = await assertNoHorizontalOverflow(page, "Human mobile 390px");
  await assertFilterTabsFit(page, "Human mobile 390px");
  await screenshot(page, "human-mobile.png");
  await screenshot(page, "human-mobile-default.png");

  const dock = page.locator(".dock");
  await dock.waitFor({ state: "visible" });
  await dock.screenshot({ path: path.join(ARTIFACTS_DIR, "human-mobile-dock.png") });
  pass("Human mobile bottom dock closeup captured");

  await page.getByRole("button", { name: /Joe's Farm Grill/ }).click();
  const details = page.locator(".expand");
  await details.waitFor({ state: "visible" });
  pass("Human mobile brand row expanded");

  const offer = "Birthday meal with photo ID";
  const draft = "https://example.org/rewards";
  const localUrl = page.getByLabel("Local spot URL");
  await localUrl.fill(draft);
  await page.route("**/api/verify", (route) =>
    route.fulfill({
      json: {
        offer,
        verdict: "FREE",
        quote: "Show your ID on your birthday.",
        sourceUrl: "https://example.org/rewards",
        cached: false,
        signupCutoff: "Walk in with ID",
        claimWindow: "On your birthday",
        verifiedAt: "2026-12-21",
        verifiedBy: "firecrawl",
      },
    }),
  );
  const verify = details.getByRole("button", { name: "Verify live with Firecrawl" });
  await verify.evaluate((button) => button.scrollIntoView({ block: "center" }));
  await verify.click();
  const card = details.locator(".verify-result");
  await card.waitFor({ timeout: 5000 });
  const firecrawlCredit = card.getByText("Verified live with Firecrawl");
  const source = card.getByRole("link", { name: "example.org" });
  await source.waitFor();
  const aboveDock = await waitUntilAboveDock(page, ".expand .verify-result");
  if (!(await details.getByText(offer, { exact: true }).isVisible())) {
    fail("Live verify returned an offer outside the expanded brand");
  } else if (!(await firecrawlCredit.isVisible())) {
    fail("Live verify result does not say it was verified live with Firecrawl");
  } else if (!(await source.isVisible())) {
    fail("Live verify result is missing its source link");
  } else if (!aboveDock) {
    fail("Live verify card is clipped behind the bottom dock");
  } else {
    pass("Live verify card, quote, and source sit above the dock");
  }
  if ((await localUrl.inputValue()) !== draft) {
    fail("Live verify overwrote the local URL");
  }
  await screenshot(page, "live-verify-mobile.png");

  const stop = page.getByRole("checkbox").first();
  await stop.click();
  const checked = await stop.getAttribute("aria-checked");
  if (checked !== "true") {
    fail(`Human mobile stop toggle did not check the row (aria-checked=${checked})`);
  } else {
    pass("Human mobile stop toggled on");
  }
  await page.getByText(/Route · 1 stop/).waitFor();

  await assertNoHorizontalOverflow(page, "Human mobile 390px after interactions");
  await context.close();
  return overflow;
}

async function proveMemberships(browser) {
  const page = await browser.newPage({ viewport: MOBILE, isMobile: true, hasTouch: true });
  attachErrorCollectors(page, "memberships");
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date("2026-12-21T12:00:00-07:00"));
  await page.goto(ORIGIN, { waitUntil: "networkidle" });

  const row = page.locator(".row").filter({ hasText: "Dutch Bros" });
  const tomorrow = row.getByText(/^tomorrow$/i);
  const add = row.getByRole("checkbox", { name: "Add Dutch Bros" });
  const memberships = page.locator(".chip-apps");
  const dialog = page.getByRole("dialog", { name: "My apps" });
  const done = dialog.getByRole("button", { name: "Done" });
  const receipt = page.getByRole("link", { name: "Receipt" });
  if (!(await tomorrow.isVisible())) {
    fail(`Dutch Bros should show TOMORROW for birthday signup, saw ${await row.locator(".badge").innerText()}`);
    await page.close();
    return;
  }
  await page.getByRole("button", { name: /^Sign up [0-9]+$/ }).click();
  await page.getByRole("heading", { name: "Welcome offers" }).waitFor();
  await page.getByRole("link", { name: "Get Culver's app" }).waitFor();
  await page.getByText(/25% off/).waitFor();
  await page.getByRole("button", { name: /^All [0-9]+$/ }).click();
  await row.locator(".row-main").click();
  await row.getByRole("link", { name: "Get Dutch Bros app" }).waitFor();
  if (await add.isVisible()) fail("A new Dutch Bros signup can select tomorrow's reward today");

  await memberships.click();
  await dialog.getByRole("checkbox", { name: "Dutch Bros", exact: true }).check();
  await assertNoHorizontalOverflow(page, "Restaurant apps picker");
  await screenshot(page, "memberships-mobile.png");
  await done.click();
  await add.waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await add.click();
  await page.getByRole("link", { name: /Route · 1 stop/ }).waitFor();
  const selected = new URL(await receipt.getAttribute("href"), ORIGIN);
  if (selected.searchParams.get("members") !== "dutch-bros") fail("Receipt missed the selected membership");
  if (selected.searchParams.get("stops") !== "dutch-bros") fail("Receipt missed Dutch Bros");

  const directions = await page.getByRole("link", { name: /Route · 1 stop/ }).getAttribute("href");
  await page.getByRole("button", { name: "Agent", exact: true }).click();
  const prompt = await page.locator(".agent-card").first().locator("pre").innerText();
  if (!directions || !prompt.includes(directions)) fail("Agent prompt lost the checked route");
  await page.getByRole("button", { name: "Human", exact: true }).click();

  await memberships.click();
  await dialog.getByRole("button", { name: "Clear all" }).click();
  await done.click();
  await tomorrow.waitFor();
  await page.getByText("Route · 0 stops").waitFor();
  if ((await receipt.getAttribute("href")).includes("dutch-bros")) {
    fail("Receipt kept Dutch Bros after clearing memberships");
  }
  await assertNoHorizontalOverflow(page, "Mobile offers after clearing memberships");
  await page.close();
}

async function proveHumanDesktop(browser) {
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  attachErrorCollectors(page, "human-desktop");
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Birthday Crawl" }).waitFor();
  await screenshot(page, "human-desktop.png");
  pass("Human desktop home view captured");
  await context.close();
}

async function proveFirstVisitStates(browser) {
  const context = await browser.newContext({
    viewport: MOBILE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  attachErrorCollectors(page, "first-visit");
  page.setDefaultTimeout(8000);
  await page.clock.setFixedTime(new Date("2026-12-21T12:00:00-07:00"));
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Birthday Crawl" }).waitFor();
  await page.getByText("Real birthday freebies for your date and city").waitFor();
  await page.getByRole("button", { name: "Pick your apps" }).waitFor();
  if (await page.getByText("/SKILL.md").count()) {
    fail("Human first visit still exposes /SKILL.md jargon");
  }
  await assertNoHorizontalOverflow(page, "Human mobile default first visit");
  await screenshot(page, "human-mobile-default.png");
  pass("human-mobile-default.png captured");

  await page.getByRole("button", { name: "Pick your apps" }).click();
  const dialog = page.getByRole("dialog", { name: "My apps" });
  await dialog.waitFor();
  const toggles = dialog.locator(".programs label");
  const toggleCount = await toggles.count();
  if (toggleCount < 16) {
    fail(`My apps picker showed ${toggleCount} chains, expected at least 16`);
  } else {
    pass(`My apps picker showed ${toggleCount} chains`);
  }
  await assertNoHorizontalOverflow(page, "Human mobile My apps picker");
  await screenshot(page, "human-mobile-my-apps.png");
  pass("human-mobile-my-apps.png captured");

  for (const name of ["Starbucks", "Chick-fil-A", "Dutch Bros", "Sephora", "Panera Bread"]) {
    await dialog.getByRole("checkbox", { name, exact: true }).check();
  }
  await dialog.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Pick your apps" }).waitFor({ state: "hidden" });
  pass("Pick your apps nudge hid after selecting apps");

  await page.getByRole("button", { name: /^Sign up [0-9]+$/ }).click();
  const signupRow = page.locator(".row").filter({ hasText: "Culver's" });
  await signupRow.locator(".row-main").click();
  await page.waitForTimeout(200);
  const signupCue = signupRow.getByText("Web signup. Your agent can enroll you.");
  await signupCue.waitFor();
  await signupCue.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await signupRow.getByRole("button", { name: "I have this app" }).waitFor();
  await assertNoHorizontalOverflow(page, "Human mobile expanded Sign up row");
  await screenshot(page, "human-mobile-expanded.png");
  pass("human-mobile-expanded.png captured");

  await signupRow.getByRole("button", { name: "I have this app" }).click();
  await page.getByRole("heading", { name: "Apps you already have" }).waitFor();
  await page.locator(".row").filter({ hasText: "Culver's" }).getByRole("checkbox", { name: "Add Culver's" }).waitFor();
  pass("I have this app moved Culver's into the active crawl");

  await context.close();
}

async function proveBottomLiveCheck(browser) {
  const page = await browser.newPage({ viewport: MOBILE, isMobile: true, hasTouch: true });
  attachErrorCollectors(page, "live-url");
  page.setDefaultTimeout(8000);
  await page.route("**/api/verify", (route) =>
    route.fulfill({
      json: {
        offer: "Birthday meal gift",
        verdict: "FREE",
        quote: "Dine-in only, with proof of I.D.",
        sourceUrl: "https://joesfarmgrill.com",
        cached: true,
        signupCutoff: "Walk in with ID",
        claimWindow: "On your birthday",
        verifiedAt: "2026-12-21",
        verifiedBy: "firecrawl",
      },
    }),
  );
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  const chip = page.getByRole("button", { name: "joesfarmgrill.com" });
  await chip.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await chip.click();
  const card = page.locator(".local-card .verify-result");
  await card.getByText("Cached Firecrawl result").waitFor();
  await card.getByRole("link", { name: "joesfarmgrill.com" }).waitFor();
  if ((await page.getByLabel("Local spot URL").inputValue()) !== "https://joesfarmgrill.com") {
    fail("Example URL chip did not fill the live check input");
  }
  if (!(await waitUntilAboveDock(page, ".local-card .verify-result"))) {
    fail("Bottom Firecrawl result is clipped behind the dock");
  } else {
    pass("Cached Firecrawl result at the bottom of the page clears the dock");
  }
  await assertNoHorizontalOverflow(page, "Human mobile live URL check");
  await page.close();
}

async function proveEmptyRoute(browser) {
  const page = await browser.newPage({ viewport: MOBILE, isMobile: true, hasTouch: true });
  attachErrorCollectors(page, "empty-route");
  page.setDefaultTimeout(8000);
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Change city/ }).click();
  const city = page.getByLabel("City");
  await city.fill("Austin, TX");
  await city.press("Enter");
  await page.getByText("No walk-in stops in this city.").waitFor();
  await page.getByRole("button", { name: "Try sample apps" }).click();
  await page.getByRole("link", { name: "Route · 4 stops" }).waitFor();
  await page.getByRole("heading", { name: "Apps you already have" }).waitFor();
  const receiptHref = await page.getByRole("link", { name: "Receipt" }).getAttribute("href");
  const stops = new URL(receiptHref, ORIGIN).searchParams.get("stops") ?? "";
  const missing = ["starbucks", "dutch-bros", "chick-fil-a", "sephora"].filter(
    (id) => !stops.split(",").includes(id),
  );
  if (missing.length > 0) fail(`Sample route receipt missed ${missing.join(", ")}`);
  if (await page.getByText("No walk-in stops in this city.").count()) {
    fail("Empty route nudge stayed after sample apps were selected");
  } else {
    pass("Sample apps built a 4-stop route outside Arizona");
  }
  await assertNoHorizontalOverflow(page, "Human mobile sample route");
  await page.close();
}

async function proveReceiptArtifact() {
  const receiptUrl =
    `${ORIGIN}/api/receipt?birthday=12-21&city=Gilbert%2C%20AZ` +
    `&stops=joes-farm-grill,starbucks,chick-fil-a,dutch-bros,sephora` +
    `&members=starbucks,chick-fil-a,dutch-bros,sephora`;
  const response = await fetch(receiptUrl);
  const buffer = Buffer.from(await response.arrayBuffer());
  const dest = path.join(ARTIFACTS_DIR, "receipt-5-stops.png");
  await writeFile(dest, buffer);
  if (response.status !== 200 || !String(response.headers.get("content-type") || "").includes("image/png")) {
    fail(`GET /api/receipt 5-stop PNG expected 200 image/png, got HTTP ${response.status}`);
    return;
  }
  await assertPng(dest, "receipt-5-stops.png", { width: 1080, height: 1350 });
}

async function proveAgentView(browser) {
  const context = await browser.newContext({
    viewport: MOBILE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  attachErrorCollectors(page, "agent-view");
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Agent", exact: true }).click();
  await page.getByRole("heading", { name: /Hand this to Grok Bot/ }).waitFor();
  await page.getByText("GET /SKILL.md").waitFor();
  await page.getByText("GET /api/health").waitFor();
  await page.getByText("Live scrape via Firecrawl").first().waitFor();
  await assertNoHorizontalOverflow(page, "Agent view 390px");
  await screenshot(page, "agent-view.png");
  pass("Agent view captured");
  await context.close();
}

async function main() {
  await mkdir(ARTIFACTS_DIR, { recursive: true });

  try {
    await access(path.join(ROOT, ".next", "BUILD_ID"));
  } catch {
    console.error("Production build missing. Run `npm run build` before `node scripts/pr-proof.mjs`.");
    process.exit(1);
  }

  const server = startProductionServer();
  let browser;

  const summary = {
    healthOk: false,
    healthLabel: "fail",
    skillOk: false,
    skillLabel: "fail",
    overflowOk: false,
    overflowLabel: "fail",
    health: null,
    skillBytes: 0,
  };

  try {
    const health = await waitForHealth();
    summary.health = health;
    summary.healthOk = true;
    summary.healthLabel = `200 ${health.status}`;
    pass(`GET /api/health 200 status=${health.status}`);

    const healthAgain = await fetchJson("/api/health");
    if (healthAgain.status !== 200 || healthAgain.json?.status !== "healthy") {
      fail(`GET /api/health expected 200 healthy JSON, got HTTP ${healthAgain.status} ${healthAgain.text}`);
      summary.healthOk = false;
      summary.healthLabel = `HTTP ${healthAgain.status}`;
    }

    const skill = await fetchText("/SKILL.md");
    summary.skillBytes = skill.text.trim().length;
    if (skill.status !== 200 || summary.skillBytes === 0) {
      fail(`GET /SKILL.md expected 200 non-empty, got HTTP ${skill.status} (${summary.skillBytes} bytes)`);
      summary.skillLabel = `HTTP ${skill.status}`;
    } else {
      summary.skillOk = true;
      summary.skillLabel = `200 · ${summary.skillBytes} bytes`;
      pass(`GET /SKILL.md 200 (${summary.skillBytes} bytes)`);
    }

    browser = await chromium.launch({ headless: true });
    const overflow = await proveHumanMobile(browser);
    summary.overflowOk = overflow.scrollWidth <= overflow.innerWidth;
    summary.overflowLabel = summary.overflowOk
      ? `scrollWidth ${overflow.scrollWidth} <= ${overflow.innerWidth}`
      : `scrollWidth ${overflow.scrollWidth} > ${overflow.innerWidth}`;
    await proveHumanDesktop(browser);
    await proveAgentView(browser);
    await proveMemberships(browser);
    await proveFirstVisitStates(browser);
    await proveBottomLiveCheck(browser);
    await proveEmptyRoute(browser);
    await proveReceiptArtifact();

    if (pageErrors.length > 0) {
      for (const error of pageErrors) fail(error);
    } else {
      pass("No console or page errors");
    }

    await renderComposite(browser, summary);
    pass("Composite visual-proof.png rendered");

    await assertPng(path.join(ARTIFACTS_DIR, "human-mobile.png"), "human-mobile.png");
    await assertPng(path.join(ARTIFACTS_DIR, "human-desktop.png"), "human-desktop.png");
    await assertPng(path.join(ARTIFACTS_DIR, "agent-view.png"), "agent-view.png");
    await assertPng(path.join(ARTIFACTS_DIR, "human-mobile-default.png"), "human-mobile-default.png");
    await assertPng(path.join(ARTIFACTS_DIR, "human-mobile-my-apps.png"), "human-mobile-my-apps.png");
    await assertPng(path.join(ARTIFACTS_DIR, "human-mobile-expanded.png"), "human-mobile-expanded.png");
    await assertPng(path.join(ARTIFACTS_DIR, "receipt-5-stops.png"), "receipt-5-stops.png", {
      width: 1080,
      height: 1350,
    });
    await assertPng(path.join(OUT_DIR, "visual-proof.png"), "visual-proof.png");

    await writeFile(
      path.join(ARTIFACTS_DIR, "proof-summary.json"),
      `${JSON.stringify(
        {
          origin: ORIGIN,
          health: summary.health,
          skillBytes: summary.skillBytes,
          overflow: summary.overflowLabel,
          pageErrors,
          failures,
          verdict: failures.length === 0 ? "pass" : "fail",
        },
        null,
        2,
      )}\n`,
    );
  } catch (error) {
    fail(error instanceof Error ? error.stack || error.message : String(error));
  } finally {
    if (browser) await browser.close().catch(() => {});
    await stopProductionServer(server);
  }

  if (failures.length > 0) {
    console.error(`\nPR proof failed (${failures.length}):`);
    for (const item of failures) console.error(`- ${item}`);
    process.exit(1);
  }

  console.log("\nPR proof passed. Artifacts in .prove-it/");
}

await main();
