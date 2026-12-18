#!/usr/bin/env node
/**
 * Post-build contract, security, and accessibility checks for the MSMCP site.
 *
 * The site is a small set of static documentation routes, so the verifier works
 * in two passes:
 *
 *   1. `analyzePage` runs per route: landmarks, heading order, anchors, metadata,
 *      link and active-content hygiene, and the inline-whitespace defect class.
 *   2. `analyzeDist` cross-checks the routes against each other and against the
 *      single-source data module: every registered tool, tolerance, default,
 *      adduct, format, validation status and captured scientific value must
 *      still be on the page that documents it.
 *
 * Pure helpers are exported so `tests/site-contracts.test.mjs` can exercise
 * positive and negative cases without a build.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  ACQUISITION_FORMATS,
  ADDUCTS,
  CAUTIONS,
  ENV_VARS,
  EXAMPLE_ROOT,
  INSTRUMENT_CLASSES,
  LIBRARY_FORMATS,
  RELEASE,
  ROUTES,
  SERVER_ARGS,
  SERVER_COMMAND,
  TOOLS,
  TOOL_COUNT,
  VALIDATION_CAPABILITIES,
  VALUES,
} from "../src/data/msmcp.mjs";

export const CANONICAL_ORIGIN = "https://msmcp.dev";
export const MAX_PAGE_BYTES = 120 * 1024;

export const TRUSTED_EXTERNAL_PATHS = new Map([
  ["github.com", "/janusson"],
  ["pypi.org", "/project/msmcp"],
  ["ericjanusson.ca", "/projects"],
  ["docs.astral.sh", "/"],
  ["opencode.ai", "/docs"],
  ["developers.openai.com", "/codex"],
  ["code.visualstudio.com", "/docs"],
  ["code.claude.com", "/docs"],
  ["modelcontextprotocol.io", "/"],
  ["fonts.googleapis.com", "/"],
  ["fonts.gstatic.com", "/"],
]);

/** The dist-relative HTML file a route builds to. */
export function pageFile(routePath) {
  return routePath === "/" ? "index.html" : `${routePath.replace(/^\/|\/$/g, "")}/index.html`;
}

export function isTrustedExternalUrl(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;

  const allowedPath = TRUSTED_EXTERNAL_PATHS.get(url.hostname);
  // Compare normalized paths at a segment boundary, never a raw URL prefix.
  return (
    allowedPath !== undefined &&
    (allowedPath === "/" ||
      url.pathname === allowedPath ||
      url.pathname.startsWith(`${allowedPath}/`))
  );
}

// The HTML attribute grammar. Attribute values may be double-quoted, single-
// quoted or unquoted, and `/` separates the tag name from the first attribute
// just as whitespace does (`<svg/onload=…>` is a start tag with an `onload`
// attribute, not a self-closing `svg`). Both patterns are built from these
// pieces so a scanner sees the markup a browser sees instead of only its
// prettiest spelling.
const UNQUOTED_VALUE = "[^\\s\"'=<>`]+";
const ATTRIBUTE = `[^\\s"'>/=]+(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|${UNQUOTED_VALUE}))?`;
const START_TAG_RE = new RegExp(`<([a-z][a-z0-9:-]*)((?:[\\s/]+${ATTRIBUTE})*)\\s*/?>`, "gi");
const ATTRIBUTE_RE = new RegExp(
  `([^\\s"'>/=]+)(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|(${UNQUOTED_VALUE})))?`,
  "g",
);

/** Parses every start tag in `html` into its name, raw source, and attributes. */
export function parseStartTags(html) {
  return [...html.matchAll(START_TAG_RE)].map((tag) => {
    const attrs = new Map();
    for (const attribute of tag[2].matchAll(ATTRIBUTE_RE)) {
      const name = attribute[1].toLowerCase();
      // First occurrence wins, as in a browser's HTML parser.
      if (!attrs.has(name)) attrs.set(name, attribute[2] ?? attribute[3] ?? attribute[4] ?? "");
    }
    return { name: tag[1].toLowerCase(), raw: tag[0], attrs };
  });
}

/** Parses JSON from the `<code>` element enclosing `marker`. */
export function parseJsonCodeBlock(html, marker) {
  const idx = html.indexOf(marker);
  if (idx === -1) return undefined;
  const tagStart = html.lastIndexOf("<code", idx);
  const contentStart = html.indexOf(">", tagStart) + 1;
  const contentEnd = html.indexOf("</code>", idx);
  if (tagStart === -1 || contentStart <= 0 || contentEnd === -1) return undefined;
  try {
    return JSON.parse(
      html.slice(contentStart, contentEnd).replaceAll("&quot;", '"').replaceAll("&amp;", "&"),
    );
  } catch {
    return undefined;
  }
}

