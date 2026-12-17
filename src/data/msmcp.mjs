/**
 * The MSMCP release this site documents, and every scientific value the site
 * prints — in one module.
 *
 * Two rules hold here:
 *
 * 1. Nothing in this file may be invented. Each value was read from the pinned
 *    upstream release (source, README, validation documents) or captured from
 *    the released tools themselves; `scripts/check-upstream.mjs` re-checks the
 *    machine-readable parts against that tag, and `README.md` documents how the
 *    captured tool output is regenerated.
 * 2. This is the only place the version, commands, tool list, tolerances,
 *    formats, environment defaults and validation statuses are written down.
 *    Pages import them; `scripts/verify-build.mjs` then checks that the built
 *    HTML still shows them. Bumping MSMCP is an edit here plus the verifier's
 *    expectations, not a search-and-replace across the site.
 */

export const RELEASE = {
  package: "msmcp",
  version: "1.0.4",
  python: "3.13",
  repo: "https://github.com/janusson/MSMCP",
  /** Upstream tagged commit for 1.0.4, from `git ls-remote --tags`. */
  commit: "106e5ca19fdd5b8113d0cf520ba449e78888e803",
  /** ISO date of that tag's commit (upstream `git log -1`). */
  taggedAt: "2026-12-17",
};

/** `msmcp==1.0.4` — the pinned distribution every command installs. */
export const PINNED_PACKAGE = `${RELEASE.package}==${RELEASE.version}`;

/** The stdio server command: hero, quickstart, and both client configs. */
export const SERVER_COMMAND = `uvx --python ${RELEASE.python} --from ${PINNED_PACKAGE} msmcp`;

/** The same invocation as the `command`/`args` a client config needs. */
export const SERVER_ARGS = ["--python", RELEASE.python, "--from", PINNED_PACKAGE, "msmcp"];

export const UV_TOOL_COMMAND = `uv tool install --python ${RELEASE.python} ${PINNED_PACKAGE}`;
export const PIP_COMMAND = `pip install ${PINNED_PACKAGE}`;
export const SOURCE_SYNC_COMMAND = `git clone --depth 1 --branch ${RELEASE.version} https://github.com/janusson/MSMCP && cd MSMCP && uv sync --locked`;

/** The placeholder root every example uses. Never a real local path. */
export const EXAMPLE_ROOT = "/absolute/path/to/ms-data";

export const PYPI_RELEASE_URL = `https://pypi.org/project/${RELEASE.package}/${RELEASE.version}/`;
export const RELEASE_NOTES_URL = `${RELEASE.repo}/releases/tag/${RELEASE.version}`;
export const ISSUES_URL = `${RELEASE.repo}/issues`;
export const CITATION_URL = `${RELEASE.repo}/blob/${RELEASE.version}/CITATION.cff`;
export const CHANGELOG_URL = `${RELEASE.repo}/blob/${RELEASE.version}/CHANGELOG.md`;
export const LICENSE_URL = `${RELEASE.repo}/blob/${RELEASE.version}/LICENSE`;
export const UV_URL = "https://docs.astral.sh/uv/";

/** A file in this release; a `#fragment` may be included. */
export const githubBlob = (filePath) => `${RELEASE.repo}/blob/${RELEASE.version}/${filePath}`;
/** A directory in this release. */
export const githubTree = (treePath) => `${RELEASE.repo}/tree/${RELEASE.version}/${treePath}`;
/** A file in this release served raw, so `curl` fetches the tagged bytes. */
export const githubRaw = (filePath) =>
  `${RELEASE.repo.replace("https://github.com", "https://raw.githubusercontent.com")}/${RELEASE.version}/${filePath}`;

/**
 * Upstream documents that are pinned by version and referenced from the site.
 * `anchor` entries are verified against the raw Markdown by `make check-links`,
 * so a renamed heading fails the check instead of silently landing at the top
 * of the file.
 */
export const UPSTREAM_DOCS = {
  readme: githubBlob("README.md"),
  changelog: githubBlob("CHANGELOG.md"),
  scientificValidation: githubBlob("SCIENTIFIC_VALIDATION.md"),
  similarityValidation: githubBlob("VALIDATION_SIMILARITY.md"),
  significanceValidation: githubBlob("VALIDATION_SIGNIFICANCE.md"),
  architecture: githubBlob("ARCHITECTURE.md"),
  distribution: githubBlob("docs/distribution.md"),
  registryManifest: githubBlob("server.json"),
  chromatograms: githubBlob("docs/chromatograms.md"),
  sqliteSchema: githubBlob("docs/sqlite_schema.md"),
  citation: CITATION_URL,
  examples: githubTree("examples"),
  license: LICENSE_URL,
  issues: ISSUES_URL,
};

/**
 * Related projects in the same ecosystem. Links point only at public pages:
 * MassFlow and ChromaMCP have public repositories, while MassPilot is a
 * proprietary in-development project described on the author's public site.
 * None of these projects is a runtime dependency of core MSMCP.
 */
