import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { optimize } from "svgo";
import {
  ACQUISITION_FORMATS,
  ADDUCTS,
  CAUTIONS,
  ENV_VARS,
  INSTRUMENT_CLASSES,
  LIBRARY_FORMATS,
  RELATED_PROJECTS,
  RELEASE,
  ROUTES,
  SERVER_ARGS,
  SERVER_COMMAND,
  TOOLS,
  VALIDATION_CAPABILITIES,
  VALUES,
} from "../src/data/msmcp.mjs";
import {
  CANONICAL_ORIGIN,
  analyzePage,
  dataRows,
  extractLocalAssetPaths,
  isTrustedExternalUrl,
  pageFile as verifierPageFile,
  parseJsonCodeBlock,
  textOf,
} from "../scripts/verify-build.mjs";
import {
  extractExternalUrls,
  extractFragmentLinks,
  headingSlugs,
  listHtmlFiles,
  rawMarkdownUrl,
} from "../scripts/check-links.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const rootRoute = ROUTES[0];

/** A minimal page that satisfies every per-route assertion. */
function buildValidHtmlFixture() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>MSMCP fixture page</title>
    <meta
      name="description"
      content="A fixture description long enough to satisfy the metadata contract."
    />
    <link rel="canonical" href="${CANONICAL_ORIGIN}${rootRoute.path}" />
    <meta property="og:url" content="${CANONICAL_ORIGIN}${rootRoute.path}" />
    <meta property="og:image" content="${CANONICAL_ORIGIN}/og.png" />
    <meta name="twitter:image" content="${CANONICAL_ORIGIN}/og.png" />
    <link rel="icon" href="/favicon.svg" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400&family=Source+Code+Pro:wght@400;500;600&display=swap"
    />
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>
    <header>
      <nav aria-label="Primary">
        <a href="/" aria-current="page">Overview</a>
        <a href="/tools/">Tools</a>
      </nav>
    </header>
    <main id="main" tabindex="-1">
      <section id="top">
        <h1>Fixture heading</h1>
        <p id="note">Body copy.</p>
      </section>
    </main>
    <footer>
      <nav aria-label="Upstream">
        <a href="https://github.com/janusson/MSMCP" target="_blank" rel="noopener">Source</a>
      </nav>
    </footer>
  </body>