/** Extracts local asset paths referenced by HTML metadata, styles, and media tags. */
export function extractLocalAssetPaths(html) {
  const tags = parseStartTags(html);
  const metaContent = (key) =>
    tags
      .find(
        (tag) =>
          tag.name === "meta" &&
          (tag.attrs.get("property") ?? tag.attrs.get("name")) === key &&
          tag.attrs.has("content"),
      )
      ?.attrs.get("content");

  const refs = [
    metaContent("og:image"),
    metaContent("twitter:image"),
    ...tags
      .filter(
        (tag) =>
          tag.name === "link" &&
          /(?:^|\s)(?:icon|stylesheet|apple-touch-icon)(?:\s|$)/i.test(tag.attrs.get("rel") ?? ""),
      )
      .map((tag) => tag.attrs.get("href")),
    ...tags
      .filter((tag) => (tag.name === "img" || tag.name === "source") && tag.attrs.has("src"))
      .map((tag) => tag.attrs.get("src")),
  ].filter((ref) => typeof ref === "string" && !ref.startsWith("data:"));

  const siteOrigin = /^https?:\/\/[^/"']+/.exec(metaContent("og:url") ?? "")?.[0] ?? "";
  const localPaths = [];
  for (const ref of refs) {
    if (siteOrigin && ref.startsWith(siteOrigin)) {
      localPaths.push(ref.slice(siteOrigin.length));
    } else if (ref.startsWith("/")) {
      localPaths.push(ref);
    }
  }
  return [...new Set(localPaths)];
}

/** Plain text of an HTML fragment, for comparing prose contracts. */
export function textOf(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Runs the per-route structure, metadata, security and accessibility assertions. */
export function analyzePage(html, route) {
  const checks = [];
  const check = (name, condition, detail = "") => {
    checks.push({ name: `${route.path} — ${name}`, pass: Boolean(condition), detail });
  };

  const tags = parseStartTags(html);
  const presentAttrs = (tag, ...names) =>
    names.map((name) => [name, tag.attrs.get(name)]).filter(([, value]) => value !== undefined);

  // ---- structure & metadata ------------------------------------------------
  const h1s = html.match(/<h1\b/gi) ?? [];
  check("exactly one <h1>", h1s.length === 1, `found ${h1s.length}`);
  check("lang attribute on <html>", /<html[^>]+lang="[a-z-]+"/i.test(html));
  check("meta description present", /<meta\s+name="description"\s+content="[^"]{50,}"/i.test(html));

  const ids = tags.map((tag) => tag.attrs.get("id")).filter(Boolean);
  const duplicateIds = [...new Set(ids.filter((id, idx) => ids.indexOf(id) !== idx))];
  check(
    `no duplicate id attributes (${ids.length} checked)`,
    duplicateIds.length === 0,
    duplicateIds.join(", "),
  );

  const headings = [...html.matchAll(/<(h[1-6])\b[^>]*>/gi)].map((m) => Number(m[1][1]));
  const headingJumps = [];
  if (headings.length === 0 || headings[0] !== 1) {
    headingJumps.push(`first heading is h${headings[0] ?? "none"}`);
  }
  for (let i = 1; i < headings.length; i += 1) {
    if (headings[i] - headings[i - 1] > 1)
      headingJumps.push(`h${headings[i - 1]} -> h${headings[i]}`);
  }
  check(
    `heading hierarchy does not skip levels (${headings.length} headings)`,
    headingJumps.length === 0,
    headingJumps.join(", "),
  );

  const canonical = tags
    .find((tag) => tag.name === "link" && tag.attrs.get("rel") === "canonical")
    ?.attrs.get("href");
  const ogUrl = tags
    .find((tag) => tag.name === "meta" && tag.attrs.get("property") === "og:url")
    ?.attrs.get("content");
  const expectedUrl = `${CANONICAL_ORIGIN}${route.path}`;
  check(
    "canonical and og:url match the site origin and route",
    canonical === expectedUrl && ogUrl === expectedUrl,
    `canonical=${canonical ?? "missing"}; og:url=${ogUrl ?? "missing"}`,
  );

  const ogImage = tags
    .find((tag) => tag.name === "meta" && tag.attrs.get("property") === "og:image")
    ?.attrs.get("content");
  const twitterImage = tags
    .find((tag) => tag.name === "meta" && tag.attrs.get("name") === "twitter:image")
    ?.attrs.get("content");
  check(
    "og:image and twitter:image match the canonical asset",
    ogImage === `${CANONICAL_ORIGIN}/og.png` && twitterImage === ogImage,
    `og:image=${ogImage ?? "missing"}; twitter:image=${twitterImage ?? "missing"}`,
  );

  const titleTag = /<title>([^<]+)<\/title>/i.exec(html)?.[1] ?? "";
  check("page title is present and names MSMCP", titleTag.includes("MSMCP"), titleTag);

  // ---- landmarks & navigation accessibility --------------------------------
  check(
    'skip link targets focusable <main id="main" tabindex="-1">',
    /<a\b[^>]*class="skip-link"[^>]*href="#main"/i.test(html) &&
      /<main\b[^>]*\bid="main"[^>]*\btabindex="-1"/i.test(html),
  );

  const navTags = tags.filter((tag) => tag.name === "nav");
  const navLabels = navTags.map((tag) => tag.attrs.get("aria-label") ?? "").filter(Boolean);
  check(
    `every <nav> has a distinct aria-label (${navTags.length} checked)`,
    navTags.length > 0 &&
      navLabels.length === navTags.length &&
      new Set(navLabels).size === navLabels.length,
    `labels=${navLabels.join(", ") || "none"}`,
  );

  const currentLinks = tags.filter((tag) => tag.attrs.get("aria-current") === "page");
  check(
    "the current route is marked with aria-current",
    currentLinks.length === 1 && currentLinks[0].attrs.get("href") === route.path,
    currentLinks.map((tag) => tag.attrs.get("href")).join(", "),
  );

  // ---- in-page anchors -----------------------------------------------------
  const idSet = new Set(ids);
  const anchors = tags
    .map((tag) => tag.attrs.get("href"))
    .filter((href) => typeof href === "string" && href.startsWith("#"))
    .map((href) => href.slice(1));
  const deadAnchors = [...new Set(anchors)].filter((anchor) => anchor === "" || !idSet.has(anchor));
  check(
    `every in-page anchor resolves (${new Set(anchors).size} targets)`,
    deadAnchors.length === 0,
    deadAnchors.map((anchor) => `#${anchor}`).join(", "),
  );

  // ---- link & active-content security hygiene ------------------------------
  const emptyTargets = tags.flatMap((tag) =>
    presentAttrs(tag, "href", "src")
      .filter(([, value]) => value === "")
      .map(([name]) => `${tag.name}[${name}]`),
  );
  check("no empty href or src attributes", emptyTargets.length === 0, emptyTargets.join(", "));

  const dangerousUris = tags.flatMap((tag) =>
    presentAttrs(tag, "href", "src")
      .filter(([, value]) => /^\s*(?:javascript:|vbscript:|data:text\/html)/i.test(value))
      .map(([name, value]) => `${tag.name}[${name}="${value.trim().slice(0, 40)}"]`),
  );
  check(
    "no dangerous javascript:, vbscript:, or data:text/html URIs",
    dangerousUris.length === 0,
    dangerousUris.slice(0, 3).join(", "),
  );

  const scriptTags = html.match(/<script\b/gi) ?? [];
  check("no <script> elements in HTML", scriptTags.length === 0, `found ${scriptTags.length}`);

  const eventHandlerTags = tags
    .filter((tag) => [...tag.attrs.keys()].some((name) => /^on[a-z]+$/.test(name)))
    .map((tag) => tag.raw.slice(0, 60));
  check(
    "no inline DOM event handler attributes",
    eventHandlerTags.length === 0,
    eventHandlerTags.slice(0, 3).join(", "),
  );

  const isResourceLink = (tag) =>
    tag.name === "link" &&
    /(?:^|\s)(?:stylesheet|preconnect)(?:\s|$)/i.test(tag.attrs.get("rel") ?? "");
  const external = tags
    .filter((tag) => (tag.name === "a" || isResourceLink(tag)) && tag.attrs.has("href"))
    .map((tag) => ({ href: tag.attrs.get("href"), attrs: tag.attrs }))
    // Canonical metadata and in-page fragments are checked separately.
    .filter((link) => /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link.href.trim()));
  const insecure = external.filter((link) => /^http:/i.test(link.href.trim()));
  check("no insecure http:// links", insecure.length === 0, insecure.map((l) => l.href).join(", "));

  const unrel = external.filter(
    ({ attrs }) =>
      (attrs.get("target") ?? "").toLowerCase() === "_blank" &&
      !/\bnoopener\b/i.test(attrs.get("rel") ?? ""),
  );
  check(
    `target="_blank" links carry rel="noopener" (${external.length} external links)`,
    unrel.length === 0,
    unrel.map((l) => l.href).join(", "),
  );

  const offRepo = external.filter((link) => !isTrustedExternalUrl(link.href));
  check(
    "every external link points at a known-in-good-faith host",
    offRepo.length === 0,
    offRepo.length
      ? `expected credential-free HTTPS URLs on allowlisted hosts and path segments: ${offRepo.map((l) => l.href).join(", ")}`
      : "",
  );

  // ---- keyboard access to scrollable regions -------------------------------
  const scrollable = tags.filter(
    (tag) =>
      ["pre", "div", "table"].includes(tag.name) &&
      /mono-block|overflow-x-auto|table-scroll/.test(tag.attrs.get("class") ?? "") &&
      !/whitespace-pre-wrap/.test(tag.attrs.get("class") ?? ""),
  );
  const unfocusable = scrollable.filter((tag) => tag.attrs.get("tabindex") !== "0");
  check(
    `scrollable regions are keyboard reachable (${scrollable.length} checked)`,
    unfocusable.length === 0,
    unfocusable
      .slice(0, 2)
      .map((tag) => tag.raw.slice(0, 60))
      .join(" | "),
  );

  // ---- fonts ---------------------------------------------------------------
  const fontHref = /fonts\.googleapis\.com\/css2\?([^"]+)/.exec(html)?.[1] ?? "";
  check(
    "monospace face ships a real 600 weight",
    /Source\+Code\+Pro:wght@400;500;600/.test(fontHref) && !/JetBrains\+Mono/.test(fontHref),
    fontHref.slice(0, 90),
  );

  // ---- section nesting inside <main> ---------------------------------------
  const mainMatch = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
  const mainHtml = mainMatch?.[1] ?? "";
  let sectionDepth = 0;
  const nestedSections = [];
  for (const tag of mainHtml.matchAll(/<(\/?)section\b([^>]*)>/gi)) {
    if (tag[1] === "/") {
      sectionDepth -= 1;
    } else {
      if (sectionDepth > 0) nestedSections.push(tag[2].trim().slice(0, 40));
      sectionDepth += 1;
    }
  }
  check(
    "page sections are not nested inside one another",
    Boolean(mainMatch) && sectionDepth === 0 && nestedSections.length === 0,
    `depth=${sectionDepth}; nested=${nestedSections.join(", ") || "none"}`,
  );

  // ---- inline-boundary whitespace ------------------------------------------
  const INLINE = "span|code|a|em|strong|b|i|sup|sub|abbr|kbd|samp|var|time|mark|small";
  const visible = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  const welded = [];
  for (const re of [
    // `foo<a …>bar` and `foo,<code>bar`: text touching an opening inline tag.
    new RegExp(String.raw`[A-Za-z0-9,.;:)\]-]<(?:${INLINE})\b[^>]*>(?=[A-Za-z0-9])`, "g"),
    // `foo</code>bar`: text touching a closing inline tag.
    new RegExp(String.raw`[A-Za-z0-9]</(?:${INLINE})>(?=[A-Za-z0-9])`, "g"),
  ]) {
    // Deliberately not scanned: `foo</span><code>bar`, where two inline elements
    // touch with no text between them. Whether those words weld is a layout
    // question — the page's flex rows put `gap` between sibling spans — and a
    // raw-HTML rule cannot see that.
    for (const m of visible.matchAll(re)) {
      welded.push(visible.slice(Math.max(0, m.index - 30), m.index + 44).replace(/\s+/g, " "));
    }
  }
  check(
    "no words welded together across an inline tag boundary",
    welded.length === 0,
    welded.slice(0, 4).join(" || "),
  );

  // ---- rendering accidents -------------------------------------------------
  check(
    "no template leaks in the output",
    !/\b(undefined|\[object Object\]|NaN)\b/.test(html.replace(/<!--[\s\S]*?-->/g, "")),
  );
  check("no whitespace before punctuation after closing links", !/<\/a>\s+[.,]/.test(visible));
  check(
    "no machine-specific absolute paths",
    !/\/(?:Users|home|private\/tmp|root)\/[A-Za-z0-9._-]+/.test(visible),
  );

  const bytes = Buffer.byteLength(html);
  check(
    `page is under ${MAX_PAGE_BYTES / 1024} KB (${(bytes / 1024).toFixed(1)} KB)`,
    bytes < MAX_PAGE_BYTES,
  );

  return { checks, bytes };
}

/** Parses `<tr data-<attr>="key">…</tr>` rows into key and cell text. */
export function dataRows(html, attr) {
  return [...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)]
    .map((match) => {
      const tagAttrs = /<tr\b([^>]*)>/i.exec(match[0])?.[1] ?? "";
      const key = new RegExp(`(?:^|\\s)${attr}="([^"]+)"`, "i").exec(tagAttrs)?.[1];
      if (key === undefined) return undefined;
      const cells = [...match[0].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) =>
        textOf(cell[1]),
      );
      return { key, cells };
    })
    .filter(Boolean);
}

/** Walks `dir` recursively and returns relative paths. */
function listFilesRecursive(dir, prefix = "") {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(path.join(dir, entry.name), rel));
    } else {
      files.push(rel);
    }
  }
  return files;
}