export const RELATED_PROJECTS = [
  {
    id: "massflow",
    name: "MassFlow",
    status: "Exploratory alpha · MIT",
    href: "https://github.com/janusson/MassFlow",
    summary:
      "Local, chemically informed MS/MS spectral library-search engine with reproducible analytical data. MSMCP's core mzML/MGF readers are independent of it, and the optional imaging extra is the separate lowercase imaging distribution.",
  },
  {
    id: "chromamcp",
    name: "ChromaMCP",
    status: "Specification · no implementation yet",
    href: "https://github.com/janusson/ChromaMCP",
    summary:
      "Specification for chromatographic domain tools in AI-assisted scientific workflows. MSMCP's bounded chromatogram extraction does not implement ChromaMCP, and the two are not runtime dependencies of one another.",
  },
  {
    id: "masspilot",
    name: "MassPilot",
    status: "Proprietary · in development",
    href: "https://ericjanusson.ca/projects/#masspilot",
    summary:
      "Analytical chemistry workbench and evidence-review prototype for LC-HRMS identifications. Described on the author's project page; no public repository or released integration with MSMCP.",
  },
];

/** Pinned in-page anchors into upstream Markdown (checked by `make check-links`). */
export const UPSTREAM_ANCHORS = {
  scientificSummary: githubBlob("SCIENTIFIC_VALIDATION.md#2-status-summary"),
  isotopeCapability: githubBlob(
    "SCIENTIFIC_VALIDATION.md#4-capability-2--exact-mass-and-isotope-calculations",
  ),
  mzmlCapability: githubBlob(
    "SCIENTIFIC_VALIDATION.md#3-capability-1--spectral-parsing-and-ingestion",
  ),
  similarityCapability: githubBlob(
    "SCIENTIFIC_VALIDATION.md#5-capability-3--spectral-similarity-and-library-searching",
  ),
  significanceCapability: githubBlob(
    "SCIENTIFIC_VALIDATION.md#6-capability-4--statistical-significance-and-the-search-null-model",
  ),
  similarityReproduction: githubBlob("VALIDATION_SIMILARITY.md#reproduction"),
  similarityLimitations: githubBlob(
    "VALIDATION_SIMILARITY.md#limitations-and-unvalidated-assumptions",
  ),
  instrumentClasses: githubBlob("README.md#instrument-classes"),
  inputFormats: githubBlob("README.md#supported-input-formats"),
  securityNotes: githubBlob("README.md#security-notes"),
  configuration: githubBlob("README.md#configuration-reference"),
  limitations: githubBlob("README.md#known-limitations--roadmap"),
  provenance: githubBlob("README.md#provenance"),
  toolReference: githubBlob("README.md#tool-reference"),
};

/**
 * Every route, in navigation order. `sitemap.xml` is generated from this list,
 * the header renders it, and `verify-build` requires a built page per entry.
 */
export const ROUTES = [
  {
    path: "/",
    label: "Overview",
    description:
      "What MSMCP is, which analytical questions it answers locally, and where to start.",
  },
  {
    path: "/workflows/",
    label: "Workflows",
    description:
      "Two evidence-backed analytical workflows, from inspecting a run to interpreting a candidate list.",
  },
  {
    path: "/get-started/",
    label: "Get started",
    description: "Install the pinned release, connect an MCP host, and check the server is alive.",
  },
  {
    path: "/tools/",
    label: "Tools",
    description:
      "Task-oriented guidance for each analytical question, then the complete reference for all registered tools.",
  },
  {
    path: "/inputs/",
    label: "Inputs",
    title: "Inputs & libraries",
    description:
      "Which acquisition and library formats are read, which need conversion, and how missing metadata is handled.",
  },
  {
    path: "/interpretation/",
    label: "Interpretation",
    description:
      "How to read an MSMCP result: what is measured, assumed, computed, ranked, and what remains unestablished.",
  },
  {
    path: "/validation/",
    label: "Validation",
    description:
      "VALIDATED, PARTIAL and NOT VALIDATED status per capability, each linked to its pinned upstream evidence.",
  },
  {
    path: "/security/",
    label: "Security",
    description:
      "Local-data boundaries, runtime limits, configuration defaults, and what MSMCP does not do.",
  },
];

/** Instrument-class defaults from `src/msmcp/instruments.py` at 1.0.4. */
export const INSTRUMENT_CLASSES = [
  {
    name: "generic",
    note: "default class",
    precursor: "5.0 ppm",
    ms2: "0.02 Da",
    diagnostic: "0.02 Da",
  },
  {
    name: "orbitrap",
    note: "accurate mass",
    precursor: "5.0 ppm",
    ms2: "0.01 Da",
    diagnostic: "0.01 Da",
  },
  {
    name: "tof",
    note: "reflectron TOF",
    precursor: "15.0 ppm",
    ms2: "0.05 Da",
    diagnostic: "0.05 Da",
  },
  {
    name: "ion_trap",
    note: "unit resolution",
    precursor: "0.5 Da",
    ms2: "0.5 Da",
    diagnostic: "0.5 Da",
  },
  {
    name: "triple_quad",
    note: "unit resolution",
    precursor: "0.7 Da",
    ms2: "0.7 Da",
    diagnostic: "0.7 Da",
  },
];

