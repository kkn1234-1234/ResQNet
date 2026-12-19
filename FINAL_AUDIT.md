# ResQNet independent quality audit

**18 December 2026 · Classroom simulation · Local release verified with open limitations**

The reviewed build supports a supervised demonstration with fictional records. It has no connection to emergency dispatch, public warning services or payments. Results describe this workstation. No overall completion score is assigned.

## What was reviewed

The original project brief, preserved in the private archive, spans 37 sections. The [register](REQUIREMENTS.md) retains 948 stable clause IDs, including instructions and optional choices. A TESTED label covers the cited behavior. IMPLEMENTED records code, design or documentation without a claim of exhaustive testing. IN PROGRESS indicates partial implementation or incomplete validation. External review and missing items are separated below.

The audit retained the original archive, checked the earlier release and backed up the running database before applying changes. A separate Compose project exercised an upgrade. Independent new volumes exercised clean database initialization and the final browser tests. The primary demo kept 42 reports before and after upgrade. No original report was deleted. The existing Python prototype remains under legacy.

## Evidence and scope

|Area|Result|Evidence|
|---|---|---|
|Clean source extraction|Setup and production builds passed in an empty directory with a separate Python environment and npm tree. Host toolchains, Maven and dependency caches were reused.|[Clean test summary](testing/evidence/audit-clean.txt)|
|Legacy, Java, AI and frontend|5 legacy, 27 Java, 5 AI and 7 component tests passed. Java ran 12 H2, 13 PostGIS and 2 Mockito tests with zero skips.|[Test results](TEST_RESULTS.md)|
|Browser|16 Chrome tests passed. Role navigation, offline creation and recovery, replay, AI failure, file download, QR, team, shelter, inventory, volunteer, donation, notification and simulation flows were exercised.|[Browser runs](testing/evidence/audit-browser.txt)|
|Role access and responsive views|Ten role sessions each visited 24 routes, including denied pages. No unexpected page, console or HTTP errors remained in that sweep. Admin routes also ran at three viewport sizes. Public routes and the mobile map received separate checks.|[Role and route matrix](testing/evidence/routes.json)|
|API|16 failed checks among 245 before remediation. Both retests passed 249 checks covering all 40 command types. Each of the 16 published Spring operations matched the running OpenAPI definition.|[Before](testing/evidence/contract-baseline.json), [upgrade](testing/evidence/contract-upgrade.json), [clean](testing/evidence/contract-audit.json)|
|Database and recovery|4 migrations, 40 tables, 206 columns and 54 foreign keys. All table counts matched after restore. Seven business table digests matched after restart. The spatial query, constraints and competing assignments were exercised.|[Runtime checks](testing/evidence/runtime.json)|
|Deployment|Six Compose services running. Web, API, AI, PostGIS, Prometheus scrape and four Grafana panels checked. A post-upgrade analyst login showed 42 reports, six forecasts and a live connection.|[Runtime probes](testing/audit/runtime.py)|
|AI and comparisons|1,188 synthetic English examples. Category macro F1 1.000 and severity 0.991 on 108 test examples. Four true and two false duplicate flags on eight pairs. Ridge MAE 0.998 and moving average MAE 4.606 on the separate synthetic series.|[Model limits](documentation/Model.md), [raw measurements](experiments/results/observations.json)|
|Delivery|Nine PDFs with 29 pages, one report DOCX, ten slides with speaker notes, 100 viva answers, nine image assets and fourteen editable DOT/SVG pairs. Checked office media against source images, measured values, local links and package structure.|[Evidence checker](testing/audit/check_evidence.py), [release checker](scripts/check_release.py)|

The five automated suites contain 60 passing test cases. Repeated runs, contract assertions, route visits and load requests are excluded from this total. Earlier evidence files describe development runs. The audit files linked above take precedence.

## Corrections verified

- Corrected capacity and lifecycle inconsistencies in fictional historical assignments. Fresh large datasets stagger repeated team assignments. The upgrade targets unchanged demo fixtures. Existing user-authored reports are excluded from repair.
- Invalid reports, scenarios, missing update targets, ineligible team members, missing incident channels, invalid image content, blank AI text and negative history now fail checks. Team channels and volunteer locations respect viewer permissions.
- A new task event table preserves each transition. Older tasks start from their last stored status. Forecast demand counts recorded offers. Response time uses the first assignment per incident. Expired lots and closed shelters contribute no available capacity.
- Fixed delayed map callbacks after navigation. Tested the WebSocket refresh, polling after socket failure and offline cold start for permitted and read-only accounts. The offline queue checks the reporting account and distinguishes device storage from server receipt.
- Added sequential and proportional shelter and warehouse comparisons. Capacity tests vary demand, loss and extra capacity. The allocation benchmark now records skipped busy candidates separately from actual repeated assignments. No repeated team allocation occurred in 500 simulated runs.
- Updated the schema, diagrams, report, slides, handouts, screenshots, role matrix and CI definition. Final executable files were compared with the clean extraction. Documentation, CI orchestration, diagram generation and packaging checks were updated afterward.

## Measurements

The [direct API sample](experiments/results/summary.json) used four workers, six warm-ups and 120 reads with 48 incidents. Median latency was 30.54 ms and p95 was 48.20 ms. Throughput was 127.71 reads per second. The separate [k6 run](testing/evidence/audit-k6.txt) exercised the proxy for 15 seconds with four virtual users. All 4,456 state checks succeeded. Including login, 4,457 requests averaged 294.83 per second with a p95 of 24.12 ms. Different datasets and connection paths prevent a direct comparison.

## Open scope

**Implemented with limited verification.** Windows launch scripts and the H2 desktop profile have prior lifecycle evidence. The latest clean run rebuilt both applications and executed both database test profiles. Final browser tests used Docker and Chrome. The tests sampled workflows, buttons, permissions, validation and viewport combinations. They do not prove every possible control state or physical device. The audit includes controlled failures such as an interrupted socket and a 503 from classification.

**Partially implemented.** Telugu and Hindi coverage, screen-reader support, editable profile qualifications, shared snapshot privacy, historical map reconstruction, operational logging and cloud infrastructure remain limited. Maps use schematic geography. Vehicles are stock units. The simulator pools materials and ignores travel and individual household constraints. The browser paginates a shared classroom snapshot. Evidence uploads have size and format checks without malware scanning. Offline work covers new text reports only.

**Blocked or external.** Native-speaker and assistive-technology review, physical camera and GPS field checks, a consenting participant study, independent security review, remote CI and approved cloud provisioning require resources outside this exercise. The optional public data adapters were tested in disabled fallback mode only. No live source availability is asserted.

**Missing or intentionally excluded.** There are no verified official boundaries, road routing, complete point-in-time map reconstruction, live SMS or email delivery, real payments, real dispatch or production readiness certification. No human comparison was invented. Redis, Kubernetes, Zustand, Random Forest and TF-IDF matching were conditional examples. A single JVM, React state, ridge forecasting and token cosine matching are used here. TF-IDF is used for classification. The implementation uses sample data and public demo credentials only.

**Warnings.** The clean build emitted upstream npm deprecation, Rollup annotation, Java test agent and Starlette/AnyIO deprecation warnings. Tests completed with no failures. A future dependency review should address those warnings.

## Repeat the verification

Use the [installation guide](README.md) for the desktop and standard Compose profiles. Run [isolated checks](testing/audit/README.md) against disposable fictional records. Verify the local delivery directory with `python scripts/check_release.py`. A downloaded submission includes CONTENTS.sha256. Compare the outer archive to SHA256SUMS.txt distributed alongside it.