/** Verifies the built `dist/` directory as a whole. */
export function analyzeDist(distDir = "dist") {
  const indexPath = path.join(distDir, "index.html");
  if (!existsSync(indexPath)) {
    throw new Error(
      `No build to verify: ${indexPath} does not exist. Run \`npm run build\` first.`,
    );
  }

  const checks = [];
  const check = (name, condition, detail = "") => {
    checks.push({ name, pass: Boolean(condition), detail });
  };

  const pages = new Map();
  let totalBytes = 0;
  for (const route of ROUTES) {
    const file = path.join(distDir, pageFile(route.path));
    if (!existsSync(file)) {
      check(`route ${route.path} was built`, false, `${pageFile(route.path)} missing`);
      continue;
    }
    const html = readFileSync(file, "utf8");
    pages.set(route.path, html);
    const result = analyzePage(html, route);
    checks.push(...result.checks);
    totalBytes += result.bytes;
  }

  const page = (routePath) => pages.get(routePath) ?? "";
  const toolsHtml = page("/tools/");
  const inputsHtml = page("/inputs/");
  const securityHtml = page("/security/");
  const validationHtml = page("/validation/");
  const indexHtml = page("/");
  const getStartedHtml = page("/get-started/");
  const workflowsHtml = page("/workflows/");
  const interpretationHtml = page("/interpretation/");
  const tutorialsHtml = page("/tutorials/");
  const allHtml = [...pages.values()].join("\n");

  // ---- every route is reachable and has a unique title --------------------
  const titles = ROUTES.map(
    (route) => /<title>([^<]+)<\/title>/i.exec(page(route.path))?.[1] ?? "",
  );
  check(
    `every route has a unique title (${titles.length} checked)`,
    titles.every(Boolean) && new Set(titles).size === titles.length,
    titles.filter((title, i) => titles.indexOf(title) !== i).join(", "),
  );
  const navOnEveryPage = ROUTES.every((route) =>
    parseStartTags(page(route.path)).some(
      (tag) => tag.name === "nav" && tag.attrs.get("aria-label") === "Primary",
    ),
  );
  check("the primary navigation exists on every page", navOnEveryPage);
  const landingTags = parseStartTags(indexHtml);
  const linkedRoutes = ROUTES.filter((route) =>
    landingTags.some((tag) => tag.attrs.get("href") === route.path),
  );
  check(
    `the landing page links every route (${linkedRoutes.length}/${ROUTES.length})`,
    linkedRoutes.length === ROUTES.length,
    ROUTES.filter((r) => !linkedRoutes.includes(r))
      .map((r) => r.path)
      .join(", "),
  );

  // ---- cross-page links resolve -------------------------------------------
  const idMap = new Map();
  for (const [routePath, html] of pages) {
    idMap.set(
      routePath,
      new Set(
        parseStartTags(html)
          .map((tag) => tag.attrs.get("id"))
          .filter(Boolean),
      ),
    );
  }
  const brokenInternal = [];
  for (const [routePath, html] of pages) {
    for (const href of new Set(
      parseStartTags(html)
        .map((tag) => tag.attrs.get("href"))
        .filter((value) => typeof value === "string" && value.startsWith("/")),
    )) {
      const target = href.split("#")[0];
      const fragment = href.includes("#") ? href.split("#")[1] : "";
      // Assets (`/favicon.svg`, the built stylesheet) are checked separately.
      // Every page route is `/` or ends with a trailing slash.
      if (target !== "/" && !target.endsWith("/")) continue;
      if (!idMap.has(target)) {
        brokenInternal.push(`${routePath} -> ${href} (no such route)`);
        continue;
      }
      if (fragment && !idMap.get(target).has(fragment)) {
        brokenInternal.push(`${routePath} -> ${href} (no such anchor)`);
      }
    }
  }
  check(
    `every internal route and anchor link resolves (${pages.size} pages checked)`,
    brokenInternal.length === 0,
    brokenInternal.slice(0, 5).join("; "),
  );

  // ---- registered tool inventory ------------------------------------------
  // Tool entries are `<article data-tool>` blocks, not table rows: each carries a
  // call and its own reference list, which reads better at every width.
  const toolBlocks = [
    ...toolsHtml.matchAll(/<article\b[^>]*data-tool="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g),
  ].map((match) => ({ key: match[1], body: match[2] }));
  const toolNames = toolBlocks.map((block) => block.key);
  check(
    `tools page has exactly one entry per registered tool (${TOOL_COUNT} tools)`,
    toolNames.length === TOOLS.length &&
      new Set(toolNames).size === TOOLS.length &&
      TOOLS.every((tool) => toolNames.includes(tool.name)) &&
      toolNames.every((name) => TOOLS.some((tool) => tool.name === name)),
    `missing: ${
      TOOLS.filter((t) => !toolNames.includes(t.name))
        .map((t) => t.name)
        .join(", ") || "none"
    }`,
  );
  const emptyCalls = toolBlocks
    .filter((block) => {
      const call = /<code>([^<]*)<\/code>/.exec(block.body)?.[1];
      return !call || !call.includes("(");
    })
    .map((block) => block.key);
  check(
    "every tool row carries a call with arguments",
    emptyCalls.length === 0,
    emptyCalls.join(", "),
  );
  check(
    "the documented tool count matches the registered surface",
    toolsHtml.includes(`${TOOL_COUNT} tools`) && indexHtml.includes(`${TOOL_COUNT} tools`),
    `expected ${TOOL_COUNT} tools`,
  );

  const taskBlocks = [
    ...toolsHtml.matchAll(/<article\b[^>]*data-task="([^"]+)"[^>]*data-tools="([^"]+)"/g),
  ];
  const unknownTaskTools = taskBlocks.flatMap((block) =>
    block[2]
      .split(/\s+/)
      .filter((name) => name && !TOOLS.some((tool) => tool.name === name))
      .map((name) => `${block[1]}:${name}`),
  );
  check(
    `every task group names only registered tools (${taskBlocks.length} tasks)`,
    taskBlocks.length >= 10 && unknownTaskTools.length === 0,
    unknownTaskTools.join(", "),
  );

  // ---- instrument-class defaults ------------------------------------------
  const classRows = dataRows(toolsHtml, "data-instrument-class");
  const classProblems = [];
  if (classRows.length !== INSTRUMENT_CLASSES.length) {
    classProblems.push(`found ${classRows.length} rows, expected ${INSTRUMENT_CLASSES.length}`);
  }
  for (const expected of INSTRUMENT_CLASSES) {
    const rows = classRows.filter((row) => row.key === expected.name);
    if (rows.length !== 1) {
      classProblems.push(`${expected.name}: ${rows.length} rows`);
      continue;
    }
    const [label, precursor, ms2] = rows[0].cells;
    if (!new RegExp(`^${expected.name}(?:\\s|$)`).test(label ?? "")) {
      classProblems.push(`${expected.name}: unexpected label "${label}"`);
    }
    [expected.precursor, expected.ms2].forEach((want, i) => {
      const got = [precursor, ms2][i];
      if (got !== want)
        classProblems.push(`${expected.name}: expected "${want}", got "${got ?? ""}"`);
    });
  }
  check(
    `instrument-class cells match the released defaults (${INSTRUMENT_CLASSES.length} rows)`,
    classProblems.length === 0,
    classProblems.join("; "),
  );

  // ---- environment defaults ------------------------------------------------
  const envRows = dataRows(securityHtml, "data-env-var");
  const envProblems = [];
  if (envRows.length !== ENV_VARS.length) {
    envProblems.push(`found ${envRows.length} rows, expected ${ENV_VARS.length}`);
  }
  for (const expected of ENV_VARS) {
    const rows = envRows.filter((row) => row.key === expected.name);
    if (rows.length !== 1) {
      envProblems.push(`${expected.name}: ${rows.length} rows`);
      continue;
    }
    const [name, defaultVal] = rows[0].cells;
    if (name !== expected.name) envProblems.push(`${expected.name}: name cell is "${name ?? ""}"`);
    if (defaultVal !== expected.defaultVal) {
      envProblems.push(
        `${expected.name}: expected "${expected.defaultVal}", got "${defaultVal ?? ""}"`,
      );
    }
  }
  check(
    `configuration defaults match the released values (${ENV_VARS.length} rows)`,
    envProblems.length === 0,
    envProblems.join("; "),
  );

  // ---- adducts -------------------------------------------------------------
  const listedAdducts = [...toolsHtml.matchAll(/data-adduct="([^"]+)"/g)].map((m) => m[1]);
  check(
    `the ${ADDUCTS.length} canonical adducts are listed exactly, in order`,
    listedAdducts.length === ADDUCTS.length &&
      ADDUCTS.every((adduct, i) => listedAdducts[i] === adduct),
    `expected ${ADDUCTS.join(", ")}; got ${listedAdducts.join(", ")}`,
  );

  // ---- format matrices -----------------------------------------------------
  const acquisitionRows = dataRows(inputsHtml, "data-acquisition-format");
  const libraryRows = dataRows(inputsHtml, "data-library-format");
  check(
    `acquisition format matrix covers every documented format (${ACQUISITION_FORMATS.length})`,
    acquisitionRows.length === ACQUISITION_FORMATS.length &&
      ACQUISITION_FORMATS.every((format) => acquisitionRows.some((row) => row.key === format.id)),
    acquisitionRows.map((row) => row.key).join(", "),
  );
  check(
    `library format matrix covers every documented format (${LIBRARY_FORMATS.length})`,
    libraryRows.length === LIBRARY_FORMATS.length &&
      LIBRARY_FORMATS.every((format) => libraryRows.some((row) => row.key === format.id)),
    libraryRows.map((row) => row.key).join(", "),
  );

  // ---- validation statuses -------------------------------------------------
  const validationRows = dataRows(validationHtml, "data-validation-capability");
  const validationProblems = [];
  for (const expected of VALIDATION_CAPABILITIES) {
    const rows = validationRows.filter((row) => row.key === expected.id);
    if (rows.length !== 1) {
      validationProblems.push(`${expected.id}: ${rows.length} rows`);
      continue;
    }
    if (!rows[0].cells.includes(expected.status)) {
      validationProblems.push(`${expected.id}: missing ${expected.status}`);
    }
  }
  check(
    `validation matrix reports the upstream status for every capability (${VALIDATION_CAPABILITIES.length})`,
    validationRows.length === VALIDATION_CAPABILITIES.length && validationProblems.length === 0,
    validationProblems.join("; "),
  );

  // ---- cautions appear where the data module requires them -----------------
  const missingCautions = [];
  for (const caution of CAUTIONS) {
    for (const file of caution.pages) {
      const routePath = ROUTES.find((route) => pageFile(route.path) === file)?.path;
      const html = routePath ? page(routePath) : "";
      if (!textOf(html).includes(textOf(caution.text))) {
        missingCautions.push(`${file}: ${caution.id}`);
      }
    }
  }
  check(
    `every required caution appears on its pages (${CAUTIONS.length} cautions)`,
    missingCautions.length === 0,
    missingCautions.join(", "),
  );

  // ---- captured scientific values ------------------------------------------
  const scienceProblems = [];
  const expectOn = (html, needle, where) => {
    if (!html.includes(needle)) scienceProblems.push(`${where}: missing "${needle}"`);
  };
  for (const peak of VALUES.isotope.peaks) {
    expectOn(allHtml, peak.mz, "isotope m/z");
    expectOn(allHtml, peak.abundance, "isotope abundance");
  }
  expectOn(allHtml, VALUES.isotope.monoisotopic, "monoisotopic mass");
  expectOn(allHtml, VALUES.adduct.shift, "adduct shift");
  expectOn(allHtml, VALUES.precursorPass.error, "passing mass error");
  expectOn(allHtml, VALUES.precursorReject.error, "rejected mass error");
  expectOn(interpretationHtml, VALUES.cosine.score, "cosine score");
  expectOn(workflowsHtml, VALUES.caffeine.listRow.precursor, "caffeine precursor");
  expectOn(workflowsHtml, VALUES.caffeine.report.score, "caffeine score");
  expectOn(workflowsHtml, VALUES.caffeine.report.formula, "caffeine formula");
  expectOn(workflowsHtml, VALUES.caffeine.querySha256, "query digest");
  expectOn(workflowsHtml, VALUES.caffeine.librarySha256, "library digest");
  for (const peak of VALUES.caffeineIsotope.peaks) {
    expectOn(tutorialsHtml, peak.mz, "tutorial caffeine isotope m/z");
    expectOn(tutorialsHtml, peak.abundance, "tutorial caffeine isotope abundance");
  }
  expectOn(tutorialsHtml, VALUES.massFeature.monoisotopic, "tutorial mass-feature mass");
  expectOn(tutorialsHtml, VALUES.massFeature.protonatedMz, "tutorial protonated m/z");
  expectOn(tutorialsHtml, VALUES.massFeature.passError, "tutorial passing error");
  expectOn(tutorialsHtml, VALUES.massFeature.rejectError, "tutorial rejected error");
  expectOn(tutorialsHtml, VALUES.sodiumAdduct.shift, "tutorial sodium shift");
  expectOn(tutorialsHtml, VALUES.doublyChargedAdduct.shift, "tutorial doubly charged shift");
  expectOn(tutorialsHtml, VALUES.ambiguous.eligibility, "tutorial ambiguous eligibility");
  for (const hit of VALUES.ambiguous.hits) {
    expectOn(tutorialsHtml, hit.compound, "tutorial ambiguous compound");
    expectOn(tutorialsHtml, hit.score, "tutorial ambiguous score");
  }
  expectOn(tutorialsHtml, VALUES.ambiguous.librarySha256, "tutorial ambiguous digest");
  expectOn(tutorialsHtml, VALUES.comparability.status, "tutorial comparability status");
  expectOn(
    tutorialsHtml,
    VALUES.comparability.massInterval,
    "tutorial comparability mass interval",
  );
  expectOn(tutorialsHtml, VALUES.comparability.rtInterval, "tutorial comparability RT interval");
  expectOn(tutorialsHtml, VALUES.comparability.contextStatus, "tutorial context status");
  check(
    "captured tool output and fixture digests are still published unchanged",
    scienceProblems.length === 0,
    scienceProblems.join("; "),
  );

  // ---- tutorials cover the five promised analytical workflows --------------
  const tutorialSections = [
    "mass-feature",
    "isotope-adduct",
    "spectra",
    "ambiguous",
    "evidence-record",
  ];
  const missingTutorials = tutorialSections.filter(
    (id) => !parseStartTags(tutorialsHtml).some((tag) => tag.attrs.get("id") === id),
  );
  check(
    "tutorials page covers all five analytical workflows",
    missingTutorials.length === 0,
    missingTutorials.join(", "),
  );

  // ---- release metadata ----------------------------------------------------
  const releaseProblems = [];
  for (const [routePath, html] of pages) {
    for (const m of html.matchAll(/msmcp==([0-9][^\s"&<]*)/g)) {
      if (m[1] !== RELEASE.version) releaseProblems.push(`${routePath}: msmcp==${m[1]}`);
    }
    for (const m of html.matchAll(/MSMCP (\d+\.\d+\.\d+)/g)) {
      if (m[1] !== RELEASE.version) releaseProblems.push(`${routePath}: MSMCP ${m[1]}`);
    }
    for (const m of html.matchAll(/(?:release|tag|PyPI as) (\d+\.\d+\.\d+)/gi)) {
      if (m[1] !== RELEASE.version) releaseProblems.push(`${routePath}: ${m[0]}`);
    }
  }
  check(
    `every release string names ${RELEASE.version}`,
    releaseProblems.length === 0,
    [...new Set(releaseProblems)].join(", "),
  );

  // A formatter that drops the space in front of `{expression}` welds words —
  // "MSMCP 1.1.0" becomes "MSMCP1.1.0". It still renders, so nothing above
  // notices, and it is only visible in a browser. Catch it on the HTML.
  const escapedVersion = RELEASE.version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const weldedRelease = new RegExp(`[A-Za-z0-9]${escapedVersion}(?!\\d)`);
  const weldedProblems = [];
  for (const [routePath, html] of pages) {
    const match = html.match(weldedRelease);
    if (match) weldedProblems.push(`${routePath}: ${match[0]}`);
  }
  check(
    "no release version is welded to a preceding word",
    weldedProblems.length === 0,
    weldedProblems.join(", "),
  );
  check(
    "the landing page and quickstart carry the pinned command",
    indexHtml.includes(SERVER_COMMAND) && getStartedHtml.includes(SERVER_COMMAND),
  );
  check(
    "the first screen does not require a source checkout",
    !/git clone https:\/\/github\.com\/janusson\/MSMCP/i.test(indexHtml),
  );
  check(
    "the landing page states the release and Python floor",
    indexHtml.includes(`MSMCP ${RELEASE.version}`) &&
      indexHtml.includes(`Python ${RELEASE.python}`),
  );

  const zedServer = parseJsonCodeBlock(getStartedHtml, "&quot;context_servers&quot;")
    ?.context_servers?.msmcp;
  check(
    "Zed stdio configuration is valid JSON and uses the pinned package command",
    zedServer?.command === "uvx" &&
      zedServer?.args?.join(" ") === SERVER_ARGS.join(" ") &&
      zedServer?.env?.MSMCP_ALLOWED_ROOT === EXAMPLE_ROOT,
  );

  const mcpServer = parseJsonCodeBlock(getStartedHtml, "&quot;mcpServers&quot;")?.mcpServers?.msmcp;
  check(
    "standard mcpServers configuration is valid JSON and uses the pinned package command",
    mcpServer?.command === "uvx" &&
      mcpServer?.args?.join(" ") === SERVER_ARGS.join(" ") &&
      mcpServer?.env?.MSMCP_ALLOWED_ROOT === EXAMPLE_ROOT,
  );

  const vscodeServer = parseJsonCodeBlock(getStartedHtml, "&quot;type&quot;: &quot;stdio&quot;")
    ?.mcpServers?.msmcp;
  check(
    "VS Code portable mcpServers configuration is valid JSON and stdio-typed",
    vscodeServer?.type === "stdio" &&
      vscodeServer?.command === "uvx" &&
      vscodeServer?.args?.join(" ") === SERVER_ARGS.join(" ") &&
      vscodeServer?.env?.MSMCP_ALLOWED_ROOT === EXAMPLE_ROOT,
  );

  const opencodeServer = parseJsonCodeBlock(getStartedHtml, "&quot;type&quot;: &quot;local&quot;")
    ?.mcp?.servers?.msmcp;
  check(
    "OpenCode V2 configuration is valid JSON and uses the pinned package command",
    opencodeServer?.type === "local" &&
      opencodeServer?.command?.join(" ") === ["uvx", ...SERVER_ARGS].join(" ") &&
      opencodeServer?.environment?.MSMCP_ALLOWED_ROOT === EXAMPLE_ROOT &&
      opencodeServer?.protocol === "legacy",
  );
  check(
    "Codex configuration carries the pinned command and allowed root",
    getStartedHtml.includes("[mcp_servers.msmcp]") &&
      getStartedHtml.includes(
        `args = ${JSON.stringify(SERVER_ARGS).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}`,
      ) &&
      getStartedHtml.includes(`MSMCP_ALLOWED_ROOT = &quot;${EXAMPLE_ROOT}&quot;`),
  );

  // ---- claims that must never return ---------------------------------------
  check(
    "no unverified testimonial, adoption or performance claim",
    !/\b(testimonial|trusted by|used by \d|industry standard|state of the art|blazing)\b/i.test(
      allHtml,
    ),
  );
  check(
    "withdrawn significance and historical search results are absent",
    !/63,879|94\.9 s|q\s*≤\s*0\.05|EQ362902|Δ⁹-THC|0\.0125/.test(allHtml),
  );
  check(
    "the site does not claim to run analyses or receive files",
    !/\b(upload your|upload a file|remote analysis|hosted analysis service)\b/i.test(allHtml),
  );

  // ---- referenced local assets exist --------------------------------------
  const localRefs = new Set();
  for (const html of pages.values()) {
    for (const assetRef of extractLocalAssetPaths(html)) localRefs.add(assetRef);
  }
  const badAssets = [...localRefs].filter((assetRef) => {
    const target = path.join(distDir, assetRef.replace(/^\/+/, ""));
    return !existsSync(target) || statSync(target).size === 0;
  });
  check(
    `referenced local assets exist and are non-empty (${localRefs.size} checked)`,
    localRefs.size > 0 && badAssets.length === 0,
    badAssets.join(", "),
  );

  // ---- zero client JavaScript, non-empty CSS ------------------------------
  const builtFiles = listFilesRecursive(distDir);
  const jsFiles = builtFiles.filter((file) => /\.(?:m?js|cjs)$/i.test(file));
  check("zero JavaScript files emitted in build output", jsFiles.length === 0, jsFiles.join(", "));

  const cssFiles = builtFiles.filter((file) => file.endsWith(".css"));
  const emptyCss = cssFiles.filter((file) => statSync(path.join(distDir, file)).size === 0);
  check(
    `built stylesheet bundle is non-empty (${cssFiles.length} CSS file)`,
    cssFiles.length > 0 && emptyCss.length === 0,
    emptyCss.join(", "),
  );

  // ---- robots and the generated sitemap -----------------------------------
  const robotsPath = path.join(distDir, "robots.txt");
  const robots = existsSync(robotsPath) ? readFileSync(robotsPath, "utf8") : "";
  check(
    "robots.txt exists and references the HTTPS sitemap",
    /User-agent:\s*\*/i.test(robots) &&
      /Allow:\s*\//i.test(robots) &&
      robots.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`),
  );

  // ---- llms.txt discovery aid ----------------------------------------------
  const llmsPath = path.join(distDir, "llms.txt");
  const llms = existsSync(llmsPath) ? readFileSync(llmsPath, "utf8") : "";
  check(
    "llms.txt exists with pinned release, tool inventory and route index",
    llms.includes(`MSMCP ${RELEASE.version}`) &&
      llms.includes(`${TOOL_COUNT}`) &&
      ROUTES.every((route) => llms.includes(`${CANONICAL_ORIGIN}${route.path}`)),
  );
  check(
    "every page declares the author and links llms.txt",
    [...pages.values()].every(
      (html) =>
        /<meta\s+name="author"\s+content="Eric Janusson"/i.test(html) &&
        /<link\s+rel="alternate"[^>]*href="\/llms\.txt"/i.test(html),
    ),
  );

  const sitemapPath = path.join(distDir, "sitemap.xml");
  const sitemap = existsSync(sitemapPath) ? readFileSync(sitemapPath, "utf8") : "";
  const sitemapLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check(
    `sitemap.xml lists exactly the ${ROUTES.length} routes`,
    sitemap.includes("<urlset") &&
      sitemapLocs.length === ROUTES.length &&
      ROUTES.every((route) => sitemapLocs.includes(`${CANONICAL_ORIGIN}${route.path}`)) &&
      !/<loc>\s*http:\/\//i.test(sitemap),
    sitemapLocs.join(", "),
  );

  return { checks, bytes: totalBytes };
}

function main() {
  let result;
  try {
    result = analyzeDist("dist");
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  const failures = [];
  for (const item of result.checks) {
    if (item.pass) {
      console.log(`  ok    ${item.name}`);
    } else {
      console.log(`  FAIL  ${item.name}${item.detail ? ` -- ${item.detail}` : ""}`);
      failures.push(item.name);
    }
  }

  console.log("");
  if (failures.length) {
    console.error(`verify-build: ${failures.length} check(s) failed.`);
    process.exit(1);
  }
  console.log(
    `verify-build: all ${result.checks.length} checks passed across ${ROUTES.length} routes (${(result.bytes / 1024).toFixed(1)} KB of HTML).`,
  );
}

// `node -` (and other stdin invocations) leave argv[1] as "-", which is not a path;
// importing the module that way must not crash the entrypoint check.
const isEntrypoint =
  Boolean(process.argv[1]) &&
  existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isEntrypoint) {
  main();
}
