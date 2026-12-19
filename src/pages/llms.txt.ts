import type { APIRoute } from "astro";
import {
  CAUTIONS,
  ENV_VARS,
  RELEASE,
  ROUTES,
  SERVER_COMMAND,
  TOOL_COUNT,
  TOOLS,
  UPSTREAM_DOCS,
} from "../data/msmcp.mjs";

/**
 * Generated plain-text orientation for AI-assisted documentation discovery.
 * `llms.txt` is an optional convention, not an interoperability guarantee.
 * Generated from the same data module as the pages so version, commands and
 * tool inventory cannot drift silently.
 */
export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL("https://msmcp.dev");
  const lines = [
    "# MSMCP",
    "",
    `> MSMCP ${RELEASE.version} is a local, privacy-preserving Model Context Protocol server for computational mass spectrometry (mzML, MGF, imzML; MSP/MGF/SQLite libraries) over stdio.`,
    "",
    `Published release: msmcp==${RELEASE.version} (Python ${RELEASE.python}+), tag commit ${RELEASE.commit}.`,
    `Install/run: ${SERVER_COMMAND}`,
    `Upstream: ${RELEASE.repo} · PyPI: https://pypi.org/project/${RELEASE.package}/${RELEASE.version}/ · Validation: ${UPSTREAM_DOCS.scientificValidation}`,
    `Tool count: ${TOOL_COUNT} (${TOOLS.map((tool) => tool.name).join(", ")})`,
    "",
    "## Boundaries",
    "",
    "- Local stdio child process; no hosted service, accounts, credentials, tracking or client-side JavaScript.",
    "- Core analytical path makes no network calls. Optional DreaMS/LSM-MS2 embedding backends may load or download model weights (openWorldHint=true) unless local checkpoints are pre-provisioned; see /security/.",
    "- Library search returns uncalibrated similarity-ranked candidates, not identifications; no p-values, q-values or FDR are reported.",
    "- Invalid requests return structured tool errors (`isError: true`, `structuredContent.error.code`); scientific negatives and insufficient-evidence statuses remain successful results.",
    "- If `MSMCP_ALLOWED_ROOT` is unset, the allowed root defaults to the server working directory; set it to a dedicated data directory.",
    "",
    "## Pages",
    "",
    ...ROUTES.map(
      (route) =>
        `- [${route.title ?? route.label}](${new URL(route.path, origin).toString()}): ${route.description}`,
    ),
    "",
    "## Environment variables",
    "",
    ...ENV_VARS.map(
      (entry) => `- \`${entry.name}\` (default: ${entry.defaultVal}): ${entry.effect}`,
    ),
    "",
    "## Interpretation cautions",
    "",
    ...CAUTIONS.map((caution) => `- ${caution.text}`),
    "",
    "This file is a generated orientation aid, not a substitute for the pages or the pinned upstream validation documents.",
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
