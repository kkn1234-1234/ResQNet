import fs from 'node:fs'
import {instance} from '@viz-js/viz'
const viz=await instance()
const folder='../documentation/diagrams/'
fs.mkdirSync(folder,{recursive:true})
const sql=fs.readdirSync('../database/migrations').sort().map(n=>fs.readFileSync('../database/migrations/'+n,'utf8')).join('\n')
const schema=[...sql.matchAll(/create table (\w+) \(([\s\S]*?)\);/g)]
let er='node [shape=record];\n'
const metadata=[]
for(const [,table,ddl] of schema){
 const parts=ddl.split(/,(?![^()]*\))/).map(s=>s.trim()).filter(s=>!s.match(/^(check|primary|unique)\b/))
 const cols=parts.map(s=>s.split(/\s/)[0])
 if(table==='locations')cols.push('point_geo (PostGIS)')
 const key=ddl.match(/primary key\((.+?)\)/)?.[1].split(',').map(s=>s.trim())||[]
 const names=cols.map((c,i)=>((parts[i]?.includes('primary key')||key.includes(c))?'PK ':'')+(parts[i]?.includes('references')?'FK ':'')+c)
 er+='"'+table+'" [label="{'+table+'|'+names.join('\\l')+'\\l}"];\n'
 for(const p of parts){const dest=p.match(/references (\w+)/);if(dest)er+='"'+table+'" -> "'+dest[1]+'" [label="'+p.split(' ')[0]+'"];\n'}
 metadata.push('## '+table+'\n\n'+parts.map(x=>'- '+x).join('\n'))
}
fs.writeFileSync('../documentation/Database.md','# Data dictionary\n\nGenerated from the Flyway DDL. The PostgreSQL profile adds a generated geography point and a GiST index to locations.\n\n'+metadata.join('\n\n'))
const lifelines=['Dispatcher','Spring API','PostgreSQL','Live clients']
const messages=[
 [0,1,'1. Approve team and version'],
 [1,2,'2. Lock case and team'],
 [2,1,'3. Return current state'],
 [1,2,'4. Save assignment and history'],
 [2,1,'5. Commit transaction'],
 [1,3,'6. Send refresh event'],
 [1,0,'7. Return receipt'],
 [3,1,'8. Fetch authorized state']
]
let sequence='graph [ranksep=0.62,nodesep=2.9];\n{rank=same; '+lifelines.map((s,j)=>'p0_'+j+' [group="c'+j+'",label="'+s+'"];').join(' ')+'}\n'
sequence+='p0_0 -> p0_1 -> p0_2 -> p0_3 [style=invis,weight=80];\n'
for(const [i,[from,to,msg]] of messages.entries()){
 const n=i+1
 sequence+='{rank=same; '+lifelines.map((_,j)=>'p'+n+'_'+j+' [group="c'+j+'",shape=point,width=0.07,label="",style=filled];').join(' ')+'}\n'
 for(let j=0;j<4;j++)sequence+='p'+i+'_'+j+' -> p'+n+'_'+j+' [style=dashed,arrowhead=none,weight=70];\n'
 sequence+='p'+n+'_'+Math.min(from,to)+' -> p'+n+'_'+Math.max(from,to)+' [dir='+(from<to?'forward':'back')+',constraint=false,fontsize=12,xlabel="'+msg+'"];\n'
}
const diagrams={
'01-architecture':['System architecture','Browser -> "React PWA"; "React PWA" -> Nginx [label=" HTTPS or local HTTP"]; Nginx -> "Spring Boot" [label=" REST and WebSocket"]; "Spring Boot" -> "PostgreSQL + PostGIS"; "Spring Boot" -> "FastAPI" [label=" advice"]; "FastAPI" -> "TF-IDF and Ridge"; "React PWA" -> IndexedDB [label=" pending only"]; "Spring Boot" -> H2 [style=dashed,label=" desktop option"];'],
'02-use-cases':['Who controls the exercise?','Citizen -> "Report"; Officer -> "Verify and relate"; Dispatcher -> "Approve team"; Leader -> "Resolve"; Volunteer -> "Accept task"; "Warehouse manager" -> "Reserve batch"; "Shelter manager" -> "Check in group"; NGO -> "Distribute material"; Analyst -> "Export metrics"; Administrator -> "Grant access"; node [shape=ellipse]; "Report" -> "Exercise records"; "Verify and relate" -> "Exercise records"; "Approve team" -> "Exercise records"; "Resolve" -> "Exercise records";'],
'03-classes':['Spring application classes','node [shape=record]; Api [label="{Api|state()\\lcommand()\\ldetail()\\lforecast()\\l}"]; Cases [label="{Cases|report()\\ladvice()\\lupdate()\\lrelease()\\l}"]; Logistics [label="{Logistics|handle()\\lstock()\\lmove()\\l}"]; Db [label="{Db|row()\\lrun()\\lid()\\llog()\\l}"]; Api -> {Cases Logistics Db Operator Input}; Cases -> Db; Logistics -> Db; Auth -> Db; Security -> Operator; Db -> {Live AuditStore JdbcTemplate}; AuditStore -> Audit; Feeds -> Db;'],
'04-entity-relationships':['Database tables and referencing columns',er],
'05-activity':['Incident state transitions','Reported -> "Under Verification" -> Verified -> "Awaiting Assignment" -> Assigned -> "In Progress" -> Resolved -> Closed; {Resolved Closed} -> Reopened -> "Under Verification"; {Assigned "In Progress"} -> "Awaiting Assignment" [label=" cancel"]; "In Progress" -> Assigned [label=" reassign"]; {Verified "Awaiting Assignment"} -> Merged; Merged -> "Prior status" [label=" undo"];'],
'06-sequence':['Successful approval and refresh',sequence],
'07-deployment':['Docker Compose deployment','"Local workstation" -> "Nginx 5174" -> "API 8043" -> "PostGIS 5432" -> "pg volume"; "API 8043" -> "AI 8044"; "API 8043" -> "mail volume"; "Grafana 3001" -> "Prometheus 19091" -> "API 8043" [label=" scrape"];'],
'08-components':['Application components','main -> {Dashboard Incidents Operations Admin}; Dashboard -> MapView; Incidents -> {MapView Detail Report}; {Dashboard Operations Admin Incidents} -> kit; kit -> "JSON API"; kit -> IndexedDB; "JSON API" -> "Spring Security" -> "Domain commands";'],
'09-dfd-context':['Level 0. Exercise boundary','Citizen -> ResQNet [label=" report"]; ResQNet -> Citizen [label=" status"]; Staff -> ResQNet [label=" approvals and updates"]; ResQNet -> Staff [label=" queue and maps"]; ResQNet -> Analyst [label=" aggregate exports"];'],
'10-dfd-process':['Level 1. Information flow','"Intake" -> "Report store" -> "Review" -> "Allocation" -> "Team ledger"; "Review" -> "AI service" -> "Advisory history"; "Logistics" -> "Stock ledger"; "Shelter desk" -> "Occupancy"; {"Stock ledger" "Team ledger" Occupancy "Report store"} -> "Dashboard";'],
'11-dfd-detail':['Level 2. Review a report','"Original text" -> "Token overlap"; "Coordinates" -> "Haversine distance"; "Timestamps" -> "Elapsed hours"; {"Token overlap" "Haversine distance" "Elapsed hours" Category} -> "Score open candidates" -> "Officer review" -> "Relationship decision" -> "History";'],
'12-ai':['Synthetic training and inference','"Separate phrase sets" -> {Training Validation Test}; Training -> "Fit vectorizer" -> "Logistic regression" -> "Serialized models"; {Validation Test} -> "Score fixed models" -> "Per-class metrics"; "Serialized models" -> "Explain input" -> "Human review";'],
'13-ci':['Continuous integration','"Push or pull request" -> {Vitest Maven Pytest}; Maven -> "PostGIS tests"; {Vitest "PostGIS tests" Pytest} -> "Dependency checks" -> "Compose build" -> Playwright -> "API and restore checks" -> "Archive evidence";'],
'14-allocation':['Team selection and exception handling','"Verified report" -> "Awaiting Assignment" -> "Filter service and availability" -> "Rank by cost" -> "Select capacity" -> "Human approval" -> "Check under lock"; "Check under lock" -> "Assign" [label=" valid"]; "Check under lock" -> "Reject and refresh" [label=" conflict"]; "Assign" -> "Resolve or cancel" -> "Release team";']
}
for(const [file,[title,body]] of Object.entries(diagrams)){
 const dot='digraph R {graph [pad=0.32, bgcolor="white",rankdir='+(file.startsWith('04')||file.startsWith('06')||file.startsWith('14')?'TB':'LR')+',nodesep=0.35,ranksep=0.6,labelloc=t,label="'+title+'",fontname="Arial Bold",fontsize=21,fontcolor="#122e46"]; node [shape=box,style="rounded,filled",fillcolor="#e6f5f3",color="#24877e",fontname="Arial",fontcolor="#10263d",fontsize=13,margin="0.17,0.13"]; edge [color="#527589",fontname="Arial",fontsize=10,arrowsize=.7];\n'+body+'}'
 fs.writeFileSync(folder+file+'.dot',dot)
 fs.writeFileSync(folder+file+'.svg',viz.renderString(dot,{format:'svg'}))
}
console.log('Rendered',Object.keys(diagrams).length,'SVG diagrams.',schema.length,'tables.')
