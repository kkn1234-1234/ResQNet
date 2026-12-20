# Reproduce the local audit

Use a fresh extraction and an unused Compose project name as shown below. This procedure writes synthetic data, creates test users, reads fictional verification codes inside the isolated container, restarts audit services and replaces generated evidence and screenshots. Keep the release copy separately. It needs a working Docker Compose installation with support for !override, Chrome or Playwright Chromium, Java 21, Python 3.13 and Node with npm. A fresh run can reuse cached dependencies.

From the repository root in PowerShell run the following.

```powershell
./Setup.ps1
./RunTests.ps1
docker compose -p resqnetauditclean -f docker-compose.yml -f testing/audit/compose.yml up -d --build --wait --wait-timeout 300
$env:BASE_URL='http://127.0.0.1:15174'
npm.cmd --prefix frontend run e2e -- operations.spec.ts
npm.cmd --prefix frontend run e2e -- forms.spec.ts navigation.spec.ts review.spec.ts roles.spec.ts
.venv/Scripts/python testing/audit/contracts.py --clean --final
.venv/Scripts/python testing/audit/runtime.py
docker run --rm --network resqnetauditclean_default --mount "type=bind,source=$((Resolve-Path 'testing/performance/read.js').Path),target=/load.js,readonly" -e ROOT=http://web/api/ grafana/k6:1.2.3 run --quiet /load.js
docker compose -p resqnetauditclean -f docker-compose.yml -f testing/audit/compose.yml stop
```

The simulator and form tests run only on the isolated URL. A standard desktop run skips these mutation-heavy cases. The baseline reflects the earlier build and is retained unchanged. The clean contract run writes contract-audit.json. The restore probe creates a unique database in the audit volume and compares business records without exporting identities or tokens.

For a new experiment, run `.venv/Scripts/python experiments/evaluate.py --audit` after the clean stack starts and before the contract exercise. The script requires the six unassigned seed teams. It creates nine synthetic reports, replaces recorded results and regenerates two charts. Response times and incident counts vary. Rebuild the report and slides with the resulting measurements before releasing new evidence.

Run `python testing/audit/check_evidence.py` from the project root to check the audit evidence, links, diagrams and experiment results. In a source checkout, it reports when Office checks are skipped. It checks the academic report and presentation under `deliverables/` when available. If neither file is present, it can read both directly from `ResQNet_Complete_Submission_Package.zip` in that folder. The separate Windows guide is excluded from the academic media checks.

The additional `--compare-clean` switch is for the build workstation and requires the saved extraction path. The source archive excludes generated deliverables, environments and private logs.
