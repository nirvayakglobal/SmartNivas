#!/usr/bin/env python3
"""Generate a unified, human-readable HTML & console summary report for SmartNivas E2E runs.

Reads:
  - logs/reports/pytest-gate-push.xml
  - logs/reports/playwright-primary-results.json
  - logs/reports/pw-*.json (per-section isolated Playwright JSON reports)
  - logs/reports/playwright-isolated-results.json (fallback if present)
  - logs/reports/maestro-report.html (linked if present)

Writes:
  - logs/reports/smartnivas-e2e-summary.html
"""

from __future__ import annotations

import datetime as dt
import glob
import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional

ANSI_RE = re.compile(r"\x1B\[[0-9;?]*[ -/]*[@-~]|\x1B\][^\x07]*\x07")


def strip_ansi(text: str) -> str:
    return ANSI_RE.sub("", text or "").strip()


def explain_failure(message: str) -> str:
    """Translate raw Playwright/pytest errors into a clear, actionable plain-English reason."""
    clean = strip_ansi(message).lower()
    if not clean:
        return "Test failed without a detailed error message. Check the console log for stack trace."
    if "econnrefused" in clean or "err_connection_refused" in clean:
        return "Server not reachable (connection refused). Verify Flask (:5002) or Expo Web (:8081) is running."
    if "timed out" in clean or "timeout" in clean:
        if "tobevisible" in clean or "locator" in clean:
            return "Timed out waiting for a UI element to appear or become visible (check selector, loading state, or missing data)."
        if "navigation" in clean or "goto" in clean:
            return "Page navigation timed out. Check if the route loads correctly and backend APIs respond promptly."
        return "Test exceeded its time limit before completing."
    if "strict mode violation" in clean:
        return "Selector matched multiple elements on the page. Tighten the locator/data-testid to target a single element."
    if "expect(" in clean and ("received" in clean or "expected" in clean):
        return "Assertion mismatch: actual UI text, value, status code, or state differed from expected."
    if "401" in clean or "unauthorized" in clean:
        return "Authentication failed (HTTP 401 Unauthorized). Check login credentials or session/JWT token setup."
    if "403" in clean or "forbidden" in clean:
        return "Permission denied (HTTP 403 Forbidden). Check RBAC role permissions or endpoint guard."
    if "404" in clean or "not found" in clean:
        return "Resource or API endpoint not found (HTTP 404). Check route URL or seed data."
    if "500" in clean or "internal server error" in clean:
        return "Backend server error (HTTP 500). Check logs/e2e_flask_5002.log for the Python traceback."
    if "browser has been closed" in clean or "target page, context or browser has been closed" in clean:
        return "Browser closed unexpectedly during the test (possible crash or interrupted run)."
    first_line = strip_ansi(message).splitlines()[0][:180]
    return first_line


@dataclass
class TestRecord:
    section: str
    module: str
    title: str
    status: str  # passed | failed | skipped | flaky
    duration_ms: float
    file_loc: str = ""
    error_message: str = ""
    reason: str = ""


@dataclass
class SectionSummary:
    name: str
    passed: int = 0
    failed: int = 0
    skipped: int = 0
    flaky: int = 0
    duration_ms: float = 0.0
    tests: List[TestRecord] = field(default_factory=list)
    report_link: str = ""

    @property
    def total(self) -> int:
        return self.passed + self.failed + self.skipped + self.flaky

    @property
    def status(self) -> str:
        if self.failed > 0:
            return "FAIL"
        if self.total == 0:
            return "SKIPPED"
        return "PASS"


