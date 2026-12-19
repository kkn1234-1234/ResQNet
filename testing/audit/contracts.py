"""Local-only acceptance probes for the disposable audit Compose project.
Run from the project root. No user files, cookies, mailbox codes or raw replies are logged.
"""
import base64, hashlib, hmac, json, secrets, struct, subprocess, sys, time, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import httpx

root=Path(__file__).resolve().parents[2]
result=root/'testing/evidence'
result.mkdir(exist_ok=True)
base='http://127.0.0.1:18043/api/'
ai='http://127.0.0.1:18044'
compose=['docker','compose','-p','resqnetauditclean' if '--clean' in sys.argv else 'resqnetaudit','-f','docker-compose.yml','-f','testing/audit/compose.yml']
def exec_in(*args):
    return subprocess.check_output(compose+['exec','-T',*args],cwd=root,text=True).strip()
def sql(query):
    return exec_in('db','psql','-U','exercise','-d','resqnet','-Atc',query)
assert '18043' in subprocess.check_output(compose+['port','api','8043'],cwd=root,text=True)
tag='QA-'+str(uuid.uuid4())[:8]
roles='admin officer dispatch leader volunteer ngo shelter citizen warehouse analyst'.split()
log=[]; actions=set(); paths=set(); issues=[]
def check(title,passed,detail=''):
    log.append(dict(check=title,outcome='PASS' if passed else 'FAIL',observed=str(detail)))
    if not passed:
        issues.append(title)
        print('FAIL',title,detail,flush=True)
    return passed
def client():
    return httpx.Client(base_url=base,headers={'X-ResQNet':'1'},timeout=20,trust_env=False)
clients={r:client() for r in [*roles,'guest']}
def req(role,path,p=None,expected=200,label='',**opts):
    method='POST' if p is not None or opts.get('files') else 'GET'
    response=clients[role].request(method,path,json=p,**opts)
    if response.status_code==429:
        time.sleep(61-time.time()%60)
        response=clients[role].request(method,path,json=p,**opts)
    paths.add(method+' '+path)
    good=response.status_code in ([expected] if isinstance(expected,int) else expected)
    check(label or (role+' '+method+' '+path),good,response.status_code)
    return response
def command(actor,action,expected=200,**p):
    role=actor
    actions.add(action)
    body={'key':str(uuid.uuid4()),'action':action,**p}
    r=req(role,'command',body,expected,role+' / '+action+' '+str(p.get('type',p.get('status',p.get('decision','')))))
    return r.json().get('id') if r.status_code==200 else None
def state(role='admin'):
    return req(role,'state').json()
