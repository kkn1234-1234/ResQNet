"""Assemble only the workspace source and requested evidence. Run from repository root."""
import sys,zipfile,hashlib
from pathlib import Path
root=Path.cwd()
out=root/'deliverables'
source_only='--source-only' in sys.argv
if not source_only and not (root/'ResQNet.zip').is_file():
    sys.exit('The academic release needs the original archived ResQNet.zip. For the application use --source-only.')
out.mkdir(exist_ok=True)
exclude={'.local','.venv','node_modules','.git','.pytest_cache','dist','target','__pycache__','test-results','playwright-report','deliverables','.aws','.codex','.agents','artifacts'}
allowed={'.py','.java','.xml','.sql','.ts','.tsx','.css','.js','.cjs','.mjs','.bat','.ps1','.md','.txt','.json','.svg','.png','.yml','.html','.properties','.dot','.tf','.webmanifest','.conf','.example','.pdf','.csv'}
roots={'scripts','frontend','backend','documentation','ai-service','reference','legacy','testing','experiments','infrastructure','.github','database'}
def walk(folder):
    for p in sorted(folder.iterdir()):
        if p.is_symlink() or p.name in exclude:continue
        if p.name.startswith('.env') and p.name!='.env.example':continue
        if source_only and (p==root/'reference' or p==root/'ResQNet.zip' or
                            (folder in (root,root/'legacy') and p.suffix.lower()=='.pdf')):continue
        if p.is_dir():
            if folder!=root or p.name in roots:yield from walk(p)
        elif p.suffix.lower() in allowed or p.name in ['Dockerfile','.gitignore','.dockerignore','.gitattributes','ResQNet.zip']:
            yield p
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
training_files=[root/'ai-service/artifacts'/name for name in ('model.joblib','corpus.csv','metrics.json')]
def archive(name,files,prefix=root):
    path=out/f'ResQNet_{name}.zip'
    files=list(files)
    assert files and not any(p.suffix in {'.key','.db','.env','.pem','.log'} for p in files)
    with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        for p in sorted(files):
            member=p.relative_to(prefix).as_posix()
            is_training_file=p in training_files and name in ('AI_Models_and_Training','Experiment_Results')
            assert is_training_file or not any(part in exclude for part in member.split('/'))
            assert not p.is_symlink() and p.resolve().is_relative_to(root)
            z.write(p,member)
    with zipfile.ZipFile(path) as z:
        assert not z.testzip()
        assert len(z.namelist())==len(set(z.namelist()))
        print(path.name,len(z.namelist()),'verified')
    return path
source=list(walk(root))
src=archive('Complete_Source_Code',source)
if '--source-only' in sys.argv:sys.exit()
diagrams=archive('Technical_Diagrams',walk(root/'documentation/diagrams'))
db=archive('Database_Scripts',[p for p in source if p.relative_to(root).parts[0] in {'backend','database'}])
ai=archive('AI_Models_and_Training',list(walk(root/'ai-service'))+training_files+[root/'documentation/Model.md'])
results=archive('Experiment_Results',[*walk(root/'experiments'),*walk(root/'testing'),root/'ai-service/artifacts/metrics.json',root/'TEST_RESULTS.md',root/'FINAL_AUDIT.md'])
names=['Final_Project_Report.docx','Final_Project_Report.pdf','Professional_Presentation.pptx','Project_Abstract.pdf','Project_Synopsis.pdf','SRS.pdf','Testing_Report.pdf','Installation_Guide.pdf','Deployment_Guide.pdf','Viva_Questions_and_Answers.pdf','Demonstration_Guide.pdf','Completion_Checklist.md']
files=[src,diagrams,db,ai,results]+[out/('ResQNet_'+n) for n in names]
assert len(files)==17 and all(p.is_file() and p.stat().st_size>30 for p in files)
def checks(files):return ''.join(digest(p)+'  '+p.name+'\n' for p in sorted(files))
(out/'CONTENTS.sha256').write_text(checks(files))
submission=archive('Complete_Submission_Package',files+[out/'CONTENTS.sha256'],out)
(out/'SHA256SUMS.txt').write_text(checks(files+[submission]))
with zipfile.ZipFile(submission) as z:
    for f in files:assert hashlib.sha256(z.read(f.name)).hexdigest()==digest(f)
print('Verified submission',digest(submission))
