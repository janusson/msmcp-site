#!/usr/bin/env node
/**
 * Proactive external-link availability checker for the built site.
 *
 * Reads every HTML file under `dist/`, deduplicates external HTTPS URLs
 * (stripping URL fragments, which servers do not receive), and verifies each
 * endpoint returns HTTP 2xx/3xx via HEAD with a GET fallback for hosts that
 * disallow HEAD.
 *
 * Fragments are then checked separately for links into a GitHub Markdown file:
 * a `blob/<ref>/<path>.md#heading` link resolves to the top of the file
 * whatever the fragment says, so a renamed heading would silently degrade the
 * site's pinned documentation links. Each such fragment is compared against the
 * heading slugs of the raw Markdown at that ref.
 *
 * Requires network access (`make check-links`). Kept separate from `make all`
 * so CI builds stay deterministic and offline-safe.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseStartTags } from "./verify-build.mjs";

const DEFAULT_DIST = "dist";
const REQUEST_TIMEOUT_MS = 10_000;
const HOST_DELAY_MS = 250;

/** Every built HTML file, recursively. */
export function listHtmlFiles(distDir = DEFAULT_DIST) {
  const files = [];
  for (const entry of readdirSync(distDir, { withFileTypes: true })) {
    const rel = path.join(distDir, entry.name);
    if (entry.isDirectory()) files.push(...listHtmlFiles(rel));
    else if (entry.name.endsWith(".html")) files.push(rel);
  }
  return files.sort();
}

/** Extracts deduplicated external `https://` request URLs from HTML anchors and stylesheets. */
export function extractExternalUrls(html) {
  const tags = parseStartTags(html);
  const candidates = [
    ...tags
      .filter((tag) => tag.name === "a" && tag.attrs.has("href"))
      .map((tag) => tag.attrs.get("href")),
    ...tags
      .filter(
        (tag) =>
          tag.name === "link" &&
          /(?:^|\s)stylesheet(?:\s|$)/i.test(tag.attrs.get("rel") ?? "") &&
          tag.attrs.has("href"),
      )
      .map((tag) => tag.attrs.get("href")),
  ].filter((href) => typeof href === "string" && /^https?:\/\//i.test(href));

  const unique = new Set();
  for (const rawUrl of candidates) {
    const parsed = new URL(rawUrl);
    parsed.hash = "";
    unique.add(parsed.toString());
  }
  return [...unique].sort();
}

/**
 * Maps a GitHub `blob/<ref>/<path>.md` URL to the raw Markdown it renders from.
 * Returns undefined for anything else, including non-Markdown blobs.
 */
export function rawMarkdownUrl(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (url.hostname !== "github.com") return undefined;
  const match = /^\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+\.md)$/i.exec(url.pathname);
  if (!match) return undefined;
  const [, owner, repo, ref, file] = match;
  return `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${file}`;
}

/**
 * GitHub's heading anchors for a Markdown document (github-slugger rules):
 * lowercase, punctuation dropped, every space turned into one hyphen — which is
 * why an em dash between spaces yields the doubled `--` — and repeats suffixed
 * `-1`, `-2`. Only ATX headings (`#` … `######`) are considered.
 */
