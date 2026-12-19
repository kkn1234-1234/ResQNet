"""Run only with the isolated local validation instance."""
import base64, hashlib, hmac, struct, time, uuid, json, sys
from pathlib import Path
import httpx
root = Path(__file__).resolve().parents[2]
base='http://127.0.0.1:8043/api/'
def session(role=None):
    client=httpx.Client(base_url=base,headers={'X-ResQNet':'1'},timeout=15,trust_env=False)
    if role:
        c=client.post('auth/login',json=dict(email=role+'@demo.test',password='Riverbend!42'))
        assert c.status_code==200,(role,c.text)
    return client

def state(c):
    return c.get('state').raise_for_status().json()
def action(c,a,code=200,**data):
    r=c.post('command',json=dict(key=str(uuid.uuid4()),action=a,**data))
    assert r.status_code==code,(a,r.status_code,r.text)
    if code==200:return r.json()['id']

def run():
    assert (root/'.local/validation/api.json').exists(), 'Start -TestInstance first'
    roles='admin officer dispatch leader volunteer ngo shelter citizen warehouse analyst'.split()
    clients={r:session(r) for r in roles}
    for r,c in clients.items():
        snap=state(c)
        assert snap['me']['role_code']==r and (('users' in snap)==(r=='admin'))
        if r!='admin':action(c,'announce',403,body='Demo',priority='Routine')
    print('PASS ten roles, account data isolation and protected command')
    admin=clients['admin']
    guest=session()
    assert guest.get('state').status_code==401
    tag=uuid.uuid4().hex[:8]
    credentials=dict(email='citizen'+tag+'@demo.test',name='Exercise '+tag,password='Example!2026',role='citizen')
    uid=guest.post('auth/register',json=credentials).raise_for_status().json()['account']
    code=lambda purpose:(root/'.local/outbox'/f'{purpose}-{uid}.txt').read_text().splitlines()[-1]
    assert guest.post('auth/login',json=credentials).status_code==403
    guest.post('auth/confirm',json={'code':code('verify')}).raise_for_status()
    action(admin,'account',id=uid,role='citizen',active=True)
    guest.post('auth/login',json=credentials).raise_for_status()
    guest.post('auth/refresh',json={}).raise_for_status()
    assert state(guest)['me']['id']==uid
    guest.post('auth/forgot',json=credentials).raise_for_status()
    credentials['password']='Another!2026'
    guest.post('auth/confirm',json=dict(code=code('reset'),password=credentials['password'])).raise_for_status()
    assert guest.get('state').status_code==401
    guest.post('auth/login',json=credentials).raise_for_status()
    secret=guest.post('totp',json={'password':credentials['password']}).raise_for_status().json()['secret']
    digest=hmac.new(base64.b32decode(secret+'='*((-len(secret))%8)),struct.pack('>Q',int(time.time()/30)),hashlib.sha1).digest()
    off=digest[-1]&15
    otp=f"{(int.from_bytes(digest[off:off+4],'big')&0x7fffffff)%1000000:06d}"
    guest.post('totp',json=dict(code=otp,password=credentials['password'])).raise_for_status()
    guest.post('auth/logout',json={}).raise_for_status()
    assert guest.post('auth/login',json=credentials).status_code==401
    guest.post('auth/login',json=dict(**credentials,otp=otp)).raise_for_status()
    print('PASS verification, approval, refresh, reset, TOTP and logout')
    i=action(guest,'report',description='Rising flood water at footbridge '+tag,lat=16.44,lng=80.6,district='Guntur',category='Flood',service='Rescue',severity='High',people=3,assistance='Boat')
    assert guest.post(f'cases/{i}/file',files={'file':('invalid.png',b'invalid data!')}).status_code==400
    data=(root/'documentation/screenshots/dashboard390.png').read_bytes()
    fid=guest.post(f'cases/{i}/file',files={'file':('exercise.png',data)}).raise_for_status().json()['id']
    assert admin.get(f'files/{fid}').content==data and clients['analyst'].get(f'files/{fid}').status_code==403
    assert admin.post('classify',json={'id':i}).raise_for_status().json()['category']=='Flood'
    assert len(admin.get('forecast').raise_for_status().json())==6
    assert admin.get('near?lat=16.44&lng=80.6&km=2').raise_for_status().json()
    action(guest,'transition',403,id=i,status='Under Verification',version=0)
    print('PASS attachment validation and access, prediction, six forecasts and radius')
    action(clients['dispatch'],'offer',volunteer=1,incident=i)
    v=clients['volunteer']
    task=next(t for t in state(v)['tasks'] if t['busy']==1)
    for step in ['Accepted','Checked in','In progress','Checked out']:action(v,'task',id=task['id'],status=step)
    action(v,'message',channel='Incident #'+str(i),body='Task complete '+tag)
    assert state(admin)['messages'][0]['body'].endswith(tag)
    print('PASS volunteer offer to checkout and communication')
    wh=clients['warehouse']
    action(wh,'move',type='In',batch=1,qty=4)
    action(wh,'move',type='Transfer',batch=1,qty=2,destination=2)
    action(wh,'move',type='Reserve',batch=1,incident=i,qty=2)
    r=state(wh)['reservations'][-1]
    action(wh,'consume',id=r['id'])
    action(wh,'move',409,type='Out',batch=1,qty=999999)
    sh=clients['shelter']
    action(sh,'checkin',shelter=1,family=tag,qty=6)
    action(sh,'checkin',409,shelter=1,family=tag,qty=1)
    action(sh,'checkout',id=state(sh)['occupancy'][0]['id'])
    action(guest,'donate',campaign=1,qty=4)
    action(clients['ngo'],'distribute',id=state(guest)['donations'][-1]['id'],destination='Exercise Hall')
    print('PASS transfer, reserve, consume, stock limits, shelter, donation and distribution')
    (root/'.local/validation/probe.json').write_text(json.dumps(dict(id=i,tag=tag)))
    (root/'documentation/openapi.json').write_text(json.dumps(admin.get('/../v3/api-docs').raise_for_status().json(),indent=2))
if __name__=='__main__':
    if '--after-restart' in sys.argv:
        probe=json.loads((root/'.local/validation/probe.json').read_text())
        c=session('admin')
        assert any(x['id']==probe['id'] and x['description'].endswith(probe['tag']) for x in state(c)['cases'])
        assert c.post('classify',json={'id':probe['id']}).is_success
        print('PASS persisted report and service recovery')
    else:run()