/** The 14 canonical adducts `predict_adduct_offset` accepts (1.0.4). */
export const ADDUCTS = [
  "[M+H]+",
  "[M+Na]+",
  "[M+K]+",
  "[M+NH4]+",
  "[M+H-H2O]+",
  "[M+2H]2+",
  "[M+3H]3+",
  "[M+2Na-H]+",
  "[M-H]-",
  "[M+Cl]-",
  "[M+HCOO]-",
  "[M+CH3COO]-",
  "[M-H2O-H]-",
  "[M+Na-2H]-",
];

/** Environment variables and their documented 1.0.4 defaults. */
export const ENV_VARS = [
  {
    name: "MSMCP_ALLOWED_ROOT",
    defaultVal: "process working directory",
    effect:
      "Directory subtree every file-reading tool is confined to, including library paths. Symlinks resolving outside it are rejected.",
  },
  {
    name: "MSMCP_MAX_FILE_SIZE_BYTES",
    defaultVal: "500 MiB",
    effect:
      "Per-file ceiling, enforced on inflated bytes as they are read for .gz files and zlib-compressed mzML arrays.",
  },
  {
    name: "MSMCP_MAX_SPECTRA",
    defaultVal: "1000",
    effect:
      "Per-request spectrum cap for indexed loads, file-based search and QC scans. extract_chromatograms has its own 10,000 ceiling.",
  },
  {
    name: "MSMCP_MAX_REFERENCES",
    defaultVal: "128",
    effect:
      "Maximum live ptr:spectrum:… handles held in server memory. Exceeding it refuses new registrations rather than evicting data.",
  },
  {
    name: "MSMCP_MAX_TOTAL_BYTES",
    defaultVal: "512 MiB",
    effect: "Total payload ceiling across active server-side data references.",
  },
  {
    name: "MSMCP_REFERENCE_TTL_SECONDS",
    defaultVal: "3600",
    effect: "Reference lifetime in seconds, expired lazily on access. 0 disables expiry.",
  },
  {
    name: "MSMCP_EMBEDDING_BACKEND",
    defaultVal: "real",
    effect:
      "real requires installed foundation-model inference; mock selects test-only stand-ins and is never a production scoring basis.",
  },
  {
    name: "MSMCP_LIBRARY_FALLBACK",
    defaultVal: "refuse",
    effect:
      "refuse fails a search whose library is in an unsupported format; the exact value synthetic runs the labelled demonstration library instead. Any other value refuses.",
  },
  {
    name: "MSMCP_LSM_MS2_CKPT",
    defaultVal: "unset",
    effect: "Path to a bring-your-own LSM-MS2 checkpoint. Only point it at files you trust.",
  },
  {
    name: "MSMCP_LSM_MS2_ALLOW_UNSAFE",
    defaultVal: "unset",
    effect:
      "1 opts into full-pickle checkpoint loading, which can execute code from the file. Off by default.",
  },
];

/**
 * Registered tools. Every call below uses argument names and limits from the
 * released tool schemas; `scripts/check-upstream.mjs` re-derives the names from
 * `src/msmcp/tools/*.py` at the pinned tag.
 */
export const TOOL_GROUPS = [
  { id: "inspection", label: "Inspect an acquisition and manage references" },
  { id: "chemistry", label: "Check exact mass, adducts and isotopes" },
  { id: "similarity", label: "Compare MS/MS spectra" },
  { id: "chromatograms", label: "Extract chromatograms" },
  { id: "qc", label: "Review run quality" },
  { id: "search", label: "Search a local spectral library" },
  { id: "diagnostics", label: "Check the server" },
];