def parse_pytest_xml(xml_path: Path) -> Optional[SectionSummary]:
    if not xml_path.exists():
        return None
    sec = SectionSummary(name="Backend Gate Push Tests (pytest)")
    try:
        tree = ET.parse(xml_path)
        root = tree.getroot()
        suites = [root] if root.tag == "testsuite" else list(root.findall("testsuite"))
        for suite in suites:
            for case in suite.findall("testcase"):
                classname = case.attrib.get("classname", "pytest")
                name = case.attrib.get("name", "unknown")
                dur_ms = float(case.attrib.get("time", "0") or 0) * 1000.0
                failure = case.find("failure")
                error = case.find("error")
                skipped = case.find("skipped")
                if failure is not None or error is not None:
                    node = failure if failure is not None else error
                    msg = (node.attrib.get("message", "") + "\n" + (node.text or "")).strip()
                    sec.failed += 1
                    sec.tests.append(
                        TestRecord(
                            section=sec.name,
                            module=classname,
                            title=name,
                            status="failed",
                            duration_ms=dur_ms,
                            file_loc=classname,
                            error_message=strip_ansi(msg)[:2500],
                            reason=explain_failure(msg),
                        )
                    )
                elif skipped is not None:
                    sec.skipped += 1
                    sec.tests.append(
                        TestRecord(
                            section=sec.name,
                            module=classname,
                            title=name,
                            status="skipped",
                            duration_ms=dur_ms,
                            file_loc=classname,
                        )
                    )
                else:
                    sec.passed += 1
                    sec.tests.append(
                        TestRecord(
                            section=sec.name,
                            module=classname,
                            title=name,
                            status="passed",
                            duration_ms=dur_ms,
                            file_loc=classname,
                        )
                    )
                sec.duration_ms += dur_ms
    except Exception as exc:
        sec.failed += 1
        sec.tests.append(
            TestRecord(
                section=sec.name,
                module="pytest-gate-push.xml",
                title="Failed to parse pytest XML report",
                status="failed",
                duration_ms=0,
                error_message=str(exc),
                reason=f"XML parsing error: {exc}",
            )
        )
    return sec


def walk_playwright_suites(suite: dict, parent_titles: List[str], section: SectionSummary) -> None:
    title = suite.get("title") or ""
    titles = parent_titles + ([title] if title else [])
    for spec in suite.get("specs") or []:
        spec_title = spec.get("title") or "Untitled test"
        file_name = spec.get("file") or suite.get("file") or ""
        line_no = spec.get("line") or ""
        file_loc = f"{file_name}:{line_no}" if line_no else file_name
        module = Path(file_name).name if file_name else (titles[0] if titles else section.name)
        full_title = " > ".join(titles[1:] + [spec_title]) if len(titles) > 1 else spec_title

        for test in spec.get("tests") or []:
            results = test.get("results") or []
            last = results[-1] if results else {}
            pw_status = (test.get("status") or last.get("status") or "skipped").lower()
            dur_ms = float(sum(r.get("duration") or 0 for r in results))

            if pw_status == "expected":
                norm_status = "passed"
                section.passed += 1
            elif pw_status == "flaky":
                norm_status = "flaky"
                section.flaky += 1
            elif pw_status == "skipped":
                norm_status = "skipped"
                section.skipped += 1
            else:
                norm_status = "failed"
                section.failed += 1

            err_msg = ""
            reason = ""
            if norm_status in ("failed", "flaky"):
                errors = last.get("errors") or []
                if errors:
                    parts = [strip_ansi(e.get("message") or e.get("value") or "") for e in errors]
                    err_msg = "\n\n".join(p for p in parts if p)[:2500]
                elif last.get("error"):
                    err_msg = strip_ansi(last["error"].get("message") or "")[:2500]
                reason = explain_failure(err_msg)

            section.duration_ms += dur_ms
            section.tests.append(
                TestRecord(
                    section=section.name,
                    module=module,
                    title=full_title,
                    status=norm_status,
                    duration_ms=dur_ms,
                    file_loc=file_loc,
                    error_message=err_msg,
                    reason=reason,
                )
            )
    for child in suite.get("suites") or []:
        walk_playwright_suites(child, titles, section)


def parse_playwright_json(json_path: Path, section_name: str, report_link: str = "") -> Optional[SectionSummary]:
    if not json_path.exists():
        return None
    sec = SectionSummary(name=section_name, report_link=report_link)
    try:
        data = json.loads(json_path.read_text(encoding="utf-8", errors="replace"))
        for suite in data.get("suites") or []:
            walk_playwright_suites(suite, [], sec)
    except Exception as exc:
        sec.failed += 1
        sec.tests.append(
            TestRecord(
                section=section_name,
                module=json_path.name,
                title="Failed to parse Playwright JSON report",
                status="failed",
                duration_ms=0,
                error_message=str(exc),
                reason=f"JSON parsing error: {exc}",
            )
        )
    return sec


