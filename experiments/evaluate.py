"""Run against the exercise instance only. All inputs synthetic."""
from pathlib import Path
import sys,json,random,time,statistics,math
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.optimize import linear_sum_assignment
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'testing/integration'),str(root/'ai-service')]
import exercise,subprocess
from exercise import session,state,action
from model import forecast
out=root/'experiments/results'
out.mkdir(parents=True,exist_ok=True)
if '--audit' in sys.argv:
    compose=['docker','compose','-p','resqnetauditclean','-f','docker-compose.yml','-f','testing/audit/compose.yml']
    assert '18043' in subprocess.check_output(compose+['port','api','8043'],cwd=root,text=True)
    exercise.base='http://127.0.0.1:18043/api/'
else:
    assert (root/'.local/validation/api.json').is_file()
c=session('admin')
s=state(c)
rng=random.Random(42)
teams=sorted((t for t in s['teams'] if t['id']<=6),key=lambda t:t['id'])
assert len(teams)==6 and all(t['available'] and not t['incident_id'] for t in teams), 'Use the six idle seed teams'
reports=[]
for i in range(20):
    reports.append(dict(people=rng.randrange(2,26),priority=rng.randrange(1,4),lat=rng.uniform(16.25,16.58),lng=rng.uniform(80.38,80.68),service=rng.choice(['Rescue','Supplies','Transport'])))
def dist(a,b):
    return math.hypot((a['lat']-b['lat'])*111,(a['lng']-b['lng'])*107)
def cost(r,t):
    return dist(r,t)*(2 if r['priority']==3 else 1)+.35*t['workload']
def ok(r,t):
    return t['available'] and t['incident_id']==None and t['service']==r['service'] and t['capacity']>=r['people']
def allocate(strategy):
    pairs=[]
    seen=set()
    conflicts=0
    start=time.perf_counter_ns()
    if strategy=='Minimum cost':
        matrix=[[cost(r,t)-1000*r['priority'] if ok(r,t) else 1e6 for t in teams]+[0]*len(reports) for r in reports]
        a,b=linear_sum_assignment(matrix)
        pairs=[(int(i),int(j)) for i,j in zip(a,b) if j<len(teams)]
    else:
        order=list(range(len(reports)))
        if strategy=='Weighted':order.sort(key=lambda i:-reports[i]['priority'])
        for i in order:
            r=reports[i]
            candidates=[j for j,t in enumerate(teams) if ok(r,t)]
            if strategy=='Random':rng.shuffle(candidates)
            elif strategy=='Weighted':candidates.sort(key=lambda j:cost(r,teams[j]))
            elif strategy=='Nearest':candidates.sort(key=lambda j:dist(r,teams[j]))
            for j in candidates:
                if j in seen:
                    conflicts+=1
                    continue
                pairs.append((i,j))
                seen.add(j)
                break
    elapsed=(time.perf_counter_ns()-start)/1e6
    return dict(strategy=strategy,ms=elapsed,utilization=len(pairs)/len(teams),unfilled=len(reports)-len(pairs),priority=sum(reports[i]['priority'] for i,j in pairs),km=sum(dist(reports[i],teams[j]) for i,j in pairs),collisions=len(pairs)-len({j for _,j in pairs}),skippedBusy=conflicts if strategy!='Minimum cost' else None,pairs=pairs)
raw=[allocate(strategy) for _ in range(100) for strategy in ['List order','Random','Nearest','Weighted','Minimum cost']]
comparison={}
for strategy in dict.fromkeys(r['strategy'] for r in raw):
    group=[r for r in raw if r['strategy']==strategy]
    comparison[strategy]={k:round(statistics.median(r[k] for r in group),4) for k in ['ms','utilization','unfilled','priority','km','collisions']}
    comparison[strategy]['skippedBusy']=None if strategy=='Minimum cost' else statistics.median(r['skippedBusy'] for r in group)