export const TOOLS = [
  {
    name: "ping",
    group: "diagnostics",
    purpose: "Check that the server process is running and reports its distribution metadata.",
    input: "No arguments.",
    output: "Status, message, and the installed imaging-distribution version or null.",
    readsFiles: false,
    reference: "none",
    state: "none",
    limits: "None.",
    caveats:
      "Reports installed massflow distribution metadata only; it does not verify imzML compatibility, and absence of that optional distribution is normal.",
    call: "ping()",
  },
  {
    name: "load_mzml_summary",
    group: "inspection",
    purpose: "Summarise the first spectra of a local mzML file as compact text.",
    input: "file_path; max_spectra (1–50, default 5); noise_threshold (default 0.0).",
    output:
      "Text block per spectrum: MS level, retention time, TIC, peak count, ten most intense peaks, base peak; a footer with the file's total spectrum count.",
    readsFiles: true,
    reference: "none",
    state: "none",
    limits:
      "mzML and mzML.gz only — it refuses MGF. max_spectra is capped at 50; TIC is summed before the noise threshold is applied.",
    caveats:
      "A capped summary is not a whole-run view; the footer states how many spectra were omitted.",
    call: 'load_mzml_summary(file_path="/data/run.mzML", max_spectra=5)',
  },
  {
    name: "list_spectra",
    group: "inspection",
    purpose: "Index a file's spectra so an MS2 query can be chosen instead of guessed.",
    input:
      "file_path; ms_level (optional); max_spectra (1–1000, default 200); min_peaks (default 0).",
    output: "Index table: spectrum index, MS level, retention time, precursor m/z, peak count.",
    readsFiles: true,
    reference: "none",
    state: "none",
    limits:
      "Reads .mzML, .mzML.gz, .mgf, .mgf.gz and .imzML; lists at most max_spectra matching spectra.",
    caveats:
      "The index is the source index, not a count of MS2 scans; a missing MS level or precursor stays unstated rather than inferred.",
    call: 'list_spectra(file_path="/data/run.mzML", ms_level=2)',
  },
  {
    name: "load_spectrum",
    group: "inspection",
    purpose: "Parse one spectrum and register its peaks server-side.",
    input: "file_path; spectrum_index (default 0, below MSMCP_MAX_SPECTRA).",
    output:
      "Structured metadata — reference, format, backend, MS level, retention time, precursor m/z, peak count, m/z range, TIC — plus provenance. Never the peaks.",
    readsFiles: true,
    reference: "creates",
    state: "creates a data reference",
    limits:
      "spectrum_index must sit below MSMCP_MAX_SPECTRA; registration fails when MSMCP_MAX_REFERENCES or MSMCP_MAX_TOTAL_BYTES is reached.",
    caveats:
      "The reference is an opaque random token that expires after MSMCP_REFERENCE_TTL_SECONDS and does not survive a server restart.",
    call: 'load_spectrum(file_path="/data/run.mzML", spectrum_index=0)',
  },
  {
    name: "summarise_reference",
    group: "inspection",
    purpose: "Read a registered spectrum back from server memory, with provenance.",
    input: "reference (a ptr:spectrum:… handle).",
    output: "The compact spectrum block plus the reference's provenance.",
    readsFiles: false,
    reference: "reads",
    state: "none",
    limits: "Uses the peaks already in memory; it does not re-read the file.",
    caveats: "A released or expired reference cannot be summarised; reload it from the file.",
    call: 'summarise_reference(reference="ptr:spectrum:…")',
  },
  {
    name: "release_reference",
    group: "inspection",
    purpose: "Free a registered spectrum immediately instead of waiting for expiry.",
    input: "reference.",
    output: "Confirmation that the stored peaks are no longer available.",
    readsFiles: false,
    reference: "reads",
    state: "mutates (idempotent)",
    limits: "Releasing an unknown or already-released handle is reported, not raised.",
    caveats: "Peaks held by a released reference must be reloaded from the file.",
    call: 'release_reference(reference="ptr:spectrum:…")',
  },
  {
    name: "predict_adduct_offset",
    group: "chemistry",
    purpose: "Return the exact mass shift of a canonical ionisation adduct.",
    input: "adduct_string (one of the 14 canonical adducts, case-insensitive).",
    output: "Polarity, charge state, exact mass shift in Da, and the m/z offset formula.",
    readsFiles: false,
    reference: "none",
    state: "none",
    limits: "Only the 14 tabulated adducts; anything else is rejected with the supported list.",
    caveats:
      "Electron binding and ionisation energies are neglected; for |z| > 1 the shift is divided by |z| in the offset expression.",
    call: 'predict_adduct_offset(adduct_string="[M+H]+")',
  },
  {
    name: "annotate_isotopes",
    group: "chemistry",
    purpose:
      "Compute the exact isotope envelope of a formula, or of a SMILES string with RDKit installed.",
    input:
      "identifier (formula or SMILES, ≤4,096 characters); is_smiles (default false); isotopologues (1–10, default 3).",
    output:
      "Reference-isotope mass and M … M+(n-1) masses with abundances normalised to M = 1.0000.",
    readsFiles: false,
    reference: "none",
    state: "none",
    limits:
      "Formula input is limited to 10,000 total atoms; SMILES needs the chem extra (RDKit) and fails closed without it.",
    caveats:
      "M is the lightest stable isotope of each element; for Fe and Se that is not the most abundant isotope, so the quoted monoisotopic mass is not the IUPAC value and the report says so. Fine structure is collapsed to nominal centroids — appropriate for unit resolution, not a profile-level model.",
    call: 'annotate_isotopes(identifier="C6H12O6", isotopologues=3)',
  },
  {
    name: "validate_precursor",
    group: "chemistry",
    purpose: "Gate an observed precursor mass against a theoretical mass at a stated tolerance.",
    input: "theoretical_mass, experimental_mass (both > 0); instrument_class (optional).",
    output:
      "Mass error with its unit, the class and tolerance applied, and a PASSED or REJECTED verdict.",
    readsFiles: false,
    reference: "none",
    state: "none",
    limits:
      "Tolerance comes from the instrument class: ppm for accurate-mass classes, Da for ion_trap and triple_quad. Default generic is 5.0 ppm.",
    caveats:
      "The class is a documented convention, not a parameter measured from the file; a rejection is evidence against the hypothesis under that assumption.",
    call: "validate_precursor(theoretical_mass=180.0634, experimental_mass=180.0628)",
  },
  {
    name: "compute_cosine",
    group: "similarity",
    purpose: "Score two MS/MS spectra by classical greedy cosine or a real embedding model.",
    input:
      "query_peaks or query_reference; reference_peaks or reference_reference; ms2_tolerance (Da, >0 and ≤1.0); instrument_class; scoring_method (classical, dreams, lsm-ms2).",
    output:
      "Cosinus score 0–1, matched peak counts and percentages, and the most intense unmatched query peaks.",
    readsFiles: false,
    reference: "reads",
    state: "none",
    limits:
      "Each side needs exactly one source and at least one peak; m/z must be finite and positive and intensity finite and non-negative. The window defaults to the class (0.02 Da for generic).",
    caveats:
      "A score is a normalised intensity agreement over all peaks, not a probability; embeddings require real model weights and raise rather than returning a plausible number. The optional DreaMS backend downloads its pre-trained checkpoint on first use; classical scoring never does.",
    call: "compute_cosine(query_peaks=[[120.0808, 100.0], [136.0757, 60.0]], reference_peaks=[[120.0808, 100.0], [136.0757, 60.0], [500.1000, 55.0]])",
  },
  {
    name: "extract_chromatograms",
    group: "chromatograms",
    purpose: "Return structured TIC, BPC and up to 20 XIC traces from one bounded mzML pass.",
    input:
      "file_path; targets_mz (≤20, empty for TIC/BPC only); tolerance (default 5.0); tolerance_unit (ppm or Da, case-sensitive); ms_level (default 1); retention_time_range_min; max_spectra (default and hard maximum 10,000).",
    output:
      "structuredContent schema 1.0: parallel scan arrays, TIC, BPC, XICs, acquisition counts, completeness, missing observations, warnings, mandatory SHA-256 source digest and provenance.",
    readsFiles: true,
    reference: "none",
    state: "none",
    limits:
      "mzML and mzML.gz only. Counts every source spectrum scanned, including other MS levels and scans outside the RT filter; exceeding the cap fails without partial traces.",
    caveats:
      "No smoothing, baseline correction, blank subtraction or identification. Absolute TIC/XIC/BPC comparisons between files are affected by acquisition settings and gain.",
    call: 'extract_chromatograms(file_path="/data/run.mzML", targets_mz=[195.0877], tolerance=5.0, tolerance_unit="ppm", ms_level=1)',
  },
  {
    name: "generate_qc_summary",
    group: "qc",
    purpose: "Report descriptive run-level quality metrics from a local acquisition.",
    input: "file_path; instrument_class (optional).",
    output:
      "Spectrum and TIC counts, peak density, observed intensity distribution (median and unscaled MAD over finite positive values), source precursor activation where stated, diagnostic m/z coincidences and isolation-window metadata.",
    readsFiles: true,
    reference: "none",
    state: "none",
    limits:
      "Scans at most MSMCP_MAX_SPECTRA and says when full-acquisition coverage is unconfirmed. instrument_class sets only the diagnostic-ion window; it does not set a noise floor or SNR scale.",
    caveats:
      "Intensity statistics are descriptive only — not a noise floor, calibrated SNR, threshold or cross-acquisition score. Diagnostic matches are observed m/z coincidences, not noise-supported fragment evidence or identification; isolation width is not purity.",
    call: 'generate_qc_summary(file_path="/data/run.mzML", instrument_class="orbitrap")',
  },
  {
    name: "search_library",
    group: "search",
    purpose: "Start an asynchronous similarity-ranked search of a local spectral library.",
    input:
      "database_file; experimental_file + spectrum_index, or spectrum_reference; scoring_method (default classical); chunk_size (100–10,000, default 2000); instrument_class.",
    output:
      "A job ID and the query context; check_search_status delivers the ranked report, showing the top 20 candidates while retaining the full ranked count.",
    readsFiles: true,
    reference: "reads",
    state: "starts a search job",
    limits:
      "MSP/NIST text, MGF and SQLite libraries are read from disk behind the allowed root; an unsupported format is refused unless MSMCP_LIBRARY_FALLBACK=synthetic opts into the labelled demonstration library. Non-MS2 and peakless queries are refused; the precursor gate applies only when the query is MS2 and states a usable positive precursor — a missing or non-physical precursor is reported as gate not applied (fragment-only exploratory).",
    caveats:
      "Hits are candidates ranked by the stated scorer; only the displayed top-20 records are retained in job memory. Every score must be finite in [0, 1] or the job fails, so a negative learned cosine is currently outside the contract. Significance is uncalibrated: no p-values, q-values or FDR claim. Embedding scoring is optional and separate from the offline core; the DreaMS backend downloads its checkpoint on first use, while LSM-MS2 loads only a checkpoint path you supply.",
    call: 'search_library(database_file="/data/libraries/library.msp", spectrum_reference="ptr:spectrum:…", instrument_class="orbitrap")',
  },
  {
    name: "check_search_status",
    group: "search",
    purpose: "Poll a dispatched search and retrieve its ranked report.",
    input: "job_id; full_report (default false).",
    output:
      "Queued/running status, then the full report once, then a short digest; failures report fixed recovery guidance or a generic internal error, with diagnostics in the server log.",
    readsFiles: false,
    reference: "none",
    state: "reads job state",
    limits: "The report is delivered once; later polls return a digest unless full_report=True.",
    caveats:
      "Job state is in memory and does not survive a restart; a lost job is reported as failed, not as still running.",
    call: 'check_search_status(job_id="<job ID from search_library>")',
  },
  {
    name: "cancel_search",
    group: "search",
    purpose: "Cancel a pending or running library search.",
    input: "job_id.",
    output: "Cancellation confirmation; an already-finished job is reported as finished.",
    readsFiles: false,
    reference: "none",
    state: "mutates (idempotent)",
    limits: "A cancelled scan's partial work is discarded rather than returned.",
    caveats:
      "Cancellation is not an identification result; re-dispatch if the search is still needed.",
    call: 'cancel_search(job_id="<job ID from search_library>")',
  },
];

