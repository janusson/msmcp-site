#!/usr/bin/env node
/**
 * Drift check between the site's single-source data module and the pinned
 * upstream release.
 *
 * `verify-build.mjs` proves the built pages agree with `src/data/msmcp.mjs`.
 * It cannot prove that module still agrees with MSMCP itself, because the build
 * is deliberately offline. This script closes that gap by reading the pinned
 * tag's own source and package metadata over the network and comparing the
 * machine-readable facts: release version, Python floor, registered tool names,
 * instrument-class defaults, canonical adducts, environment variable names and
 * defaults, library and acquisition suffixes, and whether the pinned
 * documentation files still exist.
 *
 * Requires network access (`make check-upstream`); not part of `make all`.
 */
import { RELEASE, TOOLS, ENV_VARS, INSTRUMENT_CLASSES, ADDUCTS } from "../src/data/msmcp.mjs";

const RAW = `https://raw.githubusercontent.com/janusson/MSMCP/${RELEASE.version}`;
const TOOL_FILES = [
  "chem.py",
  "chromatograms.py",
  "comparability.py",
  "io.py",
  "qc.py",
  "search.py",
  "similarity.py",
  "system.py",
];
const DOC_FILES = [
  "README.md",
  "CHANGELOG.md",
  "SCIENTIFIC_VALIDATION.md",
  "VALIDATION_SIMILARITY.md",
  "VALIDATION_SIGNIFICANCE.md",
  "ARCHITECTURE.md",
  "VALIDATION_MATCHING_59.md",
  "VALIDATION_SIGNED_EMBEDDING_103.md",
  "VALIDATION_NULL_MODEL_12_51.md",
  "CITATION.cff",
  "LICENSE",
  "docs/chromatograms.md",
  "docs/distribution.md",
  "docs/evidence-and-interpretation.md",
  "docs/interop-boundaries.md",
  "docs/protocol-error-contract.md",
  "docs/sqlite_schema.md",
  "pyproject.toml",
  "server.json",
];

const checks = [];
const check = (name, pass, detail = "") => checks.push({ name, pass: Boolean(pass), detail });

async function fetchText(url) {
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
    headers: { "user-agent": "msmcp-site-upstream-check/1.0 (+https://msmcp.dev)" },
  });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.text();
}

/** Tool names registered by a tool module: every `def` following a decorator line. */
function registeredNames(source) {
  const names = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^\s*@mcp\.tool\(/.test(lines[i])) continue;
    for (let j = i + 1; j < lines.length; j += 1) {
      const match = /^\s*(?:async\s+)?def\s+([a-z_][a-z0-9_]*)\s*\(/i.exec(lines[j]);
      if (match) {
        names.push(match[1]);
        i = j;
        break;
      }
    }
  }
  return names;
}

/** One instrument profile's numbers from `src/msmcp/instruments.py`. */
function parseProfiles(source) {
  const profiles = [];
  for (const name of ["generic", "orbitrap", "tof", "ion_trap", "triple_quad"]) {
    const block = new RegExp(`"${name}":\\s*InstrumentProfile\\(([\\s\\S]*?)\\n\\s{4}\\),`).exec(
      source,
    );
    if (!block) continue;
    const body = block[1];
    const precursor = /precursor_tolerance=Tolerance\(([\d.]+),\s*"(\w+)"\)/.exec(body);
    const ms2 = /ms2_tolerance_da=([\d.]+)/.exec(body);
    if (!precursor || !ms2) continue;
    profiles.push({
      name,
      precursor: `${Number(precursor[1]).toFixed(1)} ${precursor[2]}`,
      ms2: `${Number(ms2[1]) < 0.1 ? Number(ms2[1]).toFixed(2) : Number(ms2[1]).toFixed(1)} Da`,
    });
  }
  return profiles;
}

/** ``| `MSMCP_X` | default |`` rows from the README configuration table. */
function parseEnvDefaults(readme) {
  const rows = new Map();
  for (const line of readme.split("\n")) {
    const match = /^\|\s*`(MSMCP_[A-Z0-9_]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (match) rows.set(match[1], match[2].replace(/`/g, "").trim());
  }
  return rows;
}

