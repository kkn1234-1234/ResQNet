# Verification report

## 19 December 2026 • Clean installation check

The Windows check copied the Git-visible application files to a fresh directory without installed dependencies, a database, model artifacts, personal inputs or prior releases. The Windows launchers installed dependencies, built the Java service and compiled the web preview. The Docker Compose configuration validated. Documentation and packaging changes were checked separately.

| Suite | Passed | Verification |
| --- | ---: | --- |
| Legacy SQLite | 5 | Python unittest |
| Java | 27 | Two notification, twelve workflow and thirteen spatial tests. The initial Docker-off run skipped spatial tests. The rerun with Docker had zero skips, failures or errors. |
| AI | 5 | pytest, with one Starlette test client deprecation warning |
| React | 7 | Vitest |
| Desktop browser | 6 | Chrome against isolated H2. Navigation, role access, display sizes, live incident, offline synchronization, QR and exports. |
| Docker browser | 10 | Chrome against a fresh PostgreSQL/PostGIS exercise. Forms, operational flows, mobile map, AI failure handling, polling fallback and offline permissions. |

**60 distinct tests passed.** Repeated Java checks count once. The API integration script also passed account verification, roles, recovery, authentication, file validation, six forecasts, radius, tasks, messaging, inventory, shelter and donation checks. The restart probe found its saved report and successfully requested classification.

All six Compose services came up under a disposable project name. SQL returned 36 initial incidents. Web, API health, AI health, Prometheus and Grafana routes responded, and Prometheus reported its API scrape target up. Only the temporary Compose project and its test volumes were removed. These results establish the tested local paths. The [manual test record](documentation/ResQNet-Windows-Guide.pdf) is blank for independent use. The earlier evidence below remains specific to its original run.

## 17–18 December 2026 • Historical verification

17–18 December 2026. Windows 11, Java 21.0.8, Maven 3.9.11, Node 23.5.0, Python 3.13.9, headless Chrome and Docker Desktop. All people, decisions and incident descriptions are synthetic. The evidence below describes this machine and these builds.

## Automated suites

- The five preserved Python tests passed. They cover a competing write, wrong service, release and reuse, invalid report and reset.
- Maven passed 27 checks without skips. Twelve ran on H2, thirteen on PostgreSQL 16 with PostGIS, and two used Mockito. The larger seed exercised at least 1,000 cases. Tests include competing approvals, timelines, capacity and stock conservation.
- Pytest passed five checks on synthetic data splits, metrics, inference, validation and forecasting. Starlette emitted a deprecation warning.
- Seven component tests passed for filtering, pagination, validation, first assignment time, expired stock, closed shelters, password masking and alternative allocation.
- Sixteen Chrome tests passed on a fresh deployment. Ten roles exercised 24 routes each, including denied pages. A second sweep used 1440 × 960, 820 × 1080 and 390 × 844. Forms included a forced inference outage, offline reload, live volunteer tasks, polling fallback, mobile maps, scenarios, stock and donations.
- The audit found 16 failures in 245 checks. After correction, 249 checks passed on both the upgraded and clean databases. The harness exercised 40 command types and all 16 documented operations. Assertions under testing/evidence are separate from the test case counts.

## Acceptance checks 1 to 10

1. Registration and login passed. The test consumed the local verification code, approved the account, rotated the refresh token, reset the password and enabled TOTP.
2. Role access passed for the ten seeded logins. Non-administrators could not post administrator announcements. An analyst saw access denied at the protected route.
3. Incident creation passed in Chrome and the HTTP harness.
4. Duplicate matching passed. The test linked a matching pair through merge and undo. The eight-pair experiment found four true flags and two false flags.
5. Classification passed through the browser, Spring API and FastAPI. The held-out category macro F1 was 1.000. Severity macro F1 was 0.991 on 108 synthetic reports.
6. Verification passed through the allowed status sequence. A skipped transition failed as required.
7. Team recommendations returned eligible choices and the AI response contained a material recommendation.
8. Explicit approval created an assignment. Starting and resolving it worked in Chrome.
9. Simultaneous approvals competed for one eligible team. Exactly one succeeded in each database profile.
10. Reservation, transfer, consumption and insufficient stock rejection passed. An attempted issue could not use held units.

## Acceptance checks 11 to 20

11. A shelter with six free places rejected a group of seven. The allowed group checked in and out.
12. A volunteer received a task, accepted it, checked in, recorded progress and checked out.
13. Two authenticated browser sessions connected through WebSockets. The second saw the submitted report within the test deadline.
14. An offline submission remained unconfirmed. After reconnect, the server held exactly one matching report. The command test also checked a changed replay.
15. The approval test completed work and exposed the close action.
16. Resolution removed the active team constraint. The release suite also checked reassignment, stale cancellation, approval consent, eligibility and release of reserved stock on cancellation.
17. An analyst downloaded incident and performance CSV files. Each contained its expected header and multiple data rows.
18. A unique report survived a local file-database restart.
19. Unauthenticated state access and restricted operations were rejected. A non-owner could not download protected evidence.
20. The restarted backend accepted a login and obtained a new AI response for the persisted report.

## Performance and recovery

Four workers sent 120 authenticated API reads after six warm-ups on PostGIS with 48 reports. The run lasted 0.940 seconds. Median latency was 30.54 ms and p95 was 48.20 ms at 127.71 reads per second. In a separate run, k6 used four virtual users for 15 seconds through Nginx. All 4,456 state checks passed. Including login, 4,457 requests achieved 294.83 requests per second, a median of 11.13 ms and p95 of 24.12 ms. Neither result predicts field performance.

The dictionary matched 206 live columns. The ER source matched 40 tables and 54 foreign keys. Four migrations applied. A PostgreSQL dump restored to an empty database with matching counts across all 40 tables. Seven ordered record digests also matched after restarting the API and AI service. Prometheus reported a healthy API and Grafana returned the four-panel dashboard.

## Corrections and regression evidence

The audit fixed false update acknowledgements, report and forecast validation, malformed image acceptance, channel access, coordinate visibility and historical assignment errors. Rapid navigation exposed a late map resize. The repeated route sweep reported no unexpected browser errors. See FINAL_AUDIT.md in the source archive for evidence and methods.

## Remaining validation

The remote CI workflow, public data mode, field safety, hardware camera scans, translated content review, cloud deployment and human-versus-spreadsheet timing study remain unverified. See documentation/Limitations.md for scope.