export const TOOL_COUNT = TOOLS.length;

/** Acquisition and library formats, from the readers at the pinned tag. */
export const ACQUISITION_FORMATS = [
  {
    id: "mzml",
    extension: ".mzML, .mzML.gz",
    reader: "msmcp.mzml (core, no extra)",
    support: "Read",
    validation: "PARTIAL",
    notes:
      "Base64 float32/float64 arrays, optional zlib. Normalises scan time to minutes from a stated unit and refuses contradictory units. MS-Numpress arrays need the optional numpress extra (pynumpress 0.1.5); linear, PIC, SLOF and zlib-combined forms are supported.",
  },
  {
    id: "mgf",
    extension: ".mgf, .mgf.gz",
    reader: "msmcp.mgf (core)",
    support: "Read",
    validation: "NOT VALIDATED",
    notes:
      "Strict: an unparseable peak line raises rather than being skipped. Carries stated CHARGE and precursor m/z; missing values stay None.",
  },
  {
    id: "imzml",
    extension: ".imzML (+ .ibd)",
    reader: "optional imaging massflow",
    support: "Read with msmcp[imaging]",
    validation: "NOT VALIDATED",
    notes:
      "Pixel coordinates are preserved. Without the extra, a read raises a missing-dependency error rather than fabricating spectra. Importing the backend creates a logs/ directory in the working directory.",
  },
  {
    id: "vendor",
    extension: ".raw, .d, .wiff, .mzXML",
    reader: "none",
    support: "Refused with conversion guidance",
    validation: "—",
    notes:
      "Recognised and named; convert to mzML or MGF with your vendor's converter or MSConvert first. MSMCP does not read vendor-native files.",
  },
];