export function headingSlugs(markdown) {
  const seen = new Map();
  const slugs = [];
  for (const line of markdown.split("\n")) {
    const heading = /^#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(line);
    if (!heading) continue;
    const base = heading[1]
      .replace(/<[^>]+>/g, "")
      .replace(/`([^`]*)`/g, "$1")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_~]/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    if (!base) continue;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    slugs.push(count === 0 ? base : `${base}-${count}`);
  }
  return slugs;
}

/** External Markdown links whose fragment names a heading. */
export function extractFragmentLinks(html) {
  const links = parseStartTags(html)
    .map((tag) => tag.attrs.get("href"))
    .filter((href) => typeof href === "string" && href.includes("#"))
    .filter((href) => rawMarkdownUrl(href) !== undefined);
  return [...new Set(links)].sort();
}

async function fetchStatus(url, method) {
  const response = await fetch(url, {
    method,
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      "user-agent": "msmcp-site-link-check/1.0 (+https://msmcp.dev)",
      accept: "text/html,text/css,*/*;q=0.8",
    },
  });
  await response.body?.cancel();
  return response.status;
}

/** Probes one external URL, falling back from HEAD to GET when needed and retrying transient errors once. */
export async function probeUrl(url) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      let status = await fetchStatus(url, "HEAD");
      if (status === 403 || status === 405 || status === 501) {
        status = await fetchStatus(url, "GET");
      }
      if (status >= 200 && status < 400) {
        return { url, ok: true, status };
      }
      if ((status === 429 || status >= 500) && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      return { url, ok: false, status };
    } catch (err) {
      if (attempt === 0) continue;
      return { url, ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return { url, ok: false, error: "exhausted retries" };
}

async function checkUrlsByHost(urls) {
  const byHost = new Map();
  for (const url of urls) {
    const host = new URL(url).hostname;
    if (!byHost.has(host)) byHost.set(host, []);
    byHost.get(host).push(url);
  }

  const results = new Map();
  await Promise.all(
    [...byHost.values()].map(async (hostUrls) => {
      for (let i = 0; i < hostUrls.length; i += 1) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, HOST_DELAY_MS));
        results.set(hostUrls[i], await probeUrl(hostUrls[i]));
      }
    }),
  );
  return urls.map((u) => results.get(u));
}

/** Fetches a text response body, rejecting non-2xx statuses. */
async function fetchText(url) {
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      "user-agent": "msmcp-site-link-check/1.0 (+https://msmcp.dev)",
      accept: "text/plain,*/*;q=0.8",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

/**
 * Checks each `blob/<ref>/<path>.md#heading` link against that ref's headings.
 * Sequential on purpose: one raw.githubusercontent.com request per document.
 */
async function checkAnchors(links) {
  const byDocument = new Map();
  for (const url of links) {
    const raw = rawMarkdownUrl(url);
    if (!byDocument.has(raw)) byDocument.set(raw, []);
    byDocument.get(raw).push(url);
  }

  const results = [];
  let first = true;
  for (const [raw, urls] of byDocument) {
    if (!first) await new Promise((resolve) => setTimeout(resolve, HOST_DELAY_MS));
    first = false;
    let slugs;
    try {
      slugs = headingSlugs(await fetchText(raw));
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      for (const url of urls) results.push({ url, ok: false, detail });
      continue;
    }
    for (const url of urls) {
      const fragment = decodeURIComponent(new URL(url).hash.slice(1));
      results.push({
        url,
        ok: slugs.includes(fragment),
        detail: slugs.includes(fragment)
          ? `${slugs.length} headings`
          : `no heading "${fragment}" among ${slugs.length} headings`,
      });
    }
  }
  return results;
}

async function main() {
  const distDir = process.argv[2] ?? DEFAULT_DIST;
  if (!existsSync(distDir)) {
    console.error(`No build found at ${distDir}. Run \`make build\` first.`);
    process.exit(1);
  }

  const html = listHtmlFiles(distDir)
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const urls = extractExternalUrls(html);
  const results = await checkUrlsByHost(urls);
  const anchorResults = await checkAnchors(extractFragmentLinks(html));
  const failures = [...results, ...anchorResults].filter((r) => !r.ok);

  for (const r of results) {
    if (r.ok) {
      console.log(`  ok    ${r.status}  ${r.url}`);
    } else {
      console.log(`  FAIL  ${r.status ?? r.error}  ${r.url}`);
    }
  }

  for (const r of anchorResults) {
    if (r.ok) {
      console.log(`  ok    anchor  ${r.url} (${r.detail})`);
    } else {
      console.log(`  FAIL  anchor  ${r.url} -- ${r.detail}`);
    }
  }

  console.log("");
  if (failures.length > 0) {
    console.error(`check-links: ${failures.length} external URL(s) failed.`);
    process.exit(1);
  }
  console.log(
    `check-links: all ${results.length} unique external URLs resolved, ${anchorResults.length} documentation anchor(s) verified.`,
  );
}

// `node -` (and other stdin invocations) leave argv[1] as "-", which is not a path;
// importing the module that way must not crash the entrypoint check.
const isEntrypoint =
  Boolean(process.argv[1]) &&
  existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isEntrypoint) {
  await main();
}
