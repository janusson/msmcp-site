#!/usr/bin/env python3
"""Re-capture the scientific values the site publishes.

The site prints tool output, never hand-written numbers. This script runs the
pinned MSMCP release as a real stdio server through the MCP Python SDK and
prints the calls used on the pages, so a release bump can be checked against
what the tools actually return.

Not part of the build: it needs network access (`uvx` resolves the pinned
distribution), Python's `uv`, and the example fixtures from the upstream tag.

    uv run --with "mcp[cli]>=2.2.0" python scripts/capture-examples.py \\
        --examples-dir /path/to/MSMCP/examples

Copy the printed values into `VALUES` in src/data/msmcp.mjs, then run
`make all`. `scripts/check-upstream.mjs` separately proves the version, tool
names, tolerances, adducts and environment defaults still match the tag.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import tempfile
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


def release_version() -> str:
    """Read the single authoritative release version from the site data module."""
    source = Path(__file__).resolve().parents[1] / "src" / "data" / "msmcp.mjs"
    match = re.search(r'version:\s*"([^"]+)"', source.read_text(encoding="utf-8"))
    if match is None:
        sys.exit(f"cannot read RELEASE.version from {source}")
    return match.group(1)


async def capture(examples_dir: Path) -> None:
    with tempfile.TemporaryDirectory() as workdir:
        root = Path(workdir)
        fixture_paths = {}
        for name in ("caffeine_spectrum.mgf", "caffeine_library.msp"):
            source = examples_dir / name
            if not source.exists():
                sys.exit(f"missing fixture: {source}")
            target = root / name
            target.write_bytes(source.read_bytes())
            fixture_paths[name] = target

        params = StdioServerParameters(
            command="uvx",
            args=["--python", "3.13", "--from", f"msmcp=={release_version()}", "msmcp"],
            env={**os.environ, "MSMCP_ALLOWED_ROOT": str(root)},
        )
        async with stdio_client(params) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()

                async def call(name: str, **arguments):
                    result = await session.call_tool(name, arguments)
                    text = "\n".join(getattr(c, "text", "") for c in result.content)
                    print(f"--- {name} {arguments} ---")
                    print(text)
                    return text

                await call("annotate_isotopes", identifier="C6H12O6", isotopologues=3)
                await call("predict_adduct_offset", adduct_string="[M+H]+")
                await call(
                    "validate_precursor", theoretical_mass=180.0634, experimental_mass=180.0628
                )
                await call(
                    "validate_precursor", theoretical_mass=194.0804, experimental_mass=194.0831
                )
                await call(
                    "compute_cosine",
                    query_peaks=[[110.0713, 40.0], [120.0808, 100.0], [136.0757, 60.0]],
                    reference_peaks=[
                        [110.0713, 40.0],
                        [120.0808, 100.0],
                        [136.0757, 60.0],
                        [500.1, 55.0],
                    ],
                )
                await call("list_spectra", file_path=str(fixture_paths["caffeine_spectrum.mgf"]))
                loaded = await call(
                    "load_spectrum",
                    file_path=str(fixture_paths["caffeine_spectrum.mgf"]),
                    spectrum_index=0,
                )
                reference = json.loads(loaded)["reference"]
                dispatched = await call(
                    "search_library",
                    database_file=str(fixture_paths["caffeine_library.msp"]),
                    spectrum_reference=reference,
                    instrument_class="orbitrap",
                )
                # Job IDs and reference tokens are random per run. Poll the job
                # once and print the report the workflow page quotes.
                job = re.search(r"[0-9a-f]{32}", dispatched)
                if job is None:
                    sys.exit("search_library did not return a job ID")
                await asyncio.sleep(2)
                await call("check_search_status", job_id=job.group(0))
                await call("release_reference", reference=reference)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--examples-dir",
        type=Path,
        required=True,
        help="the examples/ directory of the pinned MSMCP tag",
    )
    asyncio.run(capture(parser.parse_args().examples_dir))


if __name__ == "__main__":
    main()
