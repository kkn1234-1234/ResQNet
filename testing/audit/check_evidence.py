"""Check the internal consistency of the local release. No application writes."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
from zipfile import ZipFile
import re, json, sys, xml.etree.ElementTree as ET

evidence=Path("testing/evidence")
def load(p):
    return Path(p).read_text(encoding="utf-8-sig")
def data(name):
    return json.loads(load(evidence/name))
def digest(binary):
    return sha256(binary).hexdigest()

before=data("contract-baseline.json")
assert before["checks"]==245 and len(before["failed"])==16
for file in ["contract-audit.json","contract-upgrade.json"]:
    run=data(file)
    assert run["checks"]==len(run["assertions"])==249
    assert len(set(run["actions"]))==40 and not run["failed"]
    assert all(row["outcome"]=="PASS" for row in run["assertions"])
runtime=data("runtime.json")
assert len(runtime["Live methods exercised"])==16
assert runtime["ER entities"]==runtime["Restore row counts"]==40
assert runtime["Migrations"]==4 and runtime["ER foreign keys"]==54
pages=data("routes.json")
assert not pages["errors"] and len(pages["checks"])==10
assert all(len(set(v))==24 for v in pages["checks"].values())
assert len(re.findall(r"^ok +\d+ ",load(evidence/"audit-browser.txt"),re.M))==16
testlog=load(evidence/"audit-clean.txt")
for flag in ["27, Failures: 0, Errors: 0, Skipped: 0","Ran 5 tests","Tests  7 passed","5 passed"]:
    assert flag in testlog,flag
matrix=load("REQUIREMENTS.md")
ids=re.findall(r"^\|(RQ-\d\d\.\d{3})\|",matrix,re.M)
assert len(ids)==len(set(ids))==948
assert len(re.findall(r"^## RQ-\d\d ",matrix,re.M))==37
for file in list(Path(".").glob("*.md"))+list(Path("documentation").glob("*.md")):
    for link in re.findall(r"\]\(([^)]+)\)",load(file)):
        if "://" not in link and not link.startswith("#"):
            assert (file.parent/link.split("#")[0]).is_file(),(file,link)
for diagram in Path("documentation/diagrams").glob("*.svg"):
    root=ET.parse(diagram).getroot()
    assert diagram.with_suffix(".dot").exists() and root.get("viewBox")
obs=json.loads(load("experiments/results/observations.json"))
metrics=json.loads(load("experiments/results/summary.json"))
assert len(obs["allocation"])==500
for row in obs["allocation"]:
    pairs=row["pairs"]
    assert len(pairs)==len({p[0] for p in pairs})==len({p[1] for p in pairs})
    assert row["collisions"]==0
    assert len(pairs)+row["unfilled"]==len(obs["reports"])==20
assert len(obs["latency_ms"])==metrics["performance"]["count"]==120
assets={digest(p.read_bytes()) for folder in ["documentation/screenshots","experiments/results"] for p in Path(folder).glob("*.png")}
print("Verified test summaries, trace IDs, local links, diagrams and experiment constraints.")

# The Windows guide and unrelated Office documents have different media requirements.
release = Path("deliverables")
office = {"ResQNet_Final_Project_Report.docx": 4, "ResQNet_Professional_Presentation.pptx": 6}
documents = {name: release / name for name in office if (release / name).is_file()}
submission = release / "ResQNet_Complete_Submission_Package.zip"
if not documents and submission.is_file():
    with ZipFile(submission) as bundle:
        documents = {name: BytesIO(bundle.read(name)) for name in office}
for name, source in documents.items():
    with ZipFile(source) as z:
        media=[k for k in z.namelist() if "/media/" in k]
        assert len(media)==office[name], name
        assert all(digest(z.read(k)) in assets for k in media)
        texts=" ".join(" ".join(ET.fromstring(z.read(k)).itertext()) for k in z.namelist() if k.endswith(".xml"))
        for metric in ["median","p95"]:
            value=format(metrics["performance"][metric],".2f")
            assert value in texts,(name,value)
        print("Verified media and metrics in", name)
if not documents:
    print("Office checks skipped. No academic report, presentation or submission ZIP supplied.")
if "--compare-clean" in sys.argv:
    other=Path(load(".local/audit/extracted.txt").strip()).resolve()
    assert other.is_relative_to(Path(".local/audit").resolve())
    count=0
    with ZipFile("deliverables/ResQNet_Complete_Source_Code.zip") as archive:
        for name in archive.namelist():
            if name.startswith(("scripts/","documentation/","testing/evidence/","reference/","experiments/results/")) or name.endswith(".md") or name in {".github/workflows/verify.yml","frontend/diagrams.mjs"}:
                continue
            assert (other/name).is_file() and (other/name).read_bytes()==archive.read(name)==Path(name).read_bytes(),name
            count+=1
    print("Compared",count,"application, configuration and test files against clean setup and test extraction.")
