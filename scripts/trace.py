"""Render a conservative requirement register, keeping each original section as evidence."""
from pathlib import Path
import re
brief=Path('reference/master.txt')
if not brief.is_file():
    raise SystemExit('The private brief is required only to regenerate the register. See REQUIREMENTS.md or restore reference/master.txt in a working copy.')
text=brief.read_text(encoding='utf8')
Path('deliverables').mkdir(exist_ok=True)
items=re.split(r'(?m)^={20,}\n(\d+)\. ([^\n]+)\n={20,}\n',text.replace('\r',''))
sections=list(zip(items[1::3],items[2::3],items[3::3]))
assert len(sections)==37
mapping="""IN PROGRESS|README.md and documentation/reports/Report.md|Fictional classroom simulation. Production adoption and industry-scale availability are outside the demonstrated scope.
TESTED|legacy/ResQNet, original ZIP and local PDFs|Inspected both proposal copies, course entry and all sources. Archive CRC valid and legacy tests passed.
IMPLEMENTED|PROJECT_STATUS.md and TEST_RESULTS.md|Environment inspection, dependency setup, implementation and execution recorded.
IMPLEMENTED|frontend/package-lock.json, backend/pom.xml, ai-service/requirements.txt|Core preferred stack implemented. H2 desktop alternative. Redis, Kubernetes and Zustand were conditional. AWS and remote CI execution remain unverified.
IMPLEMENTED|Security.java, Seed.java, Admin.tsx, Dashboard.tsx, testing/integration|Registration, verification, approval, TOTP and access checks passed. Ten roles have tailored operational figures, queues and links in a shared layout.
IMPLEMENTED|Cases.java, Incidents.tsx, WorkflowTest.java|Core flow, versioning, negative transitions, evidence and merge reversal verified. The contract audit exercises all incident command types. GPS hardware remains unverified.
IMPLEMENTED|Dashboard.tsx, Live.java, operations.spec.ts|WebSocket synchronization passed. Poll fallback implemented. Time filters affect report totals and trends.
IN PROGRESS|Map.tsx, Api.near, V2 spatial migration|Radius query and schematic map tested. Zones are illustrative. Daily windows and individual event replay use present-day marker attributes. No official boundaries or routing.
TESTED|ai-service/model.py, tests, corpus and metrics|Two classifiers, explanations, disjoint templates, model version, advisory decision and HTTP integration. Synthetic English only.
TESTED|Cases.advice, Suite.duplicate, experiments/results|Four true flags and two false flags. Merge and undo verified. Similarity uses binary token cosine and Haversine distance. TF-IDF is used for classification. PostGIS powers radius search.
IN PROGRESS|Cases.update, WorkflowTest.race, experiments/evaluate.py|Approval, eligibility, exclusive assignment, resolution and comparison run. Reassignment and cancellation implemented. List order is a software baseline. Vehicles and supplies use stock units. No fleet routing.
IMPLEMENTED|Logistics.java, Operations.tsx, Review.tsx, REST exercise|Task history and acceptance through checkout and certificate tested. Volunteer dashboard shows participation, completion and outcome counts. One selected skill per profile. Certificates are plain text.
IMPLEMENTED|Logistics, Operations, capacity and REST exercises|Group limits and checkout tested. Status, supply input, warnings and search implemented.
IMPLEMENTED|Logistics.stock, movements, reservations, Operations|Reservation, transaction limits, transfer and consumption tested. QR capture implemented. Image scan tested. Physical camera and some expiry paths unverified.
IMPLEMENTED|Logistics.handle, Operations, REST exercise|Material contribution and distribution exercised. Plain-text receipts and contribution export. No monetary payments.
IN PROGRESS|Feeds.java, Dashboard, monitor probe|Three optional public adapters, retry, timeout, attribution and cache. Disabled simulated fallback verified. Live provider access remains untested.
TESTED|Api.forecast, model.forecast, chronological experiment|Six series returned, rolling errors and sparse-data indicators. Historical activity is a proxy for demand. Ridge and moving average were selected. Random Forest was an example.
IN PROGRESS|Live, Api, Admin, deliveries migration|Shared channel messages and notifications. Local outbox only. Partial localized notices. Team membership enforced. No external SMS transport.
IN PROGRESS|language.ts, style.css, Admin.tsx|English with partial Hindi and Telugu. Native-speaker and full accessibility reviews outstanding.
TESTED|worker.js, kit.tsx, operations.spec.ts, Suite.idempotent|Offline report, reconnect, exactly one accepted record and conflicting key rejection. Attachments remain online only.
IN PROGRESS|Simulator, Atlas, Dashboard, Operations|Site-level and aggregate scenario comparisons, quality flags, performance, heatmap and QR support. Full event reconstruction and camera hardware unverified.
IN PROGRESS|frontend/src, screenshots, frontend/e2e|240 role and route pairs and responsive routes checked. Role-specific dashboards and partial translations. No claim about every interaction.
TESTED|database, Seed.java, Database.md, ER source|H2 and PostGIS migrations executed, both seed sizes exercised. PostgreSQL backup restored into a separate database.
IN PROGRESS|Security.java, Api.java, headers and environment examples|Account boundaries and upload access tested. No independent review. Training snapshots require tighter read isolation for real data.
IN PROGRESS|Dockerfiles, Compose, monitoring, .github/workflows, infrastructure|Local deployment, scrape and Grafana checked. Remote Actions and AWS execution intentionally absent.
TESTED|Seed.java and SpatialTest|Deterministic quick and large fixtures loaded. Reset archives desktop data. Clean setup uses its own database.
TESTED|TEST_RESULTS.md, suites and experiments|Core workflows exercised across both database profiles. This status applies to the executed checks only.
IN PROGRESS|experiments/results and documentation/Model.md|Algorithms, transfer limitations, classifier, duplicate and forecast comparisons recorded. Human spreadsheet comparison needs participants.
IMPLEMENTED|documentation and deliverables|Technical report, SRS, guides, diagrams, slides, 100 viva answers, scripts, evidence and references.
IMPLEMENTED|README.md and file tree|Structure follows master brief. Browser suites live with the frontend. The seed generator belongs to the Spring module.
IMPLEMENTED|scripts/Control.ps1 and seven pairs of launchers|Setup, build, start, health checks, stop, tests, backup-on-reset and restart exercised. Desktop uses H2. Reset archives the local demo.
IMPLEMENTED|PROJECT_STATUS.md, TEST_RESULTS.md, CHANGELOG.md, REQUIREMENTS.md|Tracking restored from the available ZIP and expanded through delivery.
IN PROGRESS|PROJECT_STATUS.md|All twelve phases reached. Some advanced requirements and external checks remain partial.
IN PROGRESS|TEST_RESULTS.md and Completion_Checklist|Core acceptance evidence documented. Remaining limits prevent a full completion claim.
IMPLEMENTED|scripts/package.py and deliverables|Local named outputs and nested archives. Integrity and checksum procedures included.
IMPLEMENTED|README.md and final handoff|Addresses, access instructions, evidence and boundaries provided.
IMPLEMENTED|Workspace sources and execution records|Implementation and validation performed locally with the original archive preserved.""".splitlines()
assert len(mapping)==37
head=['# Requirements traceability matrix','','The IDs refer to the original project brief, kept with the private academic inputs. The table records section-level disposition. Each detailed clause below retains its own stable ID and links to its section’s code and verification evidence. A section marked IN PROGRESS can include working and tested features. TESTED is restricted to the scope stated in the evidence. NOT STARTED identifies unused optional examples. IN PROGRESS includes partial implementations and incomplete validation. IMPLEMENTED records code or an artifact only. See FINAL_AUDIT.md and testing/evidence for the baseline, regression and remaining gaps.','','|ID|Area|Status|Implementation and evidence|Scope or remaining work|','|---|---|---|---|---|']
detail=[]
# Explicit clause ranges, scoped to the evidence in each section. No text matching.
# Unlisted clauses inherit a conservative section disposition, never a test result.
tested={
 2:'',4:'3-5 8-9 11-14 16 18-25 27-28 30-31 33-37 39-40 42-43 46-47 50-51 53-55 60-68',
 5:'2-16 18-26',6:'2-5 8-23 33',7:'2 4 7-10 13 19-25',8:'2-4 6-8 10-11 13-14 16-21 23-25',
 9:'2-9 11-24',10:'1-5 8-9 11-15 17-19',11:'2-3 12-13 15-17 22 24-25 27-34',
 12:'1-3 5-15',13:'1 3-7 9-11 15-16',14:'1-15 18-19',15:'1-4 6-7 10-11',16:'12 16',
 17:'1-9 12-17',18:'1-10 12 14',19:'11-12 13',20:'1-7 9-12',21:'3-9 11-15 21 23 32',
 22:'10 21-22 24 27-56 58',23:'2-39 41-44',24:'4-6 8 11 15',25:'1-5 7-9 12-19 21-22',
 26:'2-9 11 16',27:'1-35 41-42 44-48',28:'2-15',29:'18-19 33 45-51 57',
 31:'2-8 13-18 22',34:'1-16 18-19 21 24',35:'1-21'
}
partial={1:'',4:'49 56',5:'17',6:'1 34',7:'1',8:'12 22',10:'10',11:'1 4-11 14 19',
 12:'4 16',15:'5 12',16:'1-8',18:'11',19:'2-3 7-10 16',21:'17 19',22:'1 12 15 59-60',
 23:'40',24:'2-3 7 12 16',25:'11 20 23-31',26:'14',27:'36-40 43',28:'1',29:'60',
 33:'5-10',34:'17 25'}