def exercise():
    check('Fresh Flyway migration history',int(sql('select count(*) from flyway_schema_history where success'))>=4)
    check('No historical team over capacity',int(sql('select count(*) from assignments a join teams t on t.id=a.team_id join incidents i on i.id=a.incident_id where t.capacity<i.people'))==0)
    check('No impossible timeline step',int(sql("select count(*) from incidents i where i.status in ('Closed','Resolved') and not exists (select 1 from history h where h.incident_id=i.id and (h.event='Assigned' or h.event like 'assign · %'))"))==0)
    req('guest','state',expected=401)
    for role in roles:
        req(role,'auth/login',dict(email=role+'@demo.test',password='Riverbend!42'))
        snap=state(role)
        check(role+' identity, sensitive keys and visibility',snap['me']['role_code']==role and ('users' in snap)==(role=='admin') and ('audit' in snap)==(role in ('admin','officer')) and 'password_hash' not in json.dumps(snap))
        if role!='admin': command(role,'announce',403,body='Fixture',priority='Routine')
    command('analyst','report',403)
    req('citizen','auth/refresh',{})
    reg=dict(email=tag.lower()+'@demo.test',name=tag,password='Exercise!2026',role='volunteer')
    uid=req('guest','auth/register',reg).json()['account']
    def code(which):return exec_in('api','cat',f'/app/.local/outbox/{which}-{uid}.txt').splitlines()[-1]
    req('guest','auth/login',reg,403)
    command('admin','account',409,id=uid,role='volunteer',active=True)
    verify=code('verify')
    req('guest','auth/confirm',{'code':verify})
    req('guest','auth/confirm',{'code':verify},404)
    command('admin','account',id=uid,role='volunteer',active=True)
    req('guest','auth/login',reg)
    req('guest','auth/forgot',{'email':reg['email']})
    reg['password']='Exercise!2027'
    req('guest','auth/confirm',dict(code=code('reset'),password=reg['password']))
    req('guest','state',expected=401)
    req('guest','auth/login',reg)
    secret=req('guest','totp',{'password':reg['password']}).json()['secret']
    def otp():
        key=base64.b32decode(secret+'='*(-len(secret)%8))
        hashed=hmac.new(key,struct.pack('>Q',int(time.time()//30)),hashlib.sha1).digest()
        index=hashed[-1]&15
        return f"{(int.from_bytes(hashed[index:index+4],'big')&0x7fffffff)%1000000:06d}"
    req('guest','totp',dict(password=reg['password'],code=otp()))
    req('guest','auth/logout',{})
    req('guest','auth/login',reg,401)
    req('guest','auth/login',dict(**reg,otp=otp()))
    req('guest','totp',dict(password=reg['password'],code=otp()))
    command('admin','account',id=uid,role='volunteer',active=False)
    req('guest','state',expected=401)
    command('admin','account',id=uid,role='volunteer',active=True)
    req('guest','auth/login',reg)
    command('admin','permission',role='citizen',capability='message',enabled=True)
    check('Permission change effective on next read','message' in state('citizen')['permissions'])
    command('admin','permission',role='citizen',capability='message',enabled=False)
    command('citizen','message',403,channel='General',body=tag)
    command('guest','profile',name=tag,district='Guntur',lang='hi',alerts=True)
    point=dict(district='Guntur',lat=16.314,lng=80.45)
    case=dict(**point,description='River flood water rising near bridge '+tag,people=4,category='Flood',severity='High',service='Rescue',assistance='Boat')
    for bad in [dict(people=0),dict(severity='Unknown'),dict(category='Unknown'),dict(service='Unknown'),dict(lat=95),dict(lng=-181),dict(description=' '),dict(description='x'),dict(district='Unknown')]:
        command('citizen','report',400,**(case|bad))
        log[-1]['check']+=' invalid '+next(iter(bad))
    command('citizen','report',409,**case,expectedOwner=999999)
    command('admin','scenario',400,hazard='Invalid',loss=10000)
    command('shelter','supplies',404,shelter=999999,food=3,water=4,opened=True)
    command('officer','approveOrg',404,id=999999)
    command('officer','verifyVolunteer',404,id=999999)
    command('dispatch','member',409,team=3,member=8)
    command('volunteer','message',403,channel='Team #2',body=tag)
    command('admin','message',404,channel='Incident #999999',body=tag)
    k=str(uuid.uuid4())
    i=command('citizen','report',key=k,**case)
    check('Accepted replay returns same id',command('citizen','report',key=k,**case)==i)
    command('citizen','report',409,key=k,**(case|dict(people=9)))
    j=command('citizen','report',**case)
    detail=req('admin',f'cases/{i}').json()
    check('Duplicate and eligible team',any(r['id']==j for r in detail['matches']) and any(r['eligible'] for r in detail['teams']))
    check('Locale and district delivery',any(tag2 in n['body'] and str(i) in n['body'] for n in state('guest')['notices'] for tag2 in ['नई रिपोर्ट']))
    data=(root/'documentation/screenshots/dashboard390.png').read_bytes()
    fid=req('citizen',f'cases/{i}/file',files={'file':('demo.png',data)}).json()['id']
    check('Download equals upload',req('officer',f'files/{fid}').content==data)
    req('analyst',f'files/{fid}',expected=403)
    req('citizen',f'cases/{i}/file',files={'file':('empty.pdf',b'Invalid header')},expected=400)
    try:req('citizen',f'cases/{i}/file',files={'file':('too-large.png',(data*max(1,1+2200000//len(data)))[:2200000])},expected=413)
    except httpx.TransportError:check('Upload rejected cleanly',False,'aborted')
    req('citizen',f'cases/{i}/file',files={'file':('fake.png',data[:8]+b'bad!')},expected=400)
    advice=req('officer','classify',{'id':i}).json()
    check('Advice persisted for human decision',advice['category']=='Flood' and len(req('admin',f'cases/{i}').json()['predictions'])==1)
    req('officer','classify',{'text':'  '},400)
    req('analyst','near?lat=95&lng=80&km=30',expected=400)
    check('Spatial zero-distance result',req('analyst','near?lat=16.314&lng=80.45&km=1').json()[0]['km']<0.001)
    check('All source fallbacks',all('Disabled' in r['status'] for r in req('analyst','feeds').json()))
    for x in [i,j]:
        for version,status in enumerate(['Under Verification','Verified','Awaiting Assignment']):
            command('officer','transition',id=x,version=version,status=status)
    ver=3
    for decision in ['Link','Undo','Separate','Undo','Merge','Undo']:
        command('officer','relate',id=j,target=i,version=ver,decision=decision)
        ver+=1
    command('officer','review',id=i,version=3,category='Cyclone',severity='Routine')
    command('officer','escalate',id=i,version=4)
    command('dispatch','assign',409,id=i,version=4,approved=True,team=1)
    command('dispatch','assign',id=i,version=5,approved=True,team=1)
    command('dispatch','assign',409,id=j,version=ver,approved=True,team=1)
    command('leader','transition',id=i,version=6,status='In Progress')
    command('dispatch','reassign',id=i,version=7,team=4,approved=True)
    command('leader','transition',403,id=i,version=8,status='In Progress')
    command('dispatch','cancel',id=i,version=8)
    command('dispatch','team',name=tag,service='Rescue',capacity=12,**point)
    team=state()['teams'][-1]['id']
    command('dispatch','member',team=team,member=4)
    command('dispatch','availability',id=team,available=False)
    command('dispatch','assign',409,id=i,version=9,team=team,approved=True)
    command('dispatch','availability',id=team,available=True)
    command('dispatch','assign',id=i,version=9,team=team,approved=True)
    command('leader','message',channel='Team #'+str(team),body=tag)
    command('leader','message',channel='Incident #'+str(i),body=tag)
    command('guest','enroll',name=tag,skill=1,qualification='Rescue',area='Guntur',consent=True,contact='demo-only',**point)
    person=next(x for x in state()['volunteers'] if x['owner']==uid)
    vid=person['id']
    check('Private contact excluded','private_contact' not in person and person['lat']==point['lat'])
    check('Citizen cannot see volunteer coordinates',next(x for x in state('citizen')['volunteers'] if x['id']==vid)['lat']==None)
    command('guest','enroll',name=tag,skill=1,qualification='Rescue',area='Guntur',consent=False)
    check('Consent withdrawn',next(x for x in state()['volunteers'] if x['id']==vid)['lat']==None)
    command('officer','verifyVolunteer',id=vid)
    command('guest','duty',available=False)
    command('dispatch','offer',404,volunteer=vid,incident=i)
    command('guest','duty',available=True)
    for steps in [['Rejected'],['Accepted','Checked in','In progress','Checked out']]:
        command('dispatch','offer',volunteer=vid,incident=i)
        task=next(t for t in state('guest')['tasks'] if t['busy']==vid)
        command('volunteer','task',403,id=task['id'],status='Accepted')
        for status in steps:command('guest','task',id=task['id'],status=status)
    command('shelter','shelter',name=tag,capacity=8,access='Ramp',food=18,water=20,**point)
    hall=state()['shelters'][-1]['id']
    command('shelter','supplies',shelter=hall,food=5,water=8,opened=False)
    command('shelter','checkin',409,shelter=hall,qty=1,family=tag)
    command('shelter','supplies',shelter=hall,food=6,water=4,opened=True)
    def race(_):
        return clients['shelter'].post('command',json=dict(key=str(uuid.uuid4()),action='checkin',shelter=hall,qty=6,family=tag)).status_code
    with ThreadPoolExecutor(2) as pool:
        codes=sorted(pool.map(race,range(2)))
    check('Concurrent shelter limit',codes==[200,409],codes)
    group=next(g for g in state('shelter')['occupancy'] if g['family']==tag)
    command('shelter','checkout',id=group['id'])
    command('shelter','checkout',404,id=group['id'])
    command('warehouse','warehouse',name=tag,**point)
    command('warehouse','resource',name=tag,minimum=10)
    command('warehouse','supplier',name=tag)
    snap=state()
    wh=snap['warehouses'][-1]['id']
    res=snap['resources'][-1]['id']
    sup=snap['suppliers'][-1]['id']
    for suffix,expiry in [('A','2020-01-01'),('B','2099-12-31')]:
        command('warehouse','batch',warehouse=wh,resource=res,supplier=sup,qty=30,lot=tag+suffix,expiry=expiry)
    expired,batch=[b['id'] for b in state()['batches'] if b['lot'].startswith(tag)]
    command('warehouse','move',409,batch=expired,qty=1,type='Out')
    command('warehouse','move',batch=batch,qty=4,type='In')
    command('warehouse','move',batch=batch,qty=2,type='Out')
    command('warehouse','move',batch=batch,qty=4,type='Transfer',destination=1)
    command('warehouse','move',batch=batch,qty=25,type='Reconcile')
    command('shelter','request',shelter=hall,resource=res,qty=3)
    request=state()['requests'][-1]['id']
    command('warehouse','move',409,batch=batch,qty=1,type='Fulfill',request=request)
    command('warehouse','move',batch=batch,qty=3,type='Fulfill',request=request)
    for action in ['release','consume','resolve']:
        command('warehouse','move',batch=batch,qty=4,type='Reserve',incident=i)
        rid=state()['reservations'][-1]['id']
        if action!='resolve':command('warehouse',action,id=rid)
    for version,status in enumerate(['In Progress','Resolved','Closed','Reopened'],10):
        command('leader' if version<12 else 'officer','transition',id=i,version=version,status=status)
    b=next(x for x in state()['batches'] if x['id']==batch)
    check('Transfer and consumption reconciliation',(b['stock'],b['reserved'])==(18,0),[b['stock'],b['reserved']])
    command('ngo','organization',name=tag)
    org=state()['organizations'][-1]['id']
    command('ngo','campaign',409,org=org,name=tag,resource=res,goal=5)
    command('officer','approveOrg',id=org)
    command('ngo','campaign',org=org,name=tag,resource=res,goal=5)
    camp=state()['campaigns'][-1]['id']
    command('citizen','donate',campaign=camp,qty=6)
    donation=state()['donations'][-1]['id']
    command('ngo','distribute',id=donation,destination=tag)
    command('ngo','distribute',409,id=donation,destination=tag)
    command('admin','announce',body=tag,priority='Critical')
    command('guest','read')
    check('Team messages restricted',all(m['channel']!='Team #'+str(team) for m in state('volunteer')['messages']))
    check('Task steps retained',len([x for x in state('guest')['task_events'] if x['task_id']==task['id']])==5)
    check('Unread state',all(x['seen'] for x in state('guest')['notices']))
    check('Local outbox for both channels',{x['channel'] for x in state()['deliveries']}=={'SMS','EMAIL'})
    command('admin','scenario',hazard='Cyclone',incidents=8,extra=1,unavailable=3,loss=80,demand=50,beds=12,storage=25,offline=True)
    forecast=req('analyst','forecast').json()
    check('Six finite forecast series',len(forecast)==6 and all(len(f['history'])==60 and f['lower']<=f['next']<=f['upper'] for f in forecast.values()))
    check('No stock invariant violations',sql('select count(*) from batches where reserved>stock or reserved<0 or stock<0')=='0')
    check('Shelter ledger agrees',sql('select count(*) from shelters s where s.occupied<>coalesce((select sum(qty) from occupancy where shelter_id=s.id and departed is null),0)')=='0')
    check('Unique active team and case',sql('select count(*)-count(distinct active_team)+count(*)-count(distinct active_case) from assignments where ended is null')=='0')
    for path,val,expect in [('classify',dict(text='  '),422),('classify',dict(text='x'*2001),422),('forecast',dict(series={'X':[1]*27}),422),('forecast',dict(series={'X':[1]*28}),200),('forecast',dict(series={'X':[-1]*28}),422),('classify',dict(text='earthquake tremor'),200)]:
        r=httpx.post(ai+'/'+path,json=val,timeout=10)
        check('AI /'+path+' validation '+str(expect),r.status_code==expect,r.status_code)
    for role in roles+['guest']:req(role,'auth/logout',{})
try:
    exercise()
finally:
    summary={'checks':len(log),'failed':issues,'actions':sorted(actions),'paths':sorted(paths),'assertions':log}
    (result/('contract-audit.json' if '--final' in sys.argv else 'contract-run.json')).write_text(json.dumps(summary,indent=2),encoding='utf8')
    print('Checks',len(log),'issues',len(issues),'action types',len(actions),flush=True)
if issues:sys.exit(1)
