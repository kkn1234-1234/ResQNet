# ResQNet • continuation log

## 20 December 2026 • GitHub Actions

The [full workflow passed on the authentication fix](https://github.com/kkn1234-1234/ResQNet/actions/runs/50596044864). Repository cleanup removed eleven superseded test and service snapshots. The final audit evidence remains under `testing/evidence/`. The release checker uses those results, and the evidence checker can verify the academic report and presentation directly from the private submission ZIP.

The project is public on [GitHub](https://github.com/kkn1234-1234/ResQNet). The frontend audit passed after the Vitest upgrade and removal of an unused presentation dependency. The subsequent role test stopped at the citizen dashboard.

In an isolated reproduction, 26 previous authentication requests plus seven sign-in and sign-out pairs used all 40 requests in a single minute. The citizen sign-in received HTTP 429. The API now reports the remaining wait in `Retry-After`. The role test honors that delay once and checks the HTTP status for each sign-in and sign-out before checking the page. The request limit and dashboard assertions are unchanged.

The Java regression test covers the 40-request boundary, separate addresses and the minute rollover. See the [workflow runs](https://github.com/kkn1234-1234/ResQNet/actions/workflows/verify.yml) for results by commit.

## 19 December 2026 • GitHub preparation and Windows guide

ResQNet now has its own local Git boundary. The parent repository was left alone. No remote, commit or push was configured. The original proposal documents, brief, ZIP, earlier submissions and local build evidence are kept separately. The earlier release passed its 18-file checksum check before and after relocation. The current working tree is a newer revision of the source.

Start with the [Windows guide](documentation/ResQNet-Windows-Guide.pdf). It covers the desktop and Docker launch paths, all ten accounts, a complete incident, supporting operations and a fillable manual test record. Use Setup.bat before the first desktop launch from a clean checkout. The existing [audit](FINAL_AUDIT.md) is retained as a historical assessment.

The fresh application build, local integration checks, restart recovery and all 60 distinct automated tests passed on 19 December. See [verification details](TEST_RESULTS.md). No participant study, real emergency use or remote CI run is implied. Research material is outside the scope of the application repository.

## 17 Dec 2026 • Phase 1
At intake the directory contained only the two PDFs and ResQNet.zip (SHA256 fc5ab4d331e7e5ae280c15fe9489b4cbd708c5bd366a32fb0f44344698496038). No earlier status, changelog, requirements, test report, database or newer source was available in this workspace or its path history. Tracking begins here. The enclosing Git repository belongs to the home directory. Do not stage or modify it.
- Read all five prototype files, both proposal copies, course brief p.7 item 42 and supplied master instructions. Validated and extracted the exact ZIP members to legacy/. Ran python -B -m unittest -v there. All five passed.
- Windows 11, Java 21.0.8 at C:/Program Files/Java/jdk-21, Maven 3.9.11, Node 23.5, Python 3.13.9, Chrome and Docker CLI. Engine initially unavailable. Registry requires network access outside sandbox.
- Next phases 2–8 extend the prototype's report, human approval, concurrency, release, activity and map workflows in parallel directories. Desktop H2 for local setup and PostgreSQL/PostGIS for Compose. No network dispatch. Phases 9–12 cover operations, validation, documentation and release.
## Phases 2–5 • integration
Installed npm dependencies (frontend/package-lock.json), Maven dependencies via backend/pom.xml, python-docx and PyMuPDF in .local/venv. Docker Desktop started and postgis/postgis:16-3.5 pulled. Created database/migrations and database/postgis, Spring configuration, Java Seed, Db, Security, Live, Cases and Logistics. Initial mvn.cmd -f backend/pom.xml package -DskipTests succeeded before domain controllers. Verification pending. Working on command API, AI, UI and tests.
Phases 6–8 • Fixed the ambiguous HttpRequest import. Maven package passed all 17 tests using both database engines. AI training and inference tests passed (3). Implementing React routes, IndexedDB queue, service worker and local Leaflet layers.
Phase 10 • frontend built and Vitest passed 3 checks. Local scripts started API, Vite preview and FastAPI. First Playwright run passed offline submission but caught HTTP upgrade failures in classification and forecast (Uvicorn 422). Forcing HTTP/1.1 and expanding local map coverage before retest.
## Integration checkpoint
Local validation uses scripts/Control.ps1 Start -TestInstance -NoBrowser (ports 5174, 8043, 8044, isolated H2 file under .local/validation). Stop with scripts/Control.ps1 Stop -TestInstance. Use normal Start.bat to run separate user demo after validation stops. Logs under .local. Chrome Playwright second run passed 3/3 after HTTP/1.1 fix. Checked 24 routes at 1440, 820 and 390 pixels, synchronized two sessions, completed assignment, verified offline replay. testing/integration/exercise.py passed all five groups including ten roles, email/approval/refresh/reset/TOTP, prediction and six forecasts, volunteer, stock, donation and capacity. Exported documentation/openapi.json. Docker Compose config valid, build in progress. Next inspect experiments/results/summary.json, .local/recovery.log, .local/docker.log. Finish adapters, release engineering, documents (project master reference/master.txt), clean install, checksums, matrix and archives. Never include .local, live data or credentials in packages.
## 18 December 2026 • Release verification

Recovered the finished Playwright log from the previous run. All five browser tests passed including profile access, the timeline, QR image decoding, volunteer statistics and theme persistence. The earlier clean archive rehearsal passed setup, all four local test suites, first startup and backup-on-reset. The working Docker engine was stopped between sessions. Rechecking service health and packaging without resetting demo data.

## Phases 9–12 • release record

The earlier integration checkpoint is historical. The active workspace now includes both the application and the academic submission. No source was recovered beyond the original archive at intake. All six Compose services were started again on 18 December and the earlier PostgreSQL volume was retained.

### Runtime and verification

- Use http://127.0.0.1:5174/login while Compose is running. The documented local demo password is Riverbend!42. Select admin@demo.test for the full simulation. See README.md for every role. No live dispatch, payments or external messaging.
- Desktop scripts are under scripts/Control.ps1, surfaced by seven .bat and .ps1 pairs. Stop Compose before starting the desktop profile. Its H2 data is separate. ResetDemo backs up the H2 exercise and never clears PostgreSQL.
- Executed docker compose config --quiet, docker compose up -d --build --wait, npm.cmd --prefix frontend run build, npm.cmd --prefix frontend run e2e, ./scripts/Control.ps1 RunTests, testing/integration/exercise.py, experiments/evaluate.py, and k6. Windows setup, first launch, stop and reset were rehearsed on a separate extracted copy. A PostgreSQL dump restored to a new database with 38 reports and three Flyway migrations. The later restored application session saw 40 reports after browser exercises.
- The expanded release test suite passed 23 Java checks, 5 legacy checks, 3 ML checks and 3 Vitest checks. All 5 browser cases passed on 17 December. See TEST_RESULTS.md and testing/evidence for execution records. The public feed fallback and the Prometheus and Grafana endpoints were checked locally. The synthetic benchmark results are stored under experiments/results.
- The report, slide deck, guides, 100 viva answers, original screenshots and 14 editable DOT/SVG diagrams are under documentation and deliverables. scripts/report.py and scripts/render-word.ps1 produce the DOCX and PDF. scripts/guides.py and scripts/verify.py create and inspect handouts. The presentation source uses the desktop artifact runtime. Additional authoring tools are unnecessary for launching the application.
- The packaging run uses python scripts/trace.py, python scripts/package.py and python scripts/check_release.py from the project root. Use the final SHA256SUMS.txt for the 18 items. CONTENTS.sha256 inside the submission covers its 17 other files. The verifier checks archive members against the actual workspace and the original prototype as well as CRC and digest integrity. The intermediate release source was extracted into a new local directory, built using npm ci and Maven offline with the populated cache, and tested against both database profiles.

### Release limits and next actions

- The application is for classroom use. Do not treat simulated routes as safe. The classifiers use generated English text and have no field validation. Live sources are off. The spreadsheet comparison is an experiment design, with no participant results.
- The map is schematic. Its historical view uses current marker properties. Shared training records and staff channels are unsuitable for confidential data. Review translation completeness, access boundaries, keyboard and screen-reader use, physical QR scans and production controls before any broader pilot.
- Remote CI and cloud configuration remain unexecuted. Nothing was published, pushed or provisioned. Human evaluation, live provider validation and cloud approvals are independent from running the local demo. The single-instance demo uses no Redis or Kubernetes.
- If continuing, start with the IN PROGRESS rows in REQUIREMENTS.md and documentation/Limitations.md. Keep later changes in this directory and avoid the unrelated enclosing repository. After a code change, rebuild and rerun affected suites before refreshing packages.

### Final disposition on 18 December

The current release contains 18 requested items, including the nested submission ZIP, and two SHA-256 manifests. The script scripts/check_release.py validates the inner and outer digests and matches the source archive to the workspace. A clean extracted build passed with 23 Java, 3 component and 3 AI checks. The final UI update added role-specific metrics, the citizen ownership filter and team and review queue filters. The frontend production build succeeded and the rebuilt web container passed all five Playwright workflows in 42.3 seconds. Including five original Python tests, the five suites cover 39 distinct test cases. Service URLs and fictional login information are in README.md. All services were left running locally with simulation defaults.

The project is suitable for classroom evaluation with the documented limits. The outstanding external reviews and scope boundaries above remain open. The package contains code, diagrams, model outputs and evidence. It excludes generated runtime data, dependencies, real credentials and private logs.

## 18 December 2026 • Independent audit in progress
Before modifying the release, verified all 18 hashes and archived the original package and manifest under .local/audit. Auditing the 37 master sections, source, API and UI in an isolated Compose project. The shared demo data remains separate. Earlier completion statements are historical until the new evidence is reconciled.

### Audit checkpoint after remediation

The initial contract run failed 16 checks. The upgraded audit database subsequently passed 249 checks across all 40 command types. Fixed historical demo capacity and lifecycle data, task transitions, input validation, membership and location visibility, assignment timing and stock totals. Maven passed 27 tests with no skips, Vitest passed six, and pytest passed five. A navigation test exposed a Leaflet resize after page exit. After cleanup, all 240 role and route combinations and seven targeted form and recovery tests passed against a separate clean deployment. The allocation experiment now reports busy candidates separately from committed duplicate assignments. Further release checks are in progress.

## 18 December 2026 • Audited local release

**Current state.** Local classroom build verified with open scope. The 37-section register and [independent audit](FINAL_AUDIT.md) supersede earlier release totals. No completion percentage is assigned. Normal Compose services are running with the existing volume and 42 incidents. The audit projects were stopped. A pre-upgrade dump and earlier package remain private under .local/audit.

**Verification.** A fresh extraction ran Setup.ps1 and RunTests.ps1. The frontend and backend built. All 27 Java, 5 AI, 7 component and 5 preserved tests passed. A new Docker deployment passed 16 browser tests across two runs, including 240 role and route pairs. All 40 command types and 16 Spring operations were exercised. The baseline had 16 failed assertions. Both corrected profiles passed 249 checks. The restore matched all 40 table counts. Seven business table digests matched after restart. The local analyst login, WebSocket and six forecast series were checked again on the upgraded demo.

**Delivery.** Regenerated 14 editable diagrams, the database dictionary, 9 PDF documents, the Word report and the ten-slide presentation. The audit checker compares source images with Word and slide media, experiments with published values, the register with its 948 clause IDs and the packaged applications with the clean extraction. Regeneration uses scripts/trace.py, frontend/diagrams.mjs, scripts/report.py, scripts/render-word.ps1, scripts/guides.py, documentation/presentation/build.mjs, scripts/verify.py, scripts/package.py and scripts/check_release.py. The [reproduction procedure](testing/audit/README.md) records the commands for the isolated profiles. Local checksums live beside the final ZIPs.

**Remaining work.** Native-language and accessibility review, hardware tests, live feed verification, an independent security assessment, human timing study, remote CI and approved cloud deployment remain outside the verified scope. The audit distinguishes implementation gaps from those external checks. Preserve the existing volume and use a fresh disposable project for repeat mutation tests.