</html>`;
}

function getFailureNames(html, route = rootRoute) {
  return analyzePage(html, route)
    .checks.filter((c) => !c.pass)
    .map((c) => c.name.replace(`${route.path} — `, ""));
}

function failed(html, fragment) {
  return getFailureNames(html).some((name) => name.includes(fragment));
}

describe("data module invariants", () => {
  it("documents a route per page and a distinct build path", () => {
    const files = ROUTES.map((route) => verifierPageFile(route.path));
    assert.equal(new Set(files).size, ROUTES.length);
    assert.equal(verifierPageFile("/"), "index.html");
    assert.equal(verifierPageFile("/tools/"), "tools/index.html");
  });

  it("keeps the tool inventory unique and fully grouped", () => {
    const names = TOOLS.map((tool) => tool.name);
    assert.equal(new Set(names).size, names.length);
    for (const tool of TOOLS) {
      assert.match(tool.call, /\(/, `${tool.name} needs a call`);
      assert.ok(tool.group, `${tool.name} needs a group`);
    }
    assert.equal(ADDUCTS.length, 14);
    assert.equal(new Set(ADDUCTS).size, ADDUCTS.length);
  });

  it("names only documented pages in the caution contract", () => {
    const files = new Set(ROUTES.map((route) => verifierPageFile(route.path)));
    for (const caution of CAUTIONS) {
      assert.ok(caution.text.length > 20, caution.id);
      for (const file of caution.pages) {
        assert.ok(files.has(file), `${caution.id} points at unknown ${file}`);
      }
    }
  });

  it("pins a version and a Python floor consistently across every command", () => {
    assert.equal(RELEASE.version, "1.1.0");
    assert.equal(RELEASE.python, "3.13");
    assert.equal(RELEASE.commit, "4f5a89eb5cbcf9400c8c194c76158c62c77f40fa");
    assert.ok(SERVER_COMMAND.endsWith("msmcp"));
    assert.equal(
      SERVER_COMMAND,
      `uvx --python ${RELEASE.python} --from msmcp==${RELEASE.version} msmcp`,
    );
    assert.deepEqual(SERVER_ARGS, ["--python", "3.13", "--from", "msmcp==1.1.0", "msmcp"]);
  });

  it("links the related projects at public URLs without claiming an integration", () => {
    const projects = Object.fromEntries(RELATED_PROJECTS.map((project) => [project.id, project]));
    assert.deepEqual(Object.keys(projects).sort(), ["chromamcp", "massflow", "masspilot"]);
    assert.equal(projects.massflow.href, "https://github.com/janusson/MassFlow");
    assert.equal(projects.chromamcp.href, "https://github.com/janusson/ChromaMCP");
    assert.equal(projects.masspilot.href, "https://ericjanusson.ca/projects/#masspilot");
  });

  it("keeps the executable scientific example specification in sync with the data module", () => {
    const spec = JSON.parse(
      readFileSync(path.join(REPO_ROOT, "tests/fixtures/scientific-examples.json"), "utf8"),
    );
    assert.equal(spec.package.version, RELEASE.version);
    assert.ok(spec.examples.length >= 6, "expected six quantitative examples");
    for (const example of spec.examples) {
      assert.equal(example.version, RELEASE.version, example.id);
      for (const key of [
        "question",
        "inputs",
        "units",
        "tolerance",
        "expected",
        "assumptions",
        "limitations",
      ]) {
        assert.ok(example[key], `${example.id} is missing ${key}`);
      }
    }
    for (const fixture of spec.fixtures) {
      const file = path.join(REPO_ROOT, fixture.path);
      const digest = createHash("sha256").update(readFileSync(file)).digest("hex");
      assert.equal(digest, fixture.sha256, `${fixture.path} digest drifted`);
      assert.equal(fixture.synthetic, true, `${fixture.id} must be labelled synthetic`);
      assert.ok(fixture.provenance, `${fixture.id} needs provenance`);
    }
    const byId = Object.fromEntries(spec.examples.map((example) => [example.id, example]));
    assert.equal(
      byId["accurate-mass-feature"].expected.monoisotopic,
      VALUES.massFeature.monoisotopic,
    );
    assert.equal(
      byId["accurate-mass-feature"].expected.adduct_shift,
      VALUES.massFeature.adductShift,
    );
    assert.equal(
      byId["isotope-adduct-evidence"].expected.glucose_monoisotopic,
      VALUES.isotope.monoisotopic,
    );
    assert.equal(byId["ms2-cosine-comparison"].expected.score, VALUES.cosine.score);
    assert.equal(
      byId["reference-library-match"].expected.eligibility,
      `${VALUES.caffeine.report.eligibility}.`,
    );
    assert.equal(
      byId["ambiguous-library-search"].expected.eligibility,
      VALUES.ambiguous.eligibility,
    );
    assert.equal(
      byId["comparability-evidence-record"].expected.overall_status,
      VALUES.comparability.status,
    );
  });

  it("derives script versions and checks from the single release input", () => {
    const capture = readFileSync(path.join(REPO_ROOT, "scripts/capture-examples.py"), "utf8");
    const verify = readFileSync(path.join(REPO_ROOT, "scripts/verify-examples.py"), "utf8");
    const upstream = readFileSync(path.join(REPO_ROOT, "scripts/check-upstream.mjs"), "utf8");
    assert.doesNotMatch(capture, new RegExp(RELEASE.version.replaceAll(".", "\\.")));
    assert.doesNotMatch(verify, new RegExp(RELEASE.version.replaceAll(".", "\\.")));
    assert.match(verify, /src.*data.*msmcp\.mjs|DATA_PATH/s);
    assert.match(upstream, /pypi\.info\?\.version === RELEASE\.version/);
    assert.match(upstream, /releases\/tags\/\$\{RELEASE\.version\}/);
    assert.match(upstream, /git\/ref\/tags\/\$\{RELEASE\.version\}/);
  });

  it("keeps captured scientific values in the shape the pages render", () => {
    assert.equal(VALUES.isotope.peaks[1].mz, "181.0668");
    assert.equal(VALUES.cosine.score, "0.9132");
    assert.equal(VALUES.caffeine.querySha256.length, 64);
    assert.equal(VALUES.caffeine.librarySha256.length, 64);
    assert.equal(VALIDATION_CAPABILITIES.filter((c) => c.status === "VALIDATED").length, 2);
    assert.equal(INSTRUMENT_CLASSES.length, 5);
    assert.equal(LIBRARY_FORMATS.at(-1).id, "synthetic");
    assert.equal(LIBRARY_FORMATS.at(-1).support, "Refused by default");
    assert.deepEqual(
      ENV_VARS.find((entry) => entry.name === "MSMCP_LIBRARY_FALLBACK"),
      {
        name: "MSMCP_LIBRARY_FALLBACK",
        defaultVal: "refuse",
        effect:
          "refuse fails a search whose library is in an unsupported format; the exact value synthetic runs the labelled demonstration library instead. Any other value refuses.",
      },
    );
    assert.equal(
      ACQUISITION_FORMATS.find((f) => f.id === "vendor").support.includes("Refused"),
      true,
    );
    assert.equal(TOOLS.length, 16);
    assert.ok(TOOLS.some((tool) => tool.name === "assess_acquisition_comparability"));
    assert.equal(ENV_VARS.length, 13);
    for (const name of ["MSMCP_MAX_IMZML_PIXELS", "MSMCP_DREAMS_CKPT", "MSMCP_JOB_DB"]) {
      assert.ok(
        ENV_VARS.some((entry) => entry.name === name),
        `${name} documented`,
      );
    }
  });
});

describe("analyzePage structure and metadata", () => {
  it("passes on a valid page", () => {
    assert.deepEqual(getFailureNames(buildValidHtmlFixture()), []);
  });

  it("rejects a page with a second h1", () => {
    const html = buildValidHtmlFixture().replace("</main>", "<h1>Second</h1></main>");
    assert.ok(failed(html, "exactly one <h1>"));
  });

  it("rejects skipped heading levels", () => {
    const html = buildValidHtmlFixture().replace(
      "<h1>Fixture heading</h1>",
      "<h1>Fixture</h1><h4>Sub</h4>",
    );
    assert.ok(failed(html, "heading hierarchy does not skip levels"));
  });

  it("rejects a canonical that ignores the route", () => {
    const toolsRoute = ROUTES.find((route) => route.path === "/tools/");
    const failures = getFailureNames(buildValidHtmlFixture(), toolsRoute);
    assert.ok(failures.some((name) => name.includes("canonical and og:url")));
  });

  it("rejects an unmarked current route", () => {
    const html = buildValidHtmlFixture().replace(' aria-current="page"', "");
    assert.ok(failed(html, "aria-current"));
  });

  it("rejects a dead in-page anchor", () => {
    const html = buildValidHtmlFixture().replace("</body>", '<a href="#missing">x</a></body>');
    assert.ok(failed(html, "in-page anchor resolves"));
  });

  it("rejects a duplicated id", () => {
    const html = buildValidHtmlFixture().replace("</main>", '<span id="top"></span></main>');
    assert.ok(failed(html, "duplicate id"));
  });

  it("rejects an unlabeled or duplicated nav", () => {
    assert.ok(
      failed(buildValidHtmlFixture().replace(' aria-label="Upstream"', ""), "distinct aria-label"),
    );
    const duplicated = buildValidHtmlFixture().replace(
      'aria-label="Upstream"',
      'aria-label="Primary"',
    );
    assert.ok(failed(duplicated, "distinct aria-label"));
  });

  it("rejects a page with no skip target", () => {
    const html = buildValidHtmlFixture().replace(' id="main" tabindex="-1"', "");
    assert.ok(failed(html, "skip link targets"));
  });

  it("rejects sections nested inside sections", () => {
    const html = buildValidHtmlFixture().replace(
      "</section>",
      "<section id='nested'></section></section>",
    );
    assert.ok(failed(html, "page sections are not nested"));
  });

  it("rejects a template leak and a machine-specific path", () => {
    assert.ok(failed(buildValidHtmlFixture().replace("Body copy.", "undefined"), "template leaks"));
    assert.ok(
      failed(
        buildValidHtmlFixture().replace("Body copy.", "/Users/someone/data/run.mzML"),
        "absolute paths",
      ),
    );
  });
});

describe("analyzePage security checks survive alternate attribute syntax", () => {
  const cases = [
    ["<svg/onload=alert(1)>", "no inline DOM event handler attributes"],
    ["<svg/ONLOAD=alert(1)>", "no inline DOM event handler attributes"],
    ["<img/onerror=alert(1) src=x>", "no inline DOM event handler attributes"],
    ["<a href='javascript:alert(1)'>js</a>", "no dangerous javascript"],
    ["<a href=javascript:alert(1)>js</a>", "no dangerous javascript"],
    ["<a href=''>empty</a>", "no empty href or src attributes"],
    ["<script>alert(1)</script>", "no <script> elements"],
    ["<a href='https://evil.example/x' target='_blank'>evil</a>", "known-in-good-faith host"],
    [
      "<a href=https://evil.example/x target=_blank rel=noopener>evil</a>",
      "known-in-good-faith host",
    ],
  ];

  for (const [payload, failure] of cases) {
    it(`flags ${payload}`, () => {
      const html = buildValidHtmlFixture().replace("</body>", `${payload}</body>`);
      assert.ok(failed(html, failure), `expected ${failure} for ${payload}`);
    });
  }

  it("keeps trusting allowlisted destinations written with single quotes", () => {
    const html = buildValidHtmlFixture().replace(
      "</body>",
      "<a href='https://docs.astral.sh/uv/' target='_blank' rel='noopener'>uv</a></body>",
    );
    assert.deepEqual(getFailureNames(html), []);
  });

  it("requires tabindex on scrollable regions", () => {
    const html = buildValidHtmlFixture().replace(
      "</main>",
      '<div class="table-scroll"><table><tr><td>x</td></tr></table></div></main>',
    );
    assert.ok(failed(html, "scrollable regions are keyboard reachable"));
  });
});

describe("attribute parsing", () => {
  it("reads ids and anchors whatever the quoting", () => {
    const duplicate = buildValidHtmlFixture().replace(
      "</footer>",
      "<span id='top'></span></footer>",
    );
    assert.ok(failed(duplicate, "duplicate id"));
    const dead = buildValidHtmlFixture().replace(
      "</body>",
      "<a href='#missing-section'>bad</a></body>",
    );
    assert.ok(failed(dead, "in-page anchor resolves"));
  });

  it("extracts assets in any attribute order and quoting", () => {
    const html = buildValidHtmlFixture()
      .replace('<link rel="icon" href="/favicon.svg" />', "<link href='/favicon.svg' rel='icon' />")
      .replace(
        `<meta property="og:image" content="${CANONICAL_ORIGIN}/og.png" />`,
        `<meta content='${CANONICAL_ORIGIN}/og.png' property='og:image' />`,
      );
    assert.deepEqual(extractLocalAssetPaths(html).sort(), ["/favicon.svg", "/og.png"]);
  });

  it("parses data rows cell by cell", () => {
    const rows = dataRows(
      '<table><tr data-env-var="MSMCP_MAX_SPECTRA"><td>MSMCP_MAX_SPECTRA</td><td>1000</td></tr></table>',
      "data-env-var",
    );
    assert.deepEqual(rows, [{ key: "MSMCP_MAX_SPECTRA", cells: ["MSMCP_MAX_SPECTRA", "1000"] }]);
  });

  it("parses a JSON code block from its escaped markup", () => {
    const html = `<pre><code>{&quot;a&quot;: 1}</code></pre>`;
    assert.deepEqual(parseJsonCodeBlock(html, "&quot;a&quot;"), { a: 1 });
  });

  it("normalises entity-bearing prose for comparison", () => {
    assert.equal(textOf("<p>p &amp; q &lt; r</p>"), "p & q < r");
  });
});

describe("external link policy", () => {
  it("accepts only allowlisted hosts, paths and protocols", () => {
    for (const href of [
      "https://github.com/janusson/MSMCP",
      "https://github.com/janusson/MSMCP/issues",
      "https://github.com/janusson/MassFlow",
      "https://github.com/janusson/ChromaMCP",
      "https://pypi.org/project/msmcp/1.1.0/",
      "https://ericjanusson.ca/projects/#masspilot",
      "https://opencode.ai/docs/mcp-servers/",
      "https://developers.openai.com/codex/mcp/",
      "https://code.visualstudio.com/docs/agents/reference/mcp-configuration",
      "https://code.claude.com/docs/en/mcp",
      "https://modelcontextprotocol.io/quickstart/user",
      "https://opencode.ai/docs/mcp-servers/",
      "https://developers.openai.com/codex/mcp/",
      "https://code.visualstudio.com/docs/agents/reference/mcp-configuration",
      "https://code.claude.com/docs/en/mcp",
      "https://docs.astral.sh/uv/",
      "https://fonts.googleapis.com/css2?family=Inter",
    ]) {
      assert.ok(isTrustedExternalUrl(href), href);
    }
    for (const href of [
      "http://github.com/janusson/MSMCP",
      "https://github.com/someone-else/repo",
      "https://ericjanusson.ca/",
      "https://evil.example/x",
      "https://user:pass@github.com/janusson/MSMCP",
      "https://github.com:8443/janusson/MSMCP",
      "not a url",
    ]) {
      assert.ok(!isTrustedExternalUrl(href), href);
    }
  });

  it("strips fragments, deduplicates, and includes stylesheet hosts", () => {
    const urls = extractExternalUrls(buildValidHtmlFixture());
    assert.deepEqual(urls, [
      "https://fonts.googleapis.com/css2?family=Inter:wght@400&family=Source+Code+Pro:wght@400;500;600&display=swap",
      "https://github.com/janusson/MSMCP",
    ]);
    assert.ok(urls.every((url) => !url.includes("#")));
  });
});

describe("check-links documentation anchors", () => {
  it("maps a GitHub blob URL to raw Markdown, and nothing else", () => {
    assert.equal(
      rawMarkdownUrl("https://github.com/janusson/MSMCP/blob/1.1.0/docs/chromatograms.md#schema"),
      "https://raw.githubusercontent.com/janusson/MSMCP/1.1.0/docs/chromatograms.md",
    );
    assert.equal(
      rawMarkdownUrl("https://github.com/janusson/MSMCP/tree/1.1.0/examples"),
      undefined,
    );
    assert.equal(rawMarkdownUrl("https://github.com/janusson/MSMCP/blob/1.1.0/LICENSE"), undefined);
    assert.equal(rawMarkdownUrl("https://evil.example/blob/main/x.md"), undefined);
    assert.equal(rawMarkdownUrl("not a url"), undefined);
  });

  it("derives GitHub heading anchors, including the doubled hyphen around a dash", () => {
    const markdown = [
      "# MSMCP Scientific Validation",
      "## 4. Capability 2 — Exact mass and isotope calculations",
      "### 4.1 Constants: `source`, precision",
      "## Reproduction",
      "## Reproduction",
    ].join("\n");
    assert.deepEqual(headingSlugs(markdown), [
      "msmcp-scientific-validation",
      "4-capability-2--exact-mass-and-isotope-calculations",
      "41-constants-source-precision",
      "reproduction",
      "reproduction-1",
    ]);
  });

  it("collects only Markdown links that carry a fragment, whatever the quoting", () => {
    const html = buildValidHtmlFixture().replace(
      "</body>",
      "<a href='https://github.com/janusson/MSMCP/blob/1.1.0/README.md#security-notes'>x</a></body>",
    );
    assert.deepEqual(extractFragmentLinks(html), [
      "https://github.com/janusson/MSMCP/blob/1.1.0/README.md#security-notes",
    ]);
  });

  it("lists built HTML files recursively", () => {
    const files = listHtmlFiles(path.join(REPO_ROOT, "public"));
    assert.deepEqual(files, []);
  });
});

describe("scripts tolerate stdin invocation", () => {
  for (const script of ["verify-build.mjs", "check-links.mjs"]) {
    it(`${script} imports from a stdin script without crashing`, () => {
      const url = pathToFileURL(path.join(REPO_ROOT, "scripts", script)).href;
      const result = spawnSync(process.execPath, ["-"], {
        input: `import(${JSON.stringify(url)}).then(() => console.log("imported"));`,
        encoding: "utf8",
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /imported/);
    });
  }
});

describe("palette contrast contract", () => {
  const css = readFileSync(path.join(REPO_ROOT, "src/styles/global.css"), "utf8");

  /** Colour tokens declared in the first block that starts with `header`. */
  function readTokens(header) {
    const start = css.indexOf(header);
    assert.notEqual(start, -1, `missing ${header} in src/styles/global.css`);
    const open = css.indexOf("{", start);
    let depth = 0;
    let end = open;
    for (let i = open; i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}" && (depth -= 1) === 0) {
        end = i;
        break;
      }
    }
    const tokens = {};
    for (const m of css
      .slice(open + 1, end)
      .matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) {
      tokens[m[1]] = m[2];
    }
    return tokens;
  }

  function channels(hex) {
    const digits = hex.slice(1);
    const expanded =
      digits.length === 3
        ? digits
            .split("")
            .map((d) => d + d)
            .join("")
        : digits;
    return [0, 2, 4].map((i) => Number.parseInt(expanded.slice(i, i + 2), 16));
  }

  function luminance(hex) {
    const [r, g, b] = channels(hex).map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrast(foreground, background) {
    const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
  }

  const dark = readTokens("@theme {");
  const light = { ...dark, ...readTokens("@media (prefers-color-scheme: light)") };

  // Every pair the pages render: body and heading copy on the canvas, cards and
  // inset panels; links and eyebrows; inline code; buttons, the skip link,
  // current-route navigation and selected text; and text on the permanently
  // dark code surfaces.
  const PAIRS = [
    ["ink", "canvas"],
    ["ink", "panel"],
    ["ink", "panel-soft"],
    ["ink-soft", "canvas"],
    ["ink-soft", "panel"],
    ["ink-soft", "panel-soft"],
    ["ink-mute", "canvas"],
    ["ink-mute", "panel"],
    ["ink-mute", "panel-soft"],
    ["head", "canvas"],
    ["head", "panel"],
    ["head", "panel-soft"],
    ["accent", "canvas"],
    ["accent", "panel"],
    ["accent-ink", "canvas"],
    ["accent-ink", "panel"],
    ["accent-ink", "panel-soft"],
    ["btn-text", "accent"],
    ["btn-text", "accent-ink"],
    ["head", "accent-soft"],
    ["mono-ink", "mono-bg"],
    ["mono-mute", "mono-bg"],
    ["mono-accent", "mono-bg"],
  ];

  for (const [themeName, palette] of [
    ["dark", dark],
    ["light", light],
  ]) {
    it(`meets WCAG AA (4.5:1) for every text pair in the ${themeName} palette`, () => {
      const failures = [];
      for (const [foreground, background] of PAIRS) {
        const fg = palette[foreground];
        const bg = palette[background];
        assert.ok(fg, `missing --color-${foreground} in the ${themeName} palette`);
        assert.ok(bg, `missing --color-${background} in the ${themeName} palette`);
        const ratio = contrast(fg, bg);
        if (ratio < 4.5) {
          failures.push(
            `--color-${foreground} (${fg}) on --color-${background} (${bg}): ${ratio.toFixed(2)}:1`,
          );
        }
      }
      assert.deepEqual(failures, []);
    });
  }

  it("keeps the dark code surfaces on their own foregrounds in both themes", () => {
    const lightTokens = readTokens("@media (prefers-color-scheme: light)");
    const overridden = Object.keys(lightTokens).filter((name) => name.startsWith("mono-"));
    assert.deepEqual(overridden, [], "the light theme must not re-colour code surfaces");
    assert.match(css, /\.mono-block\s*\{[^}]*color:\s*var\(--color-mono-ink\)/);
    assert.match(css, /\.mono-block code\s*\{[^}]*color:\s*var\(--color-mono-accent\)/);
  });

  it("does not mark the current route with colour alone", () => {
    assert.match(css, /\.nav-link-current\s*\{[^}]*font-weight:\s*700/);
    assert.match(css, /\.nav-link-current\s*\{[^}]*text-decoration:\s*underline/);
  });

  it("defines a readable print palette independent of the OS colour scheme", () => {
    const printStart = css.lastIndexOf("@media print");
    assert.notEqual(printStart, -1, "missing print palette block");
    const printBlock = css.slice(printStart);
    const match = /:root\s*\{([\s\S]*?)\}/.exec(printBlock);
    assert.ok(match, "print media must define :root colour tokens");
    const tokens = {};
    for (const m of match[1].matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) {
      tokens[m[1]] = m[2];
    }
    const pairs = [
      ["ink", "canvas"],
      ["ink-soft", "canvas"],
      ["ink-mute", "canvas"],
      ["head", "canvas"],
      ["accent", "canvas"],
      ["accent-ink", "canvas"],
      ["mono-ink", "mono-bg"],
      ["mono-accent", "mono-bg"],
    ];
    for (const [foreground, background] of pairs) {
      const fg = tokens[foreground];
      const bg = tokens[background];
      assert.ok(fg, `missing print --color-${foreground}`);
      assert.ok(bg, `missing print --color-${background}`);
      const ratio = contrast(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `print --color-${foreground} (${fg}) on --color-${background} (${bg}): ${ratio.toFixed(2)}:1`,
      );
    }
  });
});

describe("repository configuration", () => {
  it("keeps package.json dependency specs synchronized with package-lock.json", () => {
    const pkg = JSON.parse(readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
    const lock = JSON.parse(readFileSync(path.join(REPO_ROOT, "package-lock.json"), "utf8"));
    assert.equal(lock.packages[""].dependencies.astro, pkg.dependencies.astro);
    assert.equal(lock.packages[""].devDependencies.prettier, pkg.devDependencies.prettier);
    assert.equal(lock.packages[""].devDependencies.typescript, pkg.devDependencies.typescript);
  });

  it("keeps the audited svgo CSS-parser overrides installed", () => {
    const pkg = JSON.parse(readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
    const lock = JSON.parse(readFileSync(path.join(REPO_ROOT, "package-lock.json"), "utf8"));
    assert.deepEqual(pkg.overrides, { "css-select": "7.0.0", "css-what": "8.1.0" });
    assert.ok(lock.packages["node_modules/css-select"]?.version.startsWith("7."));
    assert.ok(lock.packages["node_modules/css-what"]?.version === "8.1.0");
    const domutils = lock.packages["node_modules/domutils"];
    if (domutils) assert.ok(!domutils.version.startsWith("3."));
  });

  // svgo@4.1.0 declares css-select ^6 and css-what ^7, but the patched releases
  // only exist at css-select 7 and css-what 8. This runs SVGO's CSS-selector
  // path (css-what parsing and css-select matching) through real optimize()
  // calls; keep it until an upstream svgo release accepts patched ranges.
  it("optimizes SVG with SVGO's CSS-selector plugins under the patched overrides", () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60">
  <defs>
    <style>.keep { fill: #336699; } .obsolete { fill: #cc0000; }</style>
  </defs>
  <g class="obsolete" data-drop="yes">
    <rect x="10" y="10" width="30" height="30" fill="#cc0000"/>
  </g>
  <g class="keep">
    <path d="M10 10h30v30H10z"/>
    <path d="M40 10h30v30H40z"/>
    <path d="M10 10h30v30H10z"/>
  </g>
</svg>`;
    const { data } = optimize(input, {
      plugins: [
        {
          name: "removeAttributesBySelector",
          params: {
            selectors: [
              { selector: "g.obsolete", attributes: ["class", "data-drop"] },
              { selector: '[fill="#cc0000"]', attributes: "fill" },
            ],
          },
        },
        "preset-default",
        "reusePaths",
      ],
    });
    assert.equal(
      data,
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><path d="M10 10h30v30H10z" id="reuse-0"/></defs><use xlink:href="#reuse-0"/><g style="fill:#369"><path d="M10 10h30v30H10zM40 10h30v30H40z"/><use xlink:href="#reuse-0"/></g></svg>',
    );
  });

  it("pins the Node version CI uses in both places", () => {
    const nodeVersion = readFileSync(path.join(REPO_ROOT, ".node-version"), "utf8").trim();
    const workflow = readFileSync(path.join(REPO_ROOT, ".github/workflows/pages.yml"), "utf8");
    assert.match(nodeVersion, /^\d+$/);
    assert.match(workflow, /node-version-file:\s*\.node-version/);
  });

  it("generates llms.txt from the single-source data module", () => {
    const source = readFileSync(path.join(REPO_ROOT, "src/pages/llms.txt.ts"), "utf8");
    assert.match(source, /from "..\/data\/msmcp\.mjs"/);
    assert.doesNotMatch(source, /1\.1\.0/);
  });

  it("keeps release-coupled page prose derived from the data module", () => {
    for (const file of ["validation.astro", "tutorials.astro"]) {
      const source = readFileSync(path.join(REPO_ROOT, "src/pages", file), "utf8");
      assert.doesNotMatch(
        source,
        /1\.1\.0/,
        `${file} hard-codes the pinned release instead of deriving it`,
      );
    }
  });

  it("polls both queued and running states in the headless smoke client", () => {
    const source = readFileSync(path.join(REPO_ROOT, "src/pages/get-started.astro"), "utf8");
    assert.match(source, /"Pending" not in report and "Running" not in report/);
  });

  it("does not ship a hand-maintained sitemap alongside the generated one", () => {
    assert.equal(
      spawnSync("test", ["-f", path.join(REPO_ROOT, "public/sitemap.xml")]).status,
      1,
      "public/sitemap.xml would shadow src/pages/sitemap.xml.ts",
    );
    assert.match(readFileSync(path.join(REPO_ROOT, "src/pages/sitemap.xml.ts"), "utf8"), /ROUTES/);
  });

  it("keeps the deploy gate and the pages workflow free of a second deployment", () => {
    const workflow = readFileSync(path.join(REPO_ROOT, ".github/workflows/pages.yml"), "utf8");
    assert.match(workflow, /needs:\s*gate/);
    assert.equal((workflow.match(/deploy-pages@/g) ?? []).length, 1);
  });
});