export const LIBRARY_FORMATS = [
  {
    id: "msp",
    extension: ".msp, .msp.gz",
    reader: "MSP/NIST-style text",
    support: "Read from disk",
    validation: "NOT VALIDATED",
    notes:
      "Most public libraries ship in this text format. Records stating polarity, charge or adduct are compared with the query; records omitting them stay ranked as unknown.",
  },
  {
    id: "mgf-library",
    extension: ".mgf, .mgf.gz",
    reader: "MGF",
    support: "Read from disk",
    validation: "NOT VALIDATED",
    notes:
      "Searchable as a library through the same provider interface and boundary as the acquisition reader. Retains source NAME and TITLE metadata; the display label uses NAME, then TITLE, then the record index.",
  },
  {
    id: "sqlite",
    extension: ".sqlite, .db",
    reader: "SQLite peak store",
    support: "Read from disk",
    validation: "NOT VALIDATED",
    notes:
      "Requires the documented spectra/peaks schema, a checkpointed database and no -wal, -shm or -journal sidecars. Built from an existing text library with the upstream script.",
  },
  {
    id: "synthetic",
    extension: "any unsupported path",
    reader: "labelled synthetic demo (opt-in)",
    support: "Refused by default",
    validation: "Mechanics only",
    notes:
      "An unsupported path is refused unless MSMCP_LIBRARY_FALLBACK is exactly synthetic. Then a deterministic demonstration library seeded from the file name is used, and the report names the fallback ahead of any hit table. Never treat such hits as evidence about a real compound.",
  },
];

