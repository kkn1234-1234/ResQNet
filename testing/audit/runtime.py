"""Local disposable PostgreSQL restore, schema and HTTP checks. Run from repository root."""
from pathlib import Path
import json, re, subprocess, uuid, time, os
import httpx

project=['docker','compose','-p','resqnetauditclean','-f','docker-compose.yml','-f','testing/audit/compose.yml']
def invoke(*args):
    return subprocess.check_output([*project,*args],text=True).strip()
assert '18043' in invoke('port','api','8043')
def db(*args):
    return invoke('exec','-T','db',*args)
def query(q,name='resqnet'):
    return db('psql','-X','-v','ON_ERROR_STOP=1','-U','exercise','-d',name,'-Atc',q)
evidence=Path('testing/evidence')
contract=json.loads((evidence/'contract-audit.json').read_text())
assert not contract['failed']
probes={}
def test(name,passed,detail):
    assert passed,(name,detail)
    probes[name]=detail
    print(name,detail,flush=True)
client=httpx.Client(timeout=18,trust_env=False)
def fetch(port,path,**opts):
    return client.get('http://127.0.0.1:'+str(port)+path,**opts).raise_for_status()
live=fetch(18043,'/v3/api-docs').json()
saved=json.loads(Path('documentation/openapi.json').read_text())
test('OpenAPI paths',live['paths']==saved['paths'],len(live['paths']))
operations={method.upper()+' '+path[5:] for path,v in live['paths'].items() for method in v if method in ('get','post','put','patch','delete')}
seen={re.sub(r'/\d+(?=/|$)','/{id}',x.split('?')[0]) for x in contract['paths']}
test('Live methods exercised',operations==seen,sorted(operations))
test('Web manifest',fetch(15174,'/app.webmanifest').json()['name'].startswith('ResQNet'),'PWA')
test('Worker',len(fetch(15174,'/sw.js').content)>100,'served')
test('API health',fetch(18043,'/actuator/health').json()['status']=='UP','UP')
test('AI health',fetch(18044,'/health').is_success,'OK')
targets=fetch(19092,'/api/v1/targets').json()['data']['activeTargets']
test('Prometheus',any(t['health']=='up' and '8043' in t['scrapeUrl'] for t in targets),'API target up')
board=fetch(13001,'/api/dashboards/uid/resqnet',auth=('admin',os.getenv('GRAFANA_PASSWORD','demo-grafana-only'))).json()['dashboard']
test('Grafana',len(board['panels'])>0,len(board['panels']))
schema=Path('documentation/Database.md').read_text(encoding='utf8')
ddl={t+'.'+c for t,body in re.findall(r'^## (\w+)\n([\s\S]*?)(?=^## |\Z)',schema,re.M) for c in re.findall(r'^- (\w+)',body,re.M)}
ddl.add('locations.point_geo')
cols=set(query("select c.table_name||'.'||c.column_name from information_schema.columns c join information_schema.tables t using (table_schema,table_name) where c.table_schema='public' and t.table_type='BASE TABLE' and t.table_name not in ('flyway_schema_history','spatial_ref_sys')").splitlines())
test('Data dictionary columns',cols==ddl,sorted(cols^ddl) or len(cols))
tables=sorted({col.split('.')[0] for col in cols})
er=Path('documentation/diagrams/04-entity-relationships.dot').read_text()
test('ER entities',len(tables)==40 and all('"'+t+'" [label="{' in er for t in tables),len(tables))
keys=query("select a.relname,at.attname,b.relname from pg_constraint c join pg_class a on a.oid=c.conrelid join pg_class b on b.oid=c.confrelid join pg_attribute at on at.attrelid=c.conrelid and at.attnum=c.conkey[1] where c.contype='f' and a.relnamespace='public'::regnamespace").splitlines()
missing=[k for k in keys if '"{}" -> "{}" [label="{}"]'.format(k.split('|')[0],k.split('|')[2],k.split('|')[1]) not in er]
test('ER foreign keys',not missing,missing or len(keys))
test('Migrations',query("select count(*) from flyway_schema_history where success")=='4',4)
tag='restore_'+uuid.uuid4().hex[:10]
dump='/tmp/'+tag+'.dump'
db('pg_dump','-U','exercise','-Fc','-f',dump,'resqnet')
db('createdb','-U','exercise',tag)
db('pg_restore','--exit-on-error','-U','exercise','-d',tag,dump)
# The audit database contains fictional test users. Compare counts for all tables,
# plus ordered content digests for business facts. Do not output any records.
def counts(name):
    return query(' union all '.join("select '"+t+"',count(*) from "+t for t in tables),name)
def facts(name):
    return query(' union all '.join("select '"+t+"',md5(string_agg(to_jsonb(r)::text,',' order by id)) from "+t+' r' for t in ['incidents','history','batches','assignments','task_events','occupancy','donations']),name)
test('Restore row counts',counts('resqnet')==counts(tag),len(tables))
before=facts(tag)
test('Restored business digests',before==facts('resqnet'),7)
invoke('restart','api','ai')
invoke('up','-d','--wait','--wait-timeout','210')
test('After restart',fetch(18043,'/actuator/health').json()['status']=='UP' and fetch(18044,'/health').is_success and facts('resqnet')==before,'API, AI and seven ledgers')
(evidence/'runtime.json').write_text(json.dumps(probes,indent=2),encoding='utf8')
