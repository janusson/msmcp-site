#!/usr/bin/env node
/**
 * Rendered-page audit for the built site, driven over the Chrome DevTools
 * Protocol. Opt-in and not part of `make all`, because it needs a Chromium
 * binary and a running preview server.
 *
 * It answers the questions a static HTML check cannot:
 *
 *   - does the document scroll horizontally at phone, tablet and desktop widths?
 *   - does any element stick out past the viewport?
 *   - does the page report console errors or uncaught exceptions?
 *   - does the print stylesheet render without document overflow?
 *
 * It also writes screenshots so a human can look at the result, which is still
 * the only way to judge whether the design is any good.
 *
 *   make build && make preview        # in one terminal
 *   node scripts/check-render.mjs     # in another
 *
 * Environment: CHROME (binary path), BASE_URL (default http://localhost:4321),
 * SHOT_DIR (default $TMPDIR/msmcp-render).
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROUTES } from "../src/data/msmcp.mjs";

const CHROME = process.env.CHROME ?? "/Applications/Chromium.app/Contents/MacOS/Chromium";
const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const SHOT_DIR = process.env.SHOT_DIR ?? path.join(os.tmpdir(), "msmcp-render");
const PORT = 9333;
const VIEWPORTS = [
  { name: "mobile-narrow", width: 390, height: 844 },
  { name: "mobile", width: 430, height: 932 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 1000 },
  { name: "desktop-wide", width: 1920, height: 1080 },
];

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    `--remote-debugging-port=${PORT}`,
    "--user-data-dir=" + mkdtempSync(path.join(os.tmpdir(), "msmcp-chrome-")),
    "about:blank",
  ],
  { stdio: "ignore" },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDevtools() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await sleep(100);
  }
  throw new Error("Chromium did not expose a DevTools endpoint");
}

class Cdp {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
        else resolve(message.result);
        return;
      }
      const handlers = this.events.get(message.method) ?? [];
      for (const handler of handlers) handler(message.params);
    };
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.socket.onopen = resolve;
      this.socket.onerror = reject;
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  on(method, handler) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(handler);
  }

  once(method) {
    return new Promise((resolve) => {
      const handler = (params) => {
        const handlers = this.events.get(method) ?? [];
        this.events.set(
          method,
          handlers.filter((entry) => entry !== handler),
        );
        resolve(params);
      };
      this.on(method, handler);
    });
  }
}

/** Runs one route/viewport/media combination and returns its measurements. */
async function inspect(cdp, route, viewport, media, theme, shot = false) {
  const issues = [];
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: viewport.width < 700,
  });
  await cdp.send("Emulation.setEmulatedMedia", {
    media: media === "print" ? "print" : "screen",
    features: [{ name: "prefers-color-scheme", value: theme }],
  });

  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url: `${BASE_URL}${route.path}` });
  await loaded;
  await sleep(120);

  const { result } = await cdp.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const width = ${viewport.width};
      const doc = document.documentElement;
      const clipped = (el) => {
        for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
          const overflow = getComputedStyle(node).overflowX;
          if (overflow !== "visible") return true;
        }
        return false;
      };
      const offenders = [...document.querySelectorAll("body *")]
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ el, box }) => box.width > 0 && box.right > width + 1 && !clipped(el))
        .map(({ el, box }) => ({
          tag: el.tagName.toLowerCase(),
          cls: (el.className && String(el.className).slice(0, 60)) || "",
          right: Math.round(box.right),
        }))
        .slice(0, 5);
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        title: document.title,
        h1: document.querySelectorAll("h1").length,
        main: Boolean(document.querySelector("main#main")),
        offenders,
      };
    })()`,
  });

  const value = result.value;
  if (value.scrollWidth > viewport.width + 1) {
    issues.push(`document scrolls horizontally (${value.scrollWidth}px > ${viewport.width}px)`);
  }
  for (const offender of value.offenders) {
    issues.push(`<${offender.tag} class="${offender.cls}"> extends to ${offender.right}px`);
  }
  if (!value.main || !value.title.includes("MSMCP")) {
    throw new Error(
      `${route.path} did not render the site (title "${value.title}"). ` +
        "Start `make preview` first; BASE_URL is " +
        BASE_URL,
    );
  }
  if (media === "screen" && value.h1 !== 1) {
    issues.push(`expected one h1 for the route, found ${value.h1}`);
  }

  const background = await cdp.send("Runtime.evaluate", {
    returnByValue: true,
    expression: "getComputedStyle(document.body).backgroundColor",
  });
  let image;
  if (shot) {
    image = await cdp.send("Page.captureScreenshot", { format: "png" });
  }
  return { issues, value, background: background.result.value, shot: image?.data };
}

async function main() {
  mkdirSync(SHOT_DIR, { recursive: true });
  await waitForDevtools();
  const target = await (
    await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })
  ).json();
  const cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  const consoleErrors = [];
  cdp.on("Runtime.exceptionThrown", (params) => {
    consoleErrors.push(params.exceptionDetails?.text ?? "uncaught exception");
  });
  cdp.on("Log.entryAdded", (params) => {
    if (params.entry?.level === "error") consoleErrors.push(params.entry.text);
  });

  const failures = [];
  const slug = (routePath) => routePath.replace(/\W+/g, "").replace(/^$/, "home");
  const backgrounds = new Map();
  for (const viewport of VIEWPORTS) {
    for (const theme of ["dark", "light"]) {
      const { issues, background, shot } = await inspect(
        cdp,
        ROUTES[0],
        viewport,
        "screen",
        theme,
        viewport.width === 390 || viewport.width === 1920,
      );
      for (const issue of issues) failures.push(`/ ${viewport.name} ${theme}: ${issue}`);
      backgrounds.set(theme, background);
      if (shot) {
        writeFileSync(
          path.join(SHOT_DIR, `home-${viewport.name}-${theme}.png`),
          Buffer.from(shot, "base64"),
        );
      }
    }
  }
  // Emulated colour schemes must actually reach the page, or the light-theme
  // screenshots would silently be dark-theme copies.
  if (backgrounds.get("dark") === backgrounds.get("light")) {
    failures.push(`colour-scheme emulation did not change the canvas (${backgrounds.get("dark")})`);
  }

  for (const route of ROUTES) {
    for (const viewport of VIEWPORTS) {
      const { issues } = await inspect(cdp, route, viewport, "screen", "dark");
      for (const issue of issues) failures.push(`${route.path} ${viewport.name}: ${issue}`);
    }
    const desktop = await inspect(cdp, route, VIEWPORTS[3], "screen", "dark", true);
    for (const issue of desktop.issues) failures.push(`${route.path} desktop: ${issue}`);
    if (desktop.shot) {
      writeFileSync(
        path.join(SHOT_DIR, `${slug(route.path)}.png`),
        Buffer.from(desktop.shot, "base64"),
      );
    }
    // A representative phone screenshot too: reference tables are widest here.
    const phone = await inspect(cdp, route, VIEWPORTS[0], "screen", "light", true);
    for (const issue of phone.issues) failures.push(`${route.path} mobile-narrow: ${issue}`);
    if (phone.shot) {
      writeFileSync(
        path.join(SHOT_DIR, `${slug(route.path)}-mobile.png`),
        Buffer.from(phone.shot, "base64"),
      );
    }
    const printed = await inspect(
      cdp,
      route,
      { name: "print", width: 816, height: 1056 },
      "print",
      "light",
      true,
    );
    for (const issue of printed.issues) failures.push(`${route.path} print: ${issue}`);
    if (printed.shot) {
      writeFileSync(
        path.join(SHOT_DIR, `print-${slug(route.path)}.png`),
        Buffer.from(printed.shot, "base64"),
      );
    }
  }

  for (const error of consoleErrors) failures.push(`console: ${error}`);

  console.log(`check-render: ${ROUTES.length} routes × ${VIEWPORTS.length} viewports`);
  console.log(`check-render: screenshots in ${SHOT_DIR}`);
  if (failures.length) {
    for (const failure of failures) console.error(`  FAIL  ${failure}`);
    console.error(`check-render: ${failures.length} rendered issue(s).`);
    process.exitCode = 1;
  } else {
    console.log("check-render: no horizontal overflow or console errors detected.");
  }
}

try {
  await main();
} finally {
  chrome.kill();
}