async function main() {
  let pyproject;
  let readme;
  let instruments;
  let chem;
  let library;
  let ingest;
  let massflowIo;
  let serverJson;
  const toolSources = {};

  try {
    [pyproject, readme, instruments, chem, library, ingest, massflowIo, serverJson] =
      await Promise.all([
        fetchText(`${RAW}/pyproject.toml`),
        fetchText(`${RAW}/README.md`),
        fetchText(`${RAW}/src/msmcp/instruments.py`),
        fetchText(`${RAW}/src/msmcp/tools/chem.py`),
        fetchText(`${RAW}/src/msmcp/library.py`),
        fetchText(`${RAW}/src/msmcp/ingest.py`),
        fetchText(`${RAW}/src/msmcp/massflow_io.py`),
        fetchText(`${RAW}/server.json`),
      ]);
    for (const file of TOOL_FILES) {
      toolSources[file] = await fetchText(`${RAW}/src/msmcp/tools/${file}`);
    }
  } catch (err) {
    console.error(`check-upstream: cannot read ${RELEASE.version}: ${err.message}`);
    process.exit(1);
  }

  // ---- package metadata ---------------------------------------------------
  const version = /^version\s*=\s*"([^"]+)"/m.exec(pyproject)?.[1];
  check(`upstream pyproject version is ${RELEASE.version}`, version === RELEASE.version, version);
  const python = /^requires-python\s*=\s*"([^"]+)"/m.exec(pyproject)?.[1] ?? "";
  check(`upstream requires Python ${RELEASE.python}+`, python.includes(RELEASE.python), python);

  const extras = [...pyproject.matchAll(/^([a-z]+)\s*=\s*\[/gm)].map((m) => m[1]).filter(Boolean);
  for (const extra of ["imaging", "chem", "numpress", "ml"]) {
    check(`optional extra \"${extra}\" still exists`, extras.includes(extra), extras.join(", "));
  }

  try {
    const manifest = JSON.parse(serverJson);
    const packageVersions = (manifest.packages ?? []).map((entry) => entry.version);
    check(
      `upstream server.json version matches ${RELEASE.version}`,
      manifest.version === RELEASE.version &&
        packageVersions.length > 0 &&
        packageVersions.every((version) => version === RELEASE.version),
      `server=${manifest.version ?? "missing"}; packages=${packageVersions.join(", ") || "none"}`,
    );
  } catch (err) {
    check(`upstream server.json matches ${RELEASE.version}`, false, err.message);
  }

  // ---- registered tools ---------------------------------------------------
  const upstreamTools = Object.values(toolSources).flatMap(registeredNames).sort();
  const documented = TOOLS.map((tool) => tool.name).sort();
  check(
    `registered tool set matches the documented ${documented.length} tools`,
    JSON.stringify(upstreamTools) === JSON.stringify(documented),
    `upstream: ${upstreamTools.join(", ")}`,
  );

  // ---- instrument classes -------------------------------------------------
  const profiles = parseProfiles(instruments);
  check(
    `all ${INSTRUMENT_CLASSES.length} instrument classes parsed from upstream`,
    profiles.length === INSTRUMENT_CLASSES.length,
    profiles.map((p) => p.name).join(", "),
  );
  for (const expected of INSTRUMENT_CLASSES) {
    const upstream = profiles.find((profile) => profile.name === expected.name);
    check(
      `instrument class ${expected.name} matches upstream defaults`,
      upstream && upstream.precursor === expected.precursor && upstream.ms2 === expected.ms2,
      upstream ? `${upstream.precursor}; ${upstream.ms2}` : "missing",
    );
  }

  // ---- adducts ------------------------------------------------------------
  // Scope to the dictionary definition: the module docstring mentions the name
  // before the literal does.
  const adductStart = chem.search(/^_ADDUCT_DB[^=]*=\s*\{/m);
  const canonicalAt = chem.indexOf("Canonical adducts", Math.max(adductStart, 0));
  const adductBlock = chem.slice(
    Math.max(adductStart, 0),
    canonicalAt === -1 ? Math.max(adductStart, 0) + 20_000 : canonicalAt,
  );
  const upstreamAdducts = [...adductBlock.matchAll(/^\s{4}"(\[M[^"]+\][0-9]*[+-])":/gm)].map(
    (m) => m[1],
  );
  check(
    `canonical adduct list matches upstream (${ADDUCTS.length})`,
    JSON.stringify(upstreamAdducts) === JSON.stringify(ADDUCTS),
    `upstream: ${upstreamAdducts.join(", ")}`,
  );

  // ---- environment --------------------------------------------------------
  const upstreamEnv = parseEnvDefaults(readme);
  check(
    `documented environment variables match upstream (${ENV_VARS.length})`,
    ENV_VARS.every((entry) => upstreamEnv.has(entry.name)) && upstreamEnv.size === ENV_VARS.length,
    `upstream: ${[...upstreamEnv.keys()].join(", ")}`,
  );
  for (const entry of ENV_VARS) {
    const upstreamDefault = upstreamEnv.get(entry.name);
    check(
      `default for ${entry.name} matches upstream`,
      upstreamDefault === entry.defaultVal,
      `upstream: ${upstreamDefault ?? "missing"}`,
    );
  }

  // ---- formats ------------------------------------------------------------
  const suffixTuple = (name) =>
    new RegExp(`^${name}[^=]*=\\s*\\(([^)]*)\\)`, "m").exec(library)?.[1] ?? "";
  const suffixes = [
    suffixTuple("MSP_SUFFIXES"),
    suffixTuple("MGF_SUFFIXES"),
    suffixTuple("SQLITE_SUFFIXES"),
  ].join(" ");
  check(
    "library readers still cover MSP, MGF and SQLite",
    [".msp", ".mgf", ".sqlite"].every((suffix) => suffixes.includes(suffix)),
    suffixes,
  );
  check(
    "acquisition readers still cover mzML, MGF and imzML",
    ingest.includes('".mzml"') &&
      ingest.includes('".mgf"') &&
      /imzml/i.test(massflowIo) &&
      ingest.includes("MSConvert"),
  );

  // ---- pinned documents still exist --------------------------------------
  for (const file of DOC_FILES) {
    let ok = true;
    let detail = "";
    try {
      const text = await fetchText(`${RAW}/${file}`);
      if (text.length === 0) {
        ok = false;
        detail = "empty";
      }
    } catch (err) {
      ok = false;
      detail = err.message;
    }
    check(`pinned document ${file} exists at ${RELEASE.version}`, ok, detail);
  }

  // ---- published distribution --------------------------------------------
  try {
    const response = await fetch("https://pypi.org/pypi/msmcp/json", {
      signal: AbortSignal.timeout(20_000),
      headers: { accept: "application/json" },
    });
    const pypi = await response.json();
    check(
      `PyPI latest release is ${RELEASE.version}`,
      response.ok && pypi.info?.version === RELEASE.version,
      `latest: ${pypi.info?.version ?? "unknown"}`,
    );
    check(
      `PyPI listed artifact set includes ${RELEASE.version}`,
      Boolean(pypi.releases?.[RELEASE.version]),
      `releases: ${Object.keys(pypi.releases ?? {}).join(", ")}`,
    );
    check(
      `PyPI requires Python ${RELEASE.python}+`,
      (pypi.info?.requires_python ?? "").includes(RELEASE.python),
      pypi.info?.requires_python,
    );
    check(
      "PyPI description carries the registry ownership marker",
      (pypi.info?.description ?? "").includes("mcp-name: io.github.janusson/msmcp"),
    );
  } catch (err) {
    check("PyPI metadata is readable", false, err.message);
  }

  try {
    const releaseResponse = await fetch(
      `https://api.github.com/repos/janusson/MSMCP/releases/tags/${RELEASE.version}`,
      {
        signal: AbortSignal.timeout(20_000),
        headers: {
          accept: "application/vnd.github+json",
          "user-agent": "msmcp-site-upstream-check/1.0 (+https://msmcp.dev)",
        },
      },
    );
    const release = await releaseResponse.json();
    check(
      `GitHub Release ${RELEASE.version} is published`,
      releaseResponse.ok &&
        release.tag_name === RELEASE.version &&
        !release.draft &&
        !release.prerelease,
      releaseResponse.ok
        ? `${release.tag_name ?? "?"} draft=${release.draft}`
        : `HTTP ${releaseResponse.status}`,
    );
  } catch (err) {
    check("GitHub Release metadata is readable", false, err.message);
  }

  try {
    const tagResponse = await fetch(
      `https://api.github.com/repos/janusson/MSMCP/git/ref/tags/${RELEASE.version}`,
      {
        signal: AbortSignal.timeout(20_000),
        headers: {
          accept: "application/vnd.github+json",
          "user-agent": "msmcp-site-upstream-check/1.0 (+https://msmcp.dev)",
        },
      },
    );
    const tag = await tagResponse.json();
    let target = tag.object?.sha;
    if (tagResponse.ok && tag.object?.type === "tag") {
      const annotated = await fetch(
        `https://api.github.com/repos/janusson/MSMCP/git/tags/${tag.object.sha}`,
        {
          signal: AbortSignal.timeout(20_000),
          headers: {
            accept: "application/vnd.github+json",
            "user-agent": "msmcp-site-upstream-check/1.0 (+https://msmcp.dev)",
          },
        },
      );
      const annotatedTag = await annotated.json();
      target = annotatedTag.object?.sha;
    }
    check(
      `GitHub tag ${RELEASE.version} points at pinned commit ${RELEASE.commit.slice(0, 7)}`,
      tagResponse.ok && target === RELEASE.commit,
      `target: ${target ?? "unknown"}`,
    );
  } catch (err) {
    check("GitHub tag metadata is readable", false, err.message);
  }

  const failures = checks.filter((entry) => !entry.pass);
  for (const entry of checks) {
    console.log(
      entry.pass
        ? `  ok    ${entry.name}`
        : `  FAIL  ${entry.name}${entry.detail ? ` -- ${entry.detail}` : ""}`,
    );
  }
  console.log("");
  if (failures.length) {
    console.error(`check-upstream: ${failures.length} drift check(s) failed.`);
    process.exit(1);
  }
  console.log(`check-upstream: ${checks.length} checks agree with MSMCP ${RELEASE.version}.`);
}

await main();
