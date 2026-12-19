# ResQNet

**Intelligent Disaster Response and Real-Time Emergency Resource Management Platform**

Marla Karthikeyan, Full Stack Application Development, Project 42. Local academic simulation for fictional Andhra Pradesh exercises. Never use real emergency or personal information. No service is dispatched, no public warning is issued and no payment is processed.

**[Open the Windows run and manual testing guide (PDF)](documentation/ResQNet-Windows-Guide.pdf)** for the first launch, all ten training accounts, example inputs, expected results, recovery steps and a printable test record.

![Live exercise dashboard](documentation/screenshots/dashboard.png)

See the [independent audit](FINAL_AUDIT.md) for verified workflows, corrections, test scope and release limitations. The [requirement register](REQUIREMENTS.md) preserves the original clause IDs.

## Run on Windows

Use one launch mode at a time. The desktop profile creates an H2 database. Compose uses PostgreSQL 16 with PostGIS. Each profile has independent data.

1. For the desktop profile install Java 21, Maven 3.9, Node 22 or compatible with npm, Python 3.13 and Chrome. Run CheckEnvironment.bat in the project directory. Java 21 under Program Files is detected automatically.
2. Run Setup.bat once with internet access to install dependencies and build both applications. Then run Start.bat. It starts FastAPI, Spring Boot and Vite preview on loopback, waits for health checks and opens the browser. The equivalent commands in PowerShell are ./Setup.ps1 and ./Start.ps1 -NoBrowser. Use a PowerShell environment permitted to run local scripts.
3. Sign in at http://127.0.0.1:5174/login. See the training accounts below. Run Stop.bat to stop the recorded processes. Run BuildProject.bat after source changes with the services stopped. Logs are under .local/session.
4. For Docker Desktop in Linux container mode run `docker compose up --build` instead of the desktop launcher. The images include all application runtimes. Stop with `docker compose down`. Volumes remain. For detached mode use `docker compose up -d --build --wait`.

## Addresses

| Component | URL |
| --- | --- |
| Web | http://127.0.0.1:5174 |
| API | http://127.0.0.1:8043/api/state (requires login) |
| Health | http://127.0.0.1:8043/actuator/health |
| Swagger | http://127.0.0.1:8043/swagger-ui/index.html |
| AI | http://127.0.0.1:8044/docs |
| Metrics | http://127.0.0.1:8043/actuator/prometheus |
| Prometheus in Docker | http://127.0.0.1:19091 |
| Grafana in Docker | http://127.0.0.1:3001/d/resqnet |

## Training accounts

Use **Riverbend!42** with any of the following fictional mailboxes. These defaults are public demo fixtures. Grafana uses admin and demo-grafana-only unless overridden. Do not expose the demo to a network. Copy .env.example to .env to override Compose defaults. Set environment variables directly for desktop launch. New passwords affect a fresh seed only.

| Email | Default responsibilities |
| --- | --- |
| admin@demo.test | All capabilities and approvals |
| officer@demo.test | Incident review, verification, coordination and audit |
| dispatch@demo.test | Simulated team assignment and task offers |
| leader@demo.test | Start and resolve work for member teams |
| volunteer@demo.test | Availability, consent and field tasks |
| ngo@demo.test | Organizations, campaigns and distributions |
| shelter@demo.test | Group occupancy and supplies |
| citizen@demo.test | Report and donate |
| warehouse@demo.test | Stock movement, batches and reservations |
| analyst@demo.test | Read operations and export reports |

## Reproduce the review

- Open the authenticated workspace in separate browser profiles to run through [the exercise](documentation/Demonstration.md). Using two tabs shares login cookies.
- Run RunTests.bat or ./RunTests.ps1 for the legacy, Java, ML and component tests. The Docker-dependent class skips when the engine is unavailable. Playwright uses installed Chrome locally. CI installs Chromium.
- Use `./scripts/Control.ps1 Start -TestInstance -NoBrowser` with Compose stopped, followed by `npm.cmd --prefix frontend run e2e`, `.venv/Scripts/python testing/integration/exercise.py`, then `.venv/Scripts/python experiments/evaluate.py`. These create synthetic data. Do not run them against valued records. Stop and restart with the same switch. Run the exercise script with --after-restart to verify persistence. Stop with `./scripts/Control.ps1 Stop -TestInstance`.
- Model training runs at AI startup. Run `.venv/Scripts/python ai-service/model.py` to recreate the corpus, metrics and model without hosting the service. Run `node diagrams.mjs` in frontend to regenerate diagrams and the data dictionary.
- The archived legacy app remains usable via legacy/ResQNet/Start.bat at http://127.0.0.1:8042. Its SQLite exercise is separate.

## Data management

Use DATASET=large on first boot to create the performance dataset. ResetDemo.bat is for local demo H2 only. Stop the desktop services first. The script renames the database to a unique backup before reseeding on next launch. To restore, stop first, preserve the current file under a different name, then copy the selected backup to .local/exercise.mv.db. Use separate Compose projects and volumes for independent PostgreSQL exercises. Do not use a volume deletion command on valued data.

See [deployment and backup](documentation/Deployment.md), [API guide](documentation/API.md), [data dictionary](documentation/Database.md), [test evidence](TEST_RESULTS.md), [requirements](REQUIREMENTS.md) and [project status](PROJECT_STATUS.md).

## Repository boundary

The application runs directly from this repository. Research files, intake PDFs, the private brief, archived submissions, installed dependencies, model outputs, logs, local databases and mailbox files stay outside version control. The original Python prototype is in `legacy/ResQNet`. The [requirements register](REQUIREMENTS.md) and [audit](FINAL_AUDIT.md) preserve the implementation history. The public training password is intentional. Never use it for a real account or commit a populated `.env`.

Use `git rev-parse --show-toplevel` to verify the project boundary and `git status --short --untracked-files=all` to review files before staging. Keep private files outside the project even when ignored. Git ignore rules do not protect a manually uploaded folder or a file already tracked by Git.

## Optional academic packaging

For a source snapshot run `python scripts/package.py --source-only` in a clean checkout. The original 18-item submission is a separate historical release. Rebuilding that submission requires the original `ResQNet.zip`, the generated report and presentation files under `deliverables/` and the trained AI artifacts. To regenerate the academic register, restore the private brief to `reference/master.txt` in a separate working copy and run `python scripts/trace.py`. These authoring inputs are unnecessary for running or testing the application.

See [test results](TEST_RESULTS.md) for the distinction between automated tests, independent REST, performance and recovery checks. See [release boundaries](documentation/Limitations.md) before using the simulation.