def create(text,lat=16.4,category='Flood'):
    return action(c,'report',category=category,district='Guntur',severity='High',people=4,assistance='Boat',lat=lat,lng=80.51,service='Rescue',description=text)
label='river water rising near the stone bridge'
base=create(label)
pairs=[]
for desc,lat,cat,truth in [(label,16.4,'Flood',1),('stone bridge near rising water',16.405,'Flood',1),('river across footbridge',16.414,'Flood',1),('boats for evacuation',16.409,'Flood',1),('smoke and fire',16.404,'Fire',0),('different event',16.41,'Flood',0),(label,16.79,'Flood',0),('bridge crossing blocked',16.44,'Infrastructure failure',0)]:
    other=create(desc,lat,cat)
    score=next((m['score'] for m in c.get('cases/'+str(other)).raise_for_status().json()['matches'] if m['id']==base),None)
    pairs.append(dict(text=desc,lat=lat,category=cat,truth=truth,exact=int(desc==label),flag=int(score!=None),score=score))
def confusion(key):
    return {kind:sum(r['truth']==a and r[key]==b for r in pairs) for a,b,kind in [(1,1,'tp'),(0,0,'tn'),(1,0,'fn'),(0,1,'fp')]}
forecasting=forecast([round(15+0.55*i+7*math.sin(i*math.pi*2/7)+rng.uniform(-2,2),1) for i in range(90)])
for i in range(6):state(c)
def read(i):
    start=time.perf_counter()
    r=c.get('state').raise_for_status()
    return (time.perf_counter()-start)*1000
with ThreadPoolExecutor(4) as pool:
    start=time.perf_counter()
    times=list(pool.map(read,range(120)))
    duration=time.perf_counter()-start
perf=dict(count=len(times),concurrency=4,seconds=round(duration,3),rps=round(len(times)/duration,2),median=round(statistics.median(times),2),p95=round(float(np.percentile(times,95)),2),incidents=len(state(c)['cases']))
results=dict(performance=perf,allocation=comparison,duplicates={k:confusion(k) for k in ['exact','flag']},forecast={k:forecasting[k] for k in ['ridge','movingAverage']})
(out/'summary.json').write_text(json.dumps(results,indent=2))
(out/'observations.json').write_text(json.dumps(dict(seed=42,reports=reports,teams=teams,allocation=raw,pairs=pairs,forecast=forecasting,latency_ms=times),indent=2))
print(json.dumps(results,indent=2))
plt.rcParams.update({'font.size':11,'axes.spines.top':False,'axes.spines.right':False,'axes.titleweight':'bold','text.color':'#132c42'})
fig,axes=plt.subplots(1,2,figsize=(11,4.8),layout='constrained')
for ax,field,title in zip(axes,['priority','km'],['Median priority points served','Median distance (km)']):
    v=[r[field] for r in comparison.values()]
    bars=ax.barh(list(comparison.keys()),v,color=['#8097ac','#8097ac','#8097ac','#007e73','#194465'])
    ax.bar_label(bars,fmt='%.1f',padding=4)
    ax.set_xlim(0,max(v)*1.2)
    ax.set_title(title,pad=12)
fig.savefig(out/'allocation.png',dpi=200)
fig,axes=plt.subplots(1,2,figsize=(11,4.6),layout='constrained')
axes[0].plot(forecasting['actual'],color='#194465',label='Observed')
axes[0].plot(forecasting['predicted'],color='#007e73',ls='--',label='Ridge')
axes[0].set_title('Synthetic forecast holdout (units)')
axes[0].set_xlabel('Day in holdout')
axes[0].legend(frameon=False)
axes[1].hist(times,bins=14,color='#007e73')
axes[1].set_title('Local API latency (120 reads)')
axes[1].set_xlabel('Milliseconds')
axes[1].set_ylabel('Requests')
fig.savefig(out/'validation.png',dpi=200)