def fmt_dur(ms: float) -> str:
    sec = ms / 1000.0
    if sec < 60:
        return f"{sec:.1f}s"
    mins = int(sec // 60)
    rem = sec - mins * 60
    return f"{mins}m {rem:.0f}s"


def section_label_from_filename(path: Path) -> str:
    mapping = {
        "pw-web-public.json": "Web Public Website (W-01)",
        "pw-web-auth.json": "Web Unified & Super Admin Login (W-02, W-03)",
        "pw-web-crm.json": "Central Super Admin CRM (W-05 to W-09)",
        "pw-web-admin.json": "Society Admin Portal (W-04, W-10 to W-26)",
        "pw-api-contracts.json": "API Contracts (A-01 to A-14)",
        "pw-security.json": "API Contracts, Security, PII & IDOR (A-01 to A-14)",
        "pw-features.json": "Mobile Web Features Completion",
        "pw-mobile-compat.json": "Mobile OS & Viewport Compatibility",
        "pw-mobile-expo-web.json": "Mobile Expo Web E2E",
        "pw-full-coverage.json": "Full Coverage & Responsiveness",
        "pw-cross-platform.json": "Cross-Platform Flows Web <-> Mobile (CP-01 to CP-12)",
    }
    return mapping.get(path.name, path.stem.replace("pw-", "").replace("-", " ").title())


def build_html(sections: List[SectionSummary], maestro_exists: bool, generated_at: str) -> str:
    total = sum(s.total for s in sections)
    passed = sum(s.passed for s in sections)
    failed = sum(s.failed for s in sections)
    flaky = sum(s.flaky for s in sections)
    skipped = sum(s.skipped for s in sections)
    dur_ms = sum(s.duration_ms for s in sections)
    pass_rate = (passed / max(total - skipped, 1)) * 100.0 if total else 0.0

    failed_tests = [t for s in sections for t in s.tests if t.status == "failed"]
    all_tests = [t for s in sections for t in s.tests]

    sec_rows = []
    for s in sections:
        badge_cls = "badge-pass" if s.status == "PASS" else ("badge-fail" if s.status == "FAIL" else "badge-skip")
        link_html = f'<a href="{html.escape(s.report_link)}" target="_blank">Open Native Report</a>' if s.report_link else "-"
        sec_rows.append(
            f"<tr>"
            f"<td><strong>{html.escape(s.name)}</strong></td>"
            f"<td><span class='badge {badge_cls}'>{s.status}</span></td>"
            f"<td class='num'>{s.total}</td>"
            f"<td class='num text-pass'>{s.passed}</td>"
            f"<td class='num text-fail'>{s.failed}</td>"
            f"<td class='num text-warn'>{s.flaky}</td>"
            f"<td class='num text-muted'>{s.skipped}</td>"
            f"<td class='num'>{fmt_dur(s.duration_ms)}</td>"
            f"<td>{link_html}</td>"
            f"</tr>"
        )
    if maestro_exists:
        sec_rows.append(
            "<tr>"
            "<td><strong>Mobile Native Flows (Maestro M-01 to M-19)</strong></td>"
            "<td><span class='badge badge-info'>SEE REPORT</span></td>"
            "<td class='num' colspan='6'>Detailed flow results stored in Maestro HTML report</td>"
            "<td><a href='maestro-report.html' target='_blank'>Open Maestro Report</a></td>"
            "</tr>"
        )

    fail_cards = []
    for idx, t in enumerate(failed_tests, start=1):
        fail_cards.append(
            f"<div class='fail-card'>"
            f"<div class='fail-header'>"
            f"<span class='badge badge-fail'>FAILED #{idx}</span>"
            f"<span class='fail-module'>{html.escape(t.section)} &middot; <code>{html.escape(t.module)}</code></span>"
            f"<span class='fail-dur'>{fmt_dur(t.duration_ms)}</span>"
            f"</div>"
            f"<div class='fail-title'>{html.escape(t.title)}</div>"
            f"<div class='fail-reason'><strong>Why it failed:</strong> {html.escape(t.reason)}</div>"
            + (f"<div class='fail-loc'><strong>Location:</strong> <code>{html.escape(t.file_loc)}</code></div>" if t.file_loc else "")
            + (f"<details><summary>Show full error details</summary><pre>{html.escape(t.error_message)}</pre></details>" if t.error_message else "")
            + "</div>"
        )

    all_rows = []
    for t in all_tests:
        badge_cls = {
            "passed": "badge-pass",
            "failed": "badge-fail",
            "flaky": "badge-warn",
            "skipped": "badge-skip",
        }.get(t.status, "badge-skip")
        reason_cell = html.escape(t.reason) if t.status in ("failed", "flaky") else ""
        all_rows.append(
            f"<tr class='test-row' data-status='{t.status}'>"
            f"<td><span class='badge {badge_cls}'>{t.status.upper()}</span></td>"
            f"<td>{html.escape(t.section)}</td>"
            f"<td><code>{html.escape(t.module)}</code></td>"
            f"<td>{html.escape(t.title)}</td>"
            f"<td class='num'>{fmt_dur(t.duration_ms)}</td>"
            f"<td class='reason-cell'>{reason_cell}</td>"
            f"</tr>"
        )

    overall_status = "PASS" if failed == 0 and total > 0 else ("FAIL" if failed > 0 else "NO RESULTS")
    overall_cls = "badge-pass" if overall_status == "PASS" else ("badge-fail" if overall_status == "FAIL" else "badge-skip")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Smart Nivas — E2E Test Summary Report</title>
<style>
  :root {{
    --bg: #F7F9FB;
    --card: #FFFFFF;
    --ink: #0F172A;
    --ink-2: #334155;
    --muted: #64748B;
    --border: #E2E8F0;
    --primary: #2563EB;
    --pass: #15803D;
    --pass-bg: #DCFCE7;
    --fail: #B91C1C;
    --fail-bg: #FEE2E2;
    --warn: #A16207;
    --warn-bg: #FEF9C3;
    --skip-bg: #F1F5F9;
    --info-bg: #EFF6FF;
  }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: var(--bg); color: var(--ink); line-height: 1.5; }}
  .container {{ max-width: 1400px; margin: 0 auto; padding: 24px; }}
  header {{ display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }}
  h1 {{ margin: 0; font-size: 22px; font-weight: 700; }}
  .meta {{ color: var(--muted); font-size: 13px; }}
  .kpis {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 20px; }}
  .kpi {{ background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }}
  .kpi-label {{ font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }}
  .kpi-val {{ font-size: 26px; font-weight: 700; margin-top: 4px; }}
  .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 18px 20px; margin-bottom: 20px; }}
  .card h2 {{ margin: 0 0 12px 0; font-size: 16px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
  th, td {{ text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--border); vertical-align: top; }}
  th {{ background: #F8FAFC; font-weight: 600; color: var(--ink-2); position: sticky; top: 0; }}
  .num {{ text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }}
  .text-pass {{ color: var(--pass); font-weight: 600; }}
  .text-fail {{ color: var(--fail); font-weight: 600; }}
  .text-warn {{ color: var(--warn); font-weight: 600; }}
  .text-muted {{ color: var(--muted); }}
  .badge {{ display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.03em; white-space: nowrap; }}
  .badge-pass {{ background: var(--pass-bg); color: var(--pass); }}
  .badge-fail {{ background: var(--fail-bg); color: var(--fail); }}
  .badge-warn {{ background: var(--warn-bg); color: var(--warn); }}
  .badge-skip {{ background: var(--skip-bg); color: var(--muted); }}
  .badge-info {{ background: var(--info-bg); color: var(--primary); }}
  code {{ font-family: 'JetBrains Mono', Consolas, monospace; font-size: 12px; background: #F1F5F9; padding: 1px 5px; border-radius: 4px; }}
  a {{ color: var(--primary); text-decoration: none; }}
  a:hover {{ text-decoration: underline; }}
  .fail-card {{ border: 1px solid #FECACA; background: #FEF2F2; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; }}
  .fail-header {{ display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }}
  .fail-module {{ font-size: 12px; color: var(--ink-2); }}
  .fail-dur {{ margin-left: auto; font-size: 12px; color: var(--muted); }}
  .fail-title {{ font-weight: 600; font-size: 14px; margin-bottom: 6px; }}
  .fail-reason {{ font-size: 13px; color: #7F1D1D; margin-bottom: 4px; }}
  .fail-loc {{ font-size: 12px; color: var(--ink-2); margin-bottom: 6px; }}
  pre {{ background: #0F172A; color: #F8FAFC; padding: 12px; border-radius: 6px; overflow-x: auto; font-size: 12px; margin: 8px 0 0 0; white-space: pre-wrap; word-break: break-word; }}
  details summary {{ cursor: pointer; font-size: 12px; color: var(--primary); font-weight: 600; }}
  .toolbar {{ display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; align-items: center; }}
  .toolbar button {{ padding: 6px 12px; border: 1px solid var(--border); background: #FFFFFF; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600; color: var(--ink-2); }}
  .toolbar button.active {{ background: var(--primary); color: #FFFFFF; border-color: var(--primary); }}
  .toolbar input {{ margin-left: auto; padding: 6px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 13px; min-width: 240px; }}
  .table-wrap {{ max-height: 600px; overflow-y: auto; border: 1px solid var(--border); border-radius: 8px; }}
  .reason-cell {{ font-size: 12px; color: #7F1D1D; max-width: 340px; }}
</style>
</head>
<body>
<div class="container">
  <header>
    <div>
      <h1>Smart Nivas &mdash; Consolidated E2E Test Report <span class="badge {overall_cls}">{overall_status}</span></h1>
      <div class="meta">Generated at {html.escape(generated_at)} &middot; Isolated Test DB: <code>smart_nivas_e2e</code></div>
    </div>
  </header>

  <section class="kpis">
    <div class="kpi"><div class="kpi-label">Total Tests</div><div class="kpi-val">{total}</div></div>
    <div class="kpi"><div class="kpi-label">Passed</div><div class="kpi-val text-pass">{passed}</div></div>
    <div class="kpi"><div class="kpi-label">Failed</div><div class="kpi-val text-fail">{failed}</div></div>
    <div class="kpi"><div class="kpi-label">Flaky</div><div class="kpi-val text-warn">{flaky}</div></div>
    <div class="kpi"><div class="kpi-label">Skipped</div><div class="kpi-val text-muted">{skipped}</div></div>
    <div class="kpi"><div class="kpi-label">Pass Rate</div><div class="kpi-val">{pass_rate:.1f}%</div></div>
    <div class="kpi"><div class="kpi-label">Duration</div><div class="kpi-val">{fmt_dur(dur_ms)}</div></div>
  </section>

  <section class="card">
    <h2>Section-by-Section Summary</h2>
    <table>
      <thead>
        <tr>
          <th>Section / Module Group</th>
          <th>Status</th>
          <th class="num">Total</th>
          <th class="num">Passed</th>
          <th class="num">Failed</th>
          <th class="num">Flaky</th>
          <th class="num">Skipped</th>
          <th class="num">Duration</th>
          <th>Report</th>
        </tr>
      </thead>
      <tbody>
        {''.join(sec_rows) if sec_rows else '<tr><td colspan="9" class="text-muted">No test result files found.</td></tr>'}
      </tbody>
    </table>
  </section>

  <section class="card">
    <h2>Failed Tests Review ({len(failed_tests)})</h2>
    {''.join(fail_cards) if fail_cards else '<div class="text-pass"><strong>No failures!</strong> Every executed test passed.</div>'}
  </section>

  <section class="card">
    <h2>All Test Cases ({len(all_tests)})</h2>
    <div class="toolbar">
      <button class="active" onclick="filterTests('all', this)">All ({len(all_tests)})</button>
      <button onclick="filterTests('passed', this)">Passed ({passed})</button>
      <button onclick="filterTests('failed', this)">Failed ({failed})</button>
      <button onclick="filterTests('flaky', this)">Flaky ({flaky})</button>
      <button onclick="filterTests('skipped', this)">Skipped ({skipped})</button>
      <input type="text" id="searchBox" placeholder="Search module, test name, or error..." oninput="applyFilters()" />
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Status</th>
            <th>Section</th>
            <th>Module / Spec File</th>
            <th>Test Case</th>
            <th class="num">Duration</th>
            <th>Failure Reason</th>
          </tr>
        </thead>
        <tbody id="allTestsBody">
          {''.join(all_rows)}
        </tbody>
      </table>
    </div>
  </section>
</div>
<script>
  let activeStatus = 'all';
  function filterTests(status, btn) {{
    activeStatus = status;
    document.querySelectorAll('.toolbar button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyFilters();
  }}
  function applyFilters() {{
    const q = (document.getElementById('searchBox').value || '').toLowerCase();
    document.querySelectorAll('#allTestsBody .test-row').forEach(row => {{
      const statusOk = activeStatus === 'all' || row.dataset.status === activeStatus;
      const textOk = !q || row.innerText.toLowerCase().includes(q);
      row.style.display = (statusOk && textOk) ? '' : 'none';
    }});
  }}
</script>
</body>
</html>
"""


def main() -> int:
    root = Path(__file__).resolve().parents[3]
    reports_dir = root / "logs" / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)

    sections: List[SectionSummary] = []

    pytest_sec = parse_pytest_xml(reports_dir / "pytest-gate-push.xml")
    if pytest_sec:
        sections.append(pytest_sec)

    primary_sec = parse_playwright_json(
        reports_dir / "playwright-primary-results.json",
        "Primary Lifecycle Suite (e2e/)",
        "../../e2e/playwright-report/index.html",
    )
    if primary_sec:
        sections.append(primary_sec)

    per_section_jsons = sorted(Path(p) for p in glob.glob(str(reports_dir / "pw-*.json")))
    if per_section_jsons:
        for jp in per_section_jsons:
            sec = parse_playwright_json(jp, section_label_from_filename(jp))
            if sec:
                sections.append(sec)
    else:
        iso_sec = parse_playwright_json(
            reports_dir / "playwright-isolated-results.json",
            "Isolated POM, API & Cross-Platform Suite (tests/e2e/)",
            "../../tests/e2e/playwright-report/index.html",
        )
        if iso_sec:
            sections.append(iso_sec)

    maestro_exists = (reports_dir / "maestro-report.html").exists()
    generated_at = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    out_html = reports_dir / "smartnivas-e2e-summary.html"
    out_html.write_text(build_html(sections, maestro_exists, generated_at), encoding="utf-8")

    # Print clean ASCII console summary
    print("")
    print("=====================================================================")
    print(" FINAL E2E TEST SUMMARY")
    print("=====================================================================")
    for sec in sections:
        print(
            f"  [{sec.status:7s}] {sec.name:<52s} | "
            f"Total: {sec.total:4d} | Pass: {sec.passed:4d} | Fail: {sec.failed:3d} | Skip: {sec.skipped:3d} | {fmt_dur(sec.duration_ms)}"
        )
    if maestro_exists:
        print("  [REPORT ] Mobile Native Flows (Maestro M-01 to M-19)            | See logs\\reports\\maestro-report.html")
    total_all = sum(s.total for s in sections)
    pass_all = sum(s.passed for s in sections)
    fail_all = sum(s.failed for s in sections)
    skip_all = sum(s.skipped for s in sections)
    print("---------------------------------------------------------------------")
    print(f"  OVERALL : Total: {total_all} | Passed: {pass_all} | Failed: {fail_all} | Skipped: {skip_all}")
    print(f"  HTML    : {out_html}")
    print("=====================================================================")

    failed_tests = [t for s in sections for t in s.tests if t.status == "failed"]
    if failed_tests:
        print("")
        print(f" TOP FAILURE REASONS ({min(len(failed_tests), 10)} of {len(failed_tests)} shown; see HTML for all):")
        for idx, t in enumerate(failed_tests[:10], start=1):
            print(f"   {idx}. [{t.section}] {t.module} -> {t.title}")
            print(f"      Reason: {t.reason}")
        print("")

    return 0


if __name__ == "__main__":
    sys.exit(main())
