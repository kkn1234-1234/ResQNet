"""Validate the final package with only the Python standard library."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path, PurePosixPath
import json
import re
from zipfile import ZipFile

out = Path("deliverables")


def manifest(content):
    pairs = [line.split("  ", 1) for line in content.splitlines() if line]
    assert len(pairs) == len({name for h, name in pairs})
    return {name: h for h, name in pairs}


def inspect(archive):
    assert archive.testzip() is None
    names = set(archive.namelist())
    assert len(names) == len(archive.namelist())
    for name in names:
        p = PurePosixPath(name)
        assert not p.is_absolute() and ".." not in p.parts
        assert not set(p.parts).intersection({
            ".local", ".venv", ".git", "node_modules", "dist", "target",
            ".pytest_cache", "__pycache__", "playwright-report", "test-results",
            "outbox", ".aws", ".codex"
        }), name
        assert not p.name.startswith(".env") or p.name == ".env.example"
        assert p.suffix.lower() not in {".key", ".pem", ".dump", ".db", ".log", ".pfx"}
        if p.suffix.lower() in {".py", ".ts", ".java", ".json", ".ps1", ".yml", ".txt", ".md", ".properties"}:
            payload = archive.read(name)
            assert not re.search(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[A-Z0-9]{16}|ghp_[0-9A-Za-z]{36}", payload), name
    return names


checks = manifest((out / "SHA256SUMS.txt").read_text())
assert len(checks) == 18
for name, expected in checks.items():
    assert Path(name).name == name
    assert sha256((out / name).read_bytes()).hexdigest() == expected, name
outer = "ResQNet_Complete_Submission_Package.zip"
with ZipFile(out / outer) as bundle:
    assert inspect(bundle) == set(checks).difference({outer}) | {"CONTENTS.sha256"}
    inner = manifest(bundle.read("CONTENTS.sha256").decode())
    assert inner == {name: h for name, h in checks.items() if name != outer}
    for name, h in inner.items():
        data = bundle.read(name)
        assert sha256(data).hexdigest() == h
        if not name.endswith(".zip"):
            continue
        with ZipFile(BytesIO(data)) as z:
            members = inspect(z)
            if name.endswith("Complete_Source_Code.zip"):
                assert {
                    "frontend/src/Review.tsx", "frontend/package-lock.json", "frontend/worker.js",
                    "backend/src/test/java/in/resqnet/NotificationTest.java", "backend/pom.xml",
                    "ai-service/main.py", "docker-compose.yml", "scripts/Control.ps1", "Start.bat",
                    ".github/workflows/verify.yml", "PROJECT_STATUS.md", "REQUIREMENTS.md",
                    "CHANGELOG.md", "TEST_RESULTS.md", "FINAL_AUDIT.md", "testing/audit/runtime.py", "legacy/ResQNet/server.py",
                }.issubset(members)
                assert not any("artifacts/" in m for m in members)
                for m in members:
                    assert z.read(m) == Path(m).read_bytes(), m
                # The intake ZIP includes a private proposal. Only its application
                # files need a second, unpacked copy in the public source tree.
                original = z.read("ResQNet.zip")
                assert sha256(original).hexdigest() == (
                    "fc5ab4d331e7e5ae280c15fe9489b4cbd708c5bd366a32fb0f44344698496038"
                ), "Original archive differs from the intake hash in PROJECT_STATUS.md"
                with ZipFile(BytesIO(original)) as legacy:
                    for m in inspect(legacy):
                        if m == "ResQNet_Proposal.pdf" and "legacy/" + m not in members:
                            continue
                        assert legacy.read(m) == z.read("legacy/" + m)
            elif "Technical_Diagrams" in name:
                assert len([p for p in members if p.endswith(".svg")]) == 14
                assert len([p for p in members if p.endswith(".dot")]) == 14
            elif "AI_Models" in name:
                assert len(z.read("ai-service/artifacts/model.joblib")) > 0
                assert len(z.read("ai-service/artifacts/corpus.csv").splitlines()) == 1189
                assert "category_test" in json.loads(z.read("ai-service/artifacts/metrics.json"))
            elif "Database_Scripts" in name:
                assert len([p for p in members if p.endswith(".sql")]) == 4
            elif "Experiment_Results" in name:
                assert {
                    "experiments/results/observations.json", "experiments/results/summary.json",
                    "testing/evidence/audit-clean.txt", "testing/evidence/audit-browser.txt",
                    "testing/evidence/audit-k6.txt", "testing/evidence/contract-baseline.json",
                    "testing/evidence/contract-upgrade.json", "testing/evidence/contract-audit.json",
                    "testing/evidence/routes.json", "testing/evidence/runtime.json",
                }.issubset(members)
            print(name, len(members), "files passed")
print("18 release hashes, the original archive and the unpacked prototype files verified.")
print("Submission SHA-256", checks[outer])