blocked={19:'17'}
optional={4:'10 32 57',10:'7',17:'10',25:'6'}
def expand(s):
    for spec in s.split():
        bounds=list(map(int,spec.split('-')))
        yield from range(bounds[0],bounds[-1]+1)
def disposition(section,index,status):
    for table,label in ((blocked,'BLOCKED'),(optional,'NOT STARTED'),(partial,'IN PROGRESS'),(tested,'TESTED')):
        if index in expand(table.get(section,'')):return label
    if section in (1,33,34):return 'IN PROGRESS'
    return 'IMPLEMENTED'
for (num,title,body),meta in zip(sections,mapping):
    n=int(num);status,where,remark=meta.split('|')
    rid=f'RQ-{n:02}'
    head.append(f'|{rid}|{title.title()}|{status}|{where}|{remark}|')
    detail+=['',f'## {rid} {title.title()}','',f'{status} — {where}. {remark}','','|Clause|Requirement|Status|','|---|---|---|']
    rows=[]
    for block in re.split(r'\n\s*\n',body.strip()):
        for clause in re.split(r'\n(?=- |[0-9]+\. |[A-H]\. )',block.strip()):
            c=re.sub(r'^(- |[0-9]+\. )','',clause.strip())
            c=' '.join(c.split()).replace('|','/').replace('<','&lt;')
            if not c or c.endswith(':'):continue
            st=disposition(n,len(rows)+1,status)
            rows.append(f'|{rid}.{len(rows)+1:03}|{c}|{st}|')
    detail+=rows
Path('REQUIREMENTS.md').write_text('\n'.join(head+detail)+'\n',encoding='utf8')
Path('deliverables/ResQNet_Completion_Checklist.md').write_text('\n'.join(['# ResQNet submission checklist','','Core exercise verified with limitations. See FINAL_AUDIT.md and REQUIREMENTS.md inside the source ZIP for the independent review and clause-level register.','']+head[4:]+['','## External review','', '- [ ] Recruit consenting participants for the spreadsheet comparison.', '- [ ] Validate translations and accessibility with human reviewers.', '- [ ] Validate external data source mode in an approved environment.', '- [ ] Review private data access and threat model before any field work.', '- [ ] Run remote CI and review cloud costs only after explicit authorization.']),encoding='utf8')
print(sum(x.startswith('|RQ-') for x in detail),'clauses')
