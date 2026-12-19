#!/usr/bin/env python3
"""Independently verify every quantitative scientific example on the site.

Runs the pinned *published* MSMCP distribution over real stdio JSON-RPC,
asserts explicit expected outputs and fixture digests, checks the structured
error contract, and optionally writes a JSON evidence record.

The specification lives in ``tests/fixtures/scientific-examples.json``; the
site data module and the tutorials page are checked against the same values by
``scripts/verify-build.mjs`` and ``tests/site-contracts.test.mjs``.

Requires network access (or a warm uv cache) because ``uvx`` resolves the
pinned wheel, plus ``uv`` on PATH. Not part of the offline ``make all`` gate;
run it against every release candidate with ``make check-examples``.

    python3 scripts/verify-examples.py --json-out /tmp/msmcp-examples-receipt.json
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SPEC_PATH = ROOT / "tests" / "fixtures" / "scientific-examples.json"
DATA_PATH = ROOT / "src" / "data" / "msmcp.mjs"


def release_version() -> str:
    match = re.search(r'version:\s*"([^"]+)"', DATA_PATH.read_text(encoding="utf-8"))
    if match is None:
        sys.exit(f"cannot read RELEASE.version from {DATA_PATH}")
    return match.group(1)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Rpc:
    def __init__(self, proc: subprocess.Popen[str]) -> None:
        self.proc = proc
        self.next_id = 0

    def send(self, method: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        self.next_id += 1
        request = {
            "jsonrpc": "2.0",
            "id": self.next_id,
            "method": method,
            "params": params or {},
        }
        assert self.proc.stdin is not None and self.proc.stdout is not None
        self.proc.stdin.write(json.dumps(request) + "\n")
        self.proc.stdin.flush()
        while True:
            line = self.proc.stdout.readline()
            if not line:
                assert self.proc.stderr is not None
                raise RuntimeError(f"server exited early:\n{self.proc.stderr.read()}")
            message = json.loads(line)
            if message.get("id") == self.next_id:
                return message

    def call(self, name: str, **arguments: Any) -> dict[str, Any]:
        response = self.send("tools/call", {"name": name, "arguments": arguments})
        if "error" in response:
            raise RuntimeError(f"JSON-RPC error for {name}: {response['error']}")
        return response["result"]


def text(result: dict[str, Any]) -> str:
    return "\n".join(
        str(block.get("text", ""))
        for block in result.get("content", [])
        if block.get("type") == "text"
    )


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def parse_isotope_rows(output: str) -> dict[str, tuple[str, str]]:
    rows: dict[str, tuple[str, str]] = {}
    for match in re.finditer(
        r"^\|\s*(M(?:\+\d+)?)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|$",
        output,
        re.MULTILINE,
    ):
        rows[match.group(1)] = (match.group(2), match.group(3))
    return rows


def wait_for_report(rpc: Rpc, job_id: str) -> str:
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        result = rpc.call("check_search_status", job_id=job_id, full_report=True)
        require(not result.get("isError"), text(result))
        report = text(result)
        if "## Spectral Library Search Results" in report or "Failed" in report:
            return report
        time.sleep(0.1)
    raise TimeoutError(f"search job {job_id} did not finish")


def run_examples(spec: dict[str, Any], results: dict[str, str]) -> None:
    proc = subprocess.Popen(
        [
            "uvx",
            "--python",
            spec["package"]["python_floor"],
            "--from",
            f"{spec['package']['name']}=={release_version()}",
            "msmcp",
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
        env={**os.environ, "MSMCP_ALLOWED_ROOT": results["root"]},
    )
    rpc = Rpc(proc)
    try:
        init = rpc.send(
            "initialize",
            {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": {"name": "msmcp-site-example-verifier", "version": "1"},
            },
        )
        server_version = init["result"]["serverInfo"]["version"]
        require(
            server_version == release_version(),
            f"server version {server_version!r} != pinned {release_version()!r}",
        )
        assert proc.stdin is not None
        proc.stdin.write(
            json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n"
        )
        proc.stdin.flush()
        tools = rpc.send("tools/list")["result"]["tools"]
        require(len(tools) == 16, f"expected 16 tools, got {len(tools)}")
        results["server_version"] = server_version
        results["tool_count"] = len(tools)

        examples = {example["id"]: example for example in spec["examples"]}
        fixture = lambda name: Path(results["workdir"]) / name  # noqa: E731

        # 1 · Annual accurate-mass feature.
        ex = examples["accurate-mass-feature"]
        expected = ex["expected"]
        isotope = text(rpc.call("annotate_isotopes", identifier="C8H10N4O2", isotopologues=4))
        require(f"**{expected['monoisotopic']} Da**" in isotope, "caffeine monoisotopic mass")
        adduct = text(rpc.call("predict_adduct_offset", adduct_string="[M+H]+"))
        require(expected["adduct_shift"] in adduct, "proton adduct shift")
        passed = rpc.call(
            "validate_precursor",
            theoretical_mass=195.087676,
            experimental_mass=195.0877,
            instrument_class="orbitrap",
        )
        require(not passed.get("isError"), "passing precursor is a successful result")
        require(expected["pass_verdict"] in text(passed), "passing verdict")
        require(expected["pass_error_ppm"] in text(passed), "passing mass error")
        rejected = rpc.call(
            "validate_precursor",
            theoretical_mass=195.087676,
            experimental_mass=195.09,
            instrument_class="orbitrap",
        )
        require(not rejected.get("isError"), "scientific rejection is not a protocol error")
        require(expected["reject_verdict"] in text(rejected), "rejected verdict")
        require(expected["reject_error_ppm"] in text(rejected), "rejected mass error")
        results["accurate-mass-feature"] = "pass"

        # 2 · Isotope and adduct evidence.
        ex = examples["isotope-adduct-evidence"]
        expected = ex["expected"]
        glucose = text(rpc.call("annotate_isotopes", identifier="C6H12O6", isotopologues=3))
        require(f"**{expected['glucose_monoisotopic']} Da**" in glucose, "glucose mass")
        glucose_rows = parse_isotope_rows(glucose)
        for label, mz, abundance in expected["glucose_peaks"]:
            require(glucose_rows.get(label) == (mz, abundance), f"glucose {label}")
        caffeine = text(rpc.call("annotate_isotopes", identifier="C8H10N4O2", isotopologues=4))
        caffeine_rows = parse_isotope_rows(caffeine)
        for label, mz, abundance in expected["caffeine_peaks"]:
            require(caffeine_rows.get(label) == (mz, abundance), f"caffeine {label}")
        for adduct_string, key in (
            ("[M+H]+", "proton_shift"),
            ("[M+Na]+", "sodium_shift"),
            ("[M+2H]2+", "doubly_charged_shift"),
        ):
            output = text(rpc.call("predict_adduct_offset", adduct_string=adduct_string))
            require(expected[key] in output, f"{adduct_string} shift")
        results["isotope-adduct-evidence"] = "pass"

        # 3 · MS/MS cosine comparison.
        ex = examples["ms2-cosine-comparison"]
        expected = ex["expected"]
        query = [[110.0713, 40.0], [120.0808, 100.0], [136.0757, 60.0]]
        cosine = text(
            rpc.call(
                "compute_cosine",
                query_peaks=query,
                reference_peaks=[*query, [500.1, 55.0]],
            )
        )
        for key in ("score", "matched", "reference_utilised", "window"):
            require(expected[key] in cosine, f"cosine {key}: {expected[key]!r} not in output")
        results["ms2-cosine-comparison"] = "pass"

        # 4 · Reference-library match.
        ex = examples["reference-library-match"]
        expected = ex["expected"]
        listing = text(rpc.call("list_spectra", file_path=str(fixture("caffeine_spectrum.mgf"))))
        for cell in expected["list_row"]:
            require(cell in listing, f"list_spectra row cell {cell}")
        loaded = rpc.call("load_spectrum", file_path=str(fixture("caffeine_spectrum.mgf")))
        require(not loaded.get("isError"), text(loaded))
        metadata = json.loads(text(loaded))
        require(metadata["n_peaks"] == expected["n_peaks"], "loaded peak count")
        require(metadata["precursor_mz"] == expected["precursor_mz"], "loaded precursor")
        dispatched = text(
            rpc.call(
                "search_library",
                database_file=str(fixture("caffeine_library.msp")),
                spectrum_reference=metadata["reference"],
                scoring_method="classical",
                instrument_class="orbitrap",
                chunk_size=100,
            )
        )
        job_match = re.search(r"`([0-9a-f]{32})`", dispatched)
        require(job_match is not None, "search job id")
        report = wait_for_report(rpc, job_match.group(1))
        require(f"({expected['n_spectra']} spectra)" in report, "library spectrum count")
        require(expected["eligibility"] in report, "caffeine eligibility")
        hit = expected["top_hit"]
        require(
            re.search(
                rf"\|\s*{hit[0]}\s*\|\s*{hit[1]}\s*\|\s*{hit[2]}\s*\|\s*{hit[3]}\s*\|\s*{hit[4]}\s*\|\s*{hit[5]}\s*\|\s*{hit[6]}\s*\|",
                report,
            )
            is not None,
            "caffeine top-hit row",
        )
        rpc.call("release_reference", reference=metadata["reference"])
        results["reference-library-match"] = "pass"

        # 5 · Ambiguous library matches.
        ex = examples["ambiguous-library-search"]
        expected = ex["expected"]
        loaded = rpc.call("load_spectrum", file_path=str(fixture("caffeine_spectrum.mgf")))
        metadata = json.loads(text(loaded))
        dispatched = text(
            rpc.call(
                "search_library",
                database_file=str(fixture("ambiguous_library.msp")),
                spectrum_reference=metadata["reference"],
                instrument_class="orbitrap",
                chunk_size=100,
            )
        )
        job_match = re.search(r"`([0-9a-f]{32})`", dispatched)
        require(job_match is not None, "ambiguous search job id")
        report = wait_for_report(rpc, job_match.group(1))
        require(expected["eligibility"] in report, "ambiguous eligibility")
        for rank, compound, score, formula, context in expected["hits"]:
            require(
                re.search(
                    rf"\|\s*{rank}\s*\|\s*{compound}\s*\|\s*{score}\s*\|\s*195\.0877\s*\|\s*{formula}\s*\|\s*positive\s*\|\s*{context}\s*\|",
                    report,
                )
                is not None,
                f"ambiguous hit {compound}",
            )
        rpc.call("release_reference", reference=metadata["reference"])
        results["ambiguous-library-search"] = "pass"

        # 6 · Comparability evidence record.
        ex = examples["comparability-evidence-record"]
        expected = ex["expected"]
        comparability = rpc.call(
            "assess_acquisition_comparability",
            mass_tolerance_ppm=5.0,
            rt_tolerance_min=0.2,
            mass_residuals_ppm=[1.2, -0.8, 2.1],
            rt_residuals_min=[0.05, -0.03, 0.02],
            acquisition_profile_a={
                "polarity": "positive",
                "ms_level": 2,
                "activation_methods": ["HCD"],
                "collision_energy_ev": 35.0,
            },
            acquisition_profile_b={
                "polarity": "positive",
                "ms_level": 2,
                "activation_methods": ["HCD"],
                "collision_energy_ev": 35.0,
            },
        )
        require(not comparability.get("isError"), text(comparability))
        structured = comparability.get("structuredContent")
        require(isinstance(structured, dict), "comparability structuredContent")
        assert isinstance(structured, dict)
        require(structured["schema_version"] == expected["schema_version"], "schema version")
        require(structured["residual_evidence_sources"] == expected["evidence_sources"], "sources")
        report = structured["comparability"]
        require(report["status"] == expected["overall_status"], "overall status")
        require(report["mass"]["status"] == expected["mass_status"], "mass status")
        require(
            report["mass"]["interval"]["low"] == expected["mass_interval_low"]
            and report["mass"]["interval"]["high"] == expected["mass_interval_high"],
            "mass interval",
        )
        require(report["retention_time"]["status"] == expected["rt_status"], "RT status")
        require(
            report["retention_time"]["interval"]["low"] == expected["rt_interval_low"]
            and report["retention_time"]["interval"]["high"] == expected["rt_interval_high"],
            "RT interval",
        )
        require(
            report["acquisition_context"]["status"] == expected["context_status"],
            "context status",
        )
        results["comparability-evidence-record"] = "pass"

        # 7 · Structured error contract and leakage checks.
        error_cases = [
            ("ping", {"bogus": 1}, "UNKNOWN_ARGUMENT", ["bogus"]),
            (
                "compute_cosine",
                {"query_peaks": [[-5.0, 10.0]], "reference_peaks": [[120.0, 10.0]]},
                "INVALID_PEAK",
                ["query_peaks[0][0]"],
            ),
            ("predict_adduct_offset", {"adduct_string": "[M+Li]+"}, "INVALID_ADDUCT", ["adduct_string"]),
            ("annotate_isotopes", {"identifier": "CaCl2"}, "INVALID_FORMULA", ["identifier"]),
            ("load_spectrum", {"file_path": "/etc/hosts"}, "PATH_OUT_OF_ROOT", ["file_path"]),
            (
                "load_spectrum",
                {"file_path": str(Path(results["workdir"]) / "absent.mgf")},
                "FILE_INACCESSIBLE",
                ["file_path"],
            ),
            (
                "summarise_reference",
                {"reference": "ptr:spectrum:deadbeef"},
                "REFERENCE_INVALID",
                ["reference"],
            ),
            ("check_search_status", {"job_id": "not-a-job"}, "INVALID_ARGUMENT", ["job_id"]),
        ]
        for tool, arguments, code, field_paths in error_cases:
            result = rpc.call(tool, **arguments)
            require(result.get("isError") is True, f"{tool}: expected isError true")
            error = (result.get("structuredContent") or {}).get("error")
            require(isinstance(error, dict) and error.get("code") == code, f"{tool}: code {code}")
            require(error.get("field_paths") == field_paths, f"{tool}: field_paths {field_paths}")
            raw = json.dumps(result)
            for forbidden in ("/etc/hosts", "Traceback", results["workdir"]):
                require(forbidden not in raw, f"{tool}: leaked {forbidden!r}")
        unknown_job = rpc.call("check_search_status", job_id="0" * 32)
        require(unknown_job.get("isError") is False, "unknown job is a successful status")
        require("Failed (not found)" in text(unknown_job), "unknown job status text")
        results["error-contract"] = "pass"
    finally:
        if proc.poll() is None:
            if proc.stdin is not None:
                proc.stdin.close()
            proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json-out", type=Path, help="write a JSON verification receipt")
    args = parser.parse_args()

    spec = json.loads(SPEC_PATH.read_text(encoding="utf-8"))
    require(
        spec["package"]["version"] == release_version(),
        f"example spec version {spec['package']['version']} != site {release_version()}",
    )
    results: dict[str, str] = {}
    for fixture in spec["fixtures"]:
        path = ROOT / fixture["path"]
        require(path.exists(), f"missing fixture {fixture['path']}")
        digest = sha256(path)
        require(digest == fixture["sha256"], f"digest mismatch for {fixture['path']}: {digest}")
        results[f"fixture:{fixture['id']}"] = digest
    print(f"fixtures: {len(spec['fixtures'])} SHA-256 hashes match")

    with tempfile.TemporaryDirectory() as workdir:
        for fixture in spec["fixtures"]:
            shutil.copyfile(ROOT / fixture["path"], Path(workdir) / Path(fixture["path"]).name)
        results["root"] = workdir
        results["workdir"] = workdir
        run_examples(spec, results)
        results.pop("root", None)
        results.pop("workdir", None)

    for example in spec["examples"]:
        print(
            f"  ok    {example['id']} — {example['title']} "
            f"(msmcp {spec['package']['version']})"
        )
    print("  ok    error-contract — structured errors, scientific negatives, no leakage")
    print("")
    print(
        f"verify-examples: {len(spec['examples']) + 1} checks passed against "
        f"msmcp {release_version()} with {len(spec['fixtures'])} pinned fixtures."
    )

    if args.json_out:
        receipt = {
            "package": spec["package"],
            "fixtures": {
                fixture["id"]: {"path": fixture["path"], "sha256": fixture["sha256"]}
                for fixture in spec["fixtures"]
            },
            "examples": spec["examples"],
            "results": results,
        }
        args.json_out.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        print(f"receipt: {args.json_out}")


if __name__ == "__main__":
    main()