/**
 * Validation status per capability, from SCIENTIFIC_VALIDATION.md §2 at 1.0.4.
 * Statuses are the upstream vocabulary and are not softened here.
 */
export const VALIDATION_STATUSES = [
  {
    status: "VALIDATED",
    meaning:
      "Every claim in the stated scope is supported by independent evidence within a justified tolerance, and the scope is the whole of the shipped behaviour for that operation.",
  },
  {
    status: "PARTIAL",
    meaning:
      "Some paths or claims are validated; other paths of the same capability are not yet covered by independent evidence.",
  },
  {
    status: "NOT VALIDATED",
    meaning:
      "The capability exists but no independent evidence yet supports the scientific claim. Software tests may still exist.",
  },
];

export const VALIDATION_CAPABILITIES = [
  {
    id: "mzml",
    capability: "mzML ingestion",
    scope:
      "Base64 float32/float64 peaks, optional zlib, MS level, scan time, precursor m/z and polarity accessions",
    status: "PARTIAL",
    evidence:
      "Independent writer in tests/test_scientific_validation.py; mzML 1.1.0 controlled vocabulary as reference",
    limitation:
      "Vendor writer quirks, Numpress, omitted cvParam defaults and the wider vendor-generated mzML range are outside the validated scope.",
    href: UPSTREAM_ANCHORS.mzmlCapability,
  },
  {
    id: "mgf",
    capability: "MGF ingestion",
    scope: "Field parsing and ion-mode mapping",
    status: "NOT VALIDATED",
    evidence: "Internal fixtures only",
    limitation: "No independently produced reference document.",
    href: UPSTREAM_ANCHORS.mzmlCapability,
  },
  {
    id: "imzml",
    capability: "imzML ingestion",
    scope: "Imaging acquisitions read through the optional imaging extra",
    status: "NOT VALIDATED",
    evidence: "Same-ecosystem fixture written by the same dependency that reads it back",
    limitation: "Not independent evidence; also outside the core install.",
    href: UPSTREAM_ANCHORS.mzmlCapability,
  },
  {
    id: "isotopes",
    capability: "Exact mass and isotope envelope",
    scope:
      "Reference-isotope mass (lightest stable isotope) and M / M+1 / M+2 abundances, algorithm and transcription",
    status: "VALIDATED",
    evidence:
      "Separate AME2020 / CIAAW transcription expanded in exact decimal arithmetic; constants themselves are cited, not re-measured",
    limitation:
      "For Fe and Se the lightest stable isotope is not the most abundant, so the quoted monoisotopic mass is not the IUPAC value and the report says so. Fine structure is collapsed to nominal centroids; the constants rest on AME2020 and CIAAW rather than on new measurements.",
    href: UPSTREAM_ANCHORS.isotopeCapability,
  },
  {
    id: "adducts",
    capability: "Adduct shifts",
    scope: "Exact delta for each of the 14 canonical ionisation pathways",
    status: "VALIDATED",
    evidence: "Recomputed from separately stated CODATA 2018 / AME2020 constants",
    limitation:
      "Electron binding and ionisation energies are neglected by the stated mass convention.",
    href: UPSTREAM_ANCHORS.isotopeCapability,
  },
  {
    id: "similarity",
    capability: "Similarity and library search",
    scope:
      "Classical scorer agreement, in-library top-1/top-k recovery on one pinned MassBank slice",
    status: "PARTIAL",
    evidence:
      "matchms 0.33.1 comparison and MassBank 2026.03 recovery, SHA-256 pinned; median |Δ| = 0, Spearman ρ = 0.9995 tie-aware, top-1 recovery 0.7360",
    limitation:
      "Retrieval of compounds already in the library, one positive-mode ESI MS2 slice, spectral-only ground truth, no confidence interval or FDR. Retrieval on this protocol is not accuracy on unknown compounds.",
    href: UPSTREAM_ANCHORS.similarityCapability,
  },
  {
    id: "significance",
    capability: "Search significance (p/q-values, FDR)",
    scope: "Calibrated false-discovery control",
    status: "NOT VALIDATED",
    evidence: "Internal counter-evidence at the extreme tail; production reporting withdrawn",
    limitation:
      "Production search returns similarity rankings only and reports no p-values, q-values or FDR. Restoring a claim needs independent calibration, which has not been done.",
    href: UPSTREAM_ANCHORS.significanceCapability,
  },
  {
    id: "mcp",
    capability: "MCP protocol integration and provenance",
    scope: "Real stdio session; provenance for the operations exercised",
    status: "PARTIAL",
    evidence:
      "Independent child-process session; provenance digest checked against an SHA-256 computed from file bytes",
    limitation:
      "Provenance completeness across every operation is not validated. load_spectrum and extract_chromatograms require a complete digest within the file-size budget; other provenance capture skips digests above 64 MiB.",
    href: UPSTREAM_ANCHORS.scientificSummary,
  },
];

