"""Local classroom exercise only. Run with Python 3.10+."""
import json, sqlite3, os, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from contextlib import closing
from datetime import datetime
from uuid import uuid4

DB=os.getenv('RESQ_DB','exercise.db')
AREAS=['Harbour','North Park','East Bank','Market','West End','South Gate']
KINDS=['Rescue','Supplies','Transport']
LEVELS=['Critical','High','Routine']
def incident(area,kind,level,note):
    return dict(id=uuid4().hex[:8],area=area,kind=kind,level=level,note=note,status='Open',team='')
def initial():
    return dict(version=0,log=[],cases=[
        incident(2,0,0,'Four residents stranded near the footbridge'),
        incident(3,1,1,'Relief centre requests drinking water'),
        incident(0,2,1,'Families waiting for a shuttle'),
        incident(5,1,2,'Blanket delivery requested at the school')])
def change(s,p):
    action=p['action']
    cases=s['cases']
    if action=='reset':
        s.update(cases=initial()['cases'],log=[])
        return
    if action=='report':
        a,k,l=[p[key] for key in ('area','kind','level')]
        note=p['note'].strip()
        if not all(type(x)==int and 0<=x<n for x,n in zip((a,k,l),(6,3,3))) or not 1<=len(note)<=160:
            raise ValueError
        c=incident(a,k,l,note)
        cases.insert(0,c)
        msg='Reported'
    else:
        c=next(x for x in cases if x['id']==p['id'])
        if action=='assign' and c['status']=='Open':
            t=p['team']
            if type(t)!=int or not 0<=t<6 or t//2!=c['kind'] or any(x['team']==t and x['status']=='Assigned' for x in cases):
                raise ValueError
            c.update(team=t,status='Assigned')
            msg='Assigned '+KINDS[t//2]+' '+str(t%2+1)
        elif action=='close' and c['status']=='Assigned':
            c['status']='Resolved'
            msg='Resolved'
        else:
            raise ValueError
    s['log'].insert(0,datetime.now().strftime('%H:%M:%S')+' · '+msg+' · '+AREAS[c['area']]+' #'+c['id'])
def transact(p=None):
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('CREATE TABLE IF NOT EXISTS exercise(id INTEGER PRIMARY KEY, data TEXT)')
        row=db.execute('SELECT data FROM exercise WHERE id=1').fetchone()
        s=json.loads(row[0]) if row else initial()
        if p is not None:
            if p['version']!=s['version']:
                return 409,s
            change(s,p)
            s['version']+=1
        if not row or p is not None:
            db.execute('INSERT OR REPLACE INTO exercise VALUES(1,?)',(json.dumps(s),))
        return 200,s
class Handler(BaseHTTPRequestHandler):
    def send(self,status,data,mime='application/json'):
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(data if isinstance(data,bytes) else json.dumps(data).encode())
    def do_GET(self):
        if self.path=='/':
            self.send(200,Path(__file__).with_name('index.html').read_bytes(),'text/html')
        elif self.path=='/api':
            self.send(*transact())
        else:
            self.send(404,{})
    def do_POST(self):
        if self.path!='/api' or self.headers.get('Content-Type')!='application/json':
            return self.send(400,{})
        try:
            size=int(self.headers['Content-Length'])
            if not 1<=size<=4096: raise ValueError
            payload=json.loads(self.rfile.read(size))
            if not isinstance(payload,dict): raise ValueError
            self.send(*transact(payload))
        except (ValueError,TypeError,KeyError,StopIteration,AttributeError):
            self.send(400,{})
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8042),Handler)
    print('Open http://127.0.0.1:8042 and press Ctrl+C to stop.')
    webbrowser.open('http://127.0.0.1:8042')
    server.serve_forever()