/**
 * Scientific values the site prints. Each was captured from the released tool
 * (or the shipped fixture's bytes) and is asserted by the build verifier.
 */
export const VALUES = {
  isotope: {
    call: 'annotate_isotopes(identifier="C6H12O6", isotopologues=3)',
    monoisotopic: "180.0634",
    peaks: [
      { label: "M", mz: "180.0634", abundance: "1.0000" },
      { label: "M+1", mz: "181.0668", abundance: "0.0686" },
      { label: "M+2", mz: "182.0680", abundance: "0.0143" },
    ],
  },
  adduct: {
    call: 'predict_adduct_offset(adduct_string="[M+H]+")',
    shift: "+1.007276",
    polarity: "positive",
    charge: "+1",
  },
  precursorPass: {
    call: "validate_precursor(theoretical_mass=180.0634, experimental_mass=180.0628)",
    error: "3.33",
    unit: "ppm",
    classLine: "generic (precursor tolerance 5.0 ppm)",
    verdict: "VALIDATION PASSED",
  },
  precursorReject: {
    call: "validate_precursor(theoretical_mass=194.0804, experimental_mass=194.0831)",
    error: "13.91",
    unit: "ppm",
    verdict: "VALIDATION REJECTED",
  },
  cosine: {
    call: "compute_cosine(query_peaks=[[110.0713, 40.0], [120.0808, 100.0], [136.0757, 60.0]], reference_peaks=[[110.0713, 40.0], [120.0808, 100.0], [136.0757, 60.0], [500.1, 55.0]])",
    score: "0.9132",
    matched: "3 / 3 query peaks (100.0%)",
    referenceUtilised: "3 / 4 (75.0%)",
    tolerance: "±0.020 Da (instrument class 'generic')",
  },
  caffeine: {
    queryFile: "examples/caffeine_spectrum.mgf",
    libraryFile: "examples/caffeine_library.msp",
    querySha256: "b185682ea472c486f56119f8ddf130f7b40a9ddd80fa632895143dca7fc6a3f6",
    librarySha256: "b2cbfb00dec55518c82cdbdc813f3fe0b8d6d1dee86e6551b08b3763a2d9a436",
    listRow: { index: "0", ms: "MS2", rt: "2.20", precursor: "195.0877", peaks: "4" },
    reference: {
      nPeaks: "4",
      tic: "620.0",
      mzMin: "110.0713",
      mzMax: "138.0662",
      msLevel: "2",
      retentionTime: "2.2",
      precursor: "195.0877",
    },
    report: {
      librarySpectra: "5",
      scoring: "classical (greedy peak matching, ±0.01 Da)",
      instrumentClass: "orbitrap",
      precursorGate: "±5.0 ppm",
      eligibility:
        "1 matched, 0 unknown, 4 excluded before ranking (reasons: precursor outside declared tolerance (4))",
      rank: "1",
      compound: "Caffeine",
      formula: "C8H10N4O2",
      score: "1.0000",
      polarity: "positive",
      context: "matched",
    },
  },
};

/**
 * Cautions the verifier requires on the pages named here. They are phrased as
 * limits on interpretation, never as reassurance.
 */
export const CAUTIONS = [
  {
    id: "candidates",
    text: "A similarity score is a ranking value, not an identification probability, confidence level, p-value or q-value.",
    pages: ["index.html", "workflows/index.html", "interpretation/index.html", "tools/index.html"],
  },
  {
    id: "significance",
    text: "Production search reports similarity-ranked candidates only; it does not report p-values, q-values or calibrated FDR.",
    pages: ["index.html", "interpretation/index.html", "validation/index.html", "tools/index.html"],
  },
  {
    id: "hit-not-identification",
    text: "A library hit alone does not satisfy metabolite-identification standards.",
    pages: ["index.html", "interpretation/index.html", "validation/index.html"],
  },
  {
    id: "synthetic",
    text: "The shipped caffeine files are fabricated demonstration spectra; they exercise the search mechanics, not analytical performance.",
    pages: ["index.html", "workflows/index.html", "get-started/index.html"],
  },
  {
    id: "tests",
    text: "Passing software tests is not scientific validation.",
    pages: ["validation/index.html", "index.html"],
  },
  {
    id: "hardware",
    text: "MSMCP does not control instruments or acquire data.",
    pages: ["index.html", "security/index.html"],
  },
  {
    id: "local",
    text: "MSMCP is a local child-process stdio server, not a hosted API.",
    pages: ["index.html", "get-started/index.html", "security/index.html"],
  },
  {
    id: "model-download",
    text: "The core server makes no network calls; the optional DreaMS embedding backend downloads its pre-trained checkpoint on first use, while LSM-MS2 loads only a checkpoint path you supply.",
    pages: [
      "index.html",
      "get-started/index.html",
      "tools/index.html",
      "interpretation/index.html",
      "security/index.html",
    ],
  },
];
