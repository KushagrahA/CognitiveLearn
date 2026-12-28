"""Offline EdNet benchmark. No learner records are served by the web app."""
import csv, hashlib, io, itertools, json, math, os, re, sys, time, zipfile
from collections import defaultdict, Counter
from pathlib import Path
for key in ['OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS']:os.environ[key]='3'
import numpy as np
import pandas as pd
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score,average_precision_score
from sklearn.calibration import CalibratedClassifierCV
from sklearn.frozen import FrozenEstimator
import skops.io as sio

raw=Path(os.getenv('EDNET_DIR','private/raw'))
count=int(sys.argv[1]) if len(sys.argv)>1 else 100
assert 100<=count<=20000
out=Path('private')/('run-'+str(count)+'-'+str(time.time_ns()))
out.mkdir()
def digest(s):return hashlib.sha256(s.encode()).hexdigest()
def read(z,n):
    info=z.getinfo(n)
    assert info.file_size < 64*1024**2 and '..' not in n and not n.startswith('/')
    return csv.DictReader(io.StringIO(z.read(n).decode('utf-8-sig')))
meta={}
with zipfile.ZipFile(raw/'contents.zip') as z:
    for r in read(z,'contents/questions.csv'):
        assert r['question_id'] not in meta
        meta[r['question_id']]=r
audit=Counter()
def stream(z,path):
    uid=digest('586/'+Path(path).stem)
    bucket=int(digest('split/'+uid),16)%100
    split='fit' if bucket<70 else 'select' if bucket<80 else 'cal' if bucket<90 else 'test'
    rows=read(z,path)
    fields=rows.fieldnames
    assert {'timestamp','question_id','user_answer','elapsed_time'}.issubset(fields),fields
    key='solving_id' if 'solving_id' in fields else 'bundle_id'
    rows=sorted(rows,key=lambda r:int(r['timestamp']))
    hist=[];times=[];seen=Counter(); tag=defaultdict(lambda:[0,0,None]); streak=0
    for step,(_,g) in enumerate(itertools.groupby(rows,key=lambda r:r[key])):
        if step>=300:break
        bundle=list(g)
        if len(set(r['question_id'] for r in bundle))!=len(bundle):
            audit['ambiguous']+=len(bundle);continue
        updates=[]
        for r in bundle:
            q=r['question_id'];m=meta.get(q)
            if not m or m['correct_answer'] not in list('abcd') or r['user_answer'] not in list('abcd'):
                audit['missing']+=1;continue
            tags=[tag[k] for k in set(m['tags'].split(';')) if k not in ('','-1')]
            t=int(r['timestamp']); y=int(m['correct_answer']==r['user_answer'])
            probs=[(a+1)/(b+2) for a,b,_ in tags] or [.5]
            gaps=[max(0,(t-last)/3600000) for _,_,last in tags if last is not None]
            def acc(h):return (sum(h)+1)/(len(h)+2)
            yield (uid,split,y,len(hist),acc(hist),acc(hist[-5:]),acc(hist[-20:]),min(streak,5),seen[q],
                min(probs),sum(probs)/len(probs),len(tags),sum(b==0 for _,b,_ in tags),
                math.log1p(min(gaps)) if gaps else np.nan,*[int(m['part']==str(i)) for i in range(1,8)],
                float(np.median(times[-10:])) if times else np.nan)
            updates.append((q,y,t,tags,int(r['elapsed_time'] or -1)))
        for q,y,t,tags,elapsed in updates:
            hist.append(y);seen[q]+=1;streak=0 if y else streak+1
            for v in tags:v[0]+=y;v[1]+=1;v[2]=t
            if elapsed>=0:times.append(math.log1p(elapsed/1000))
            else:audit['missing_time']+=1
with zipfile.ZipFile(raw/'kt1.zip') as z:
    paths=sorted([p for p in z.namelist() if re.fullmatch(r'(?:[^/]+/)*u[0-9]+\.csv',p)],key=lambda x:digest('sample586/'+x))[:count]
    assert len(paths)==count
    print('schema',read(z,paths[0]).fieldnames,flush=True)
    df=pd.DataFrame.from_records((row for p in paths for row in stream(z,p)),columns='uid split y n prior last5 last20 streak seen minimum skill tags unknown gap p1 p2 p3 p4 p5 p6 p7 pace'.split())
df.to_parquet(out/'features.parquet')
print(df.groupby('split').agg({'uid':'nunique','y':['size','mean']}),audit,flush=True)
fit,sel,cal,test=[df[df.split==s] for s in ['fit','select','cal','test']]
def losses(d,p):
    p=np.clip(p,1e-6,1-1e-6)
    return (-(d.y*np.log(p)+(1-d.y)*np.log1p(-p))).groupby(d.uid).mean().values
def metrics(d,p):
    return dict(log_loss=losses(d,p).mean(),brier=np.mean((d.y-p)**2),auc=roc_auc_score(d.y,p),error_ap=average_precision_score(1-d.y,1-p))
scores={};models={}
for timed in (False,True):
    cols=list(df.columns[3:] if timed else df.columns[3:-1])
    candidates={'LR'+str(c):make_pipeline(SimpleImputer(add_indicator=True),StandardScaler(),LogisticRegression(C=c,max_iter=1000)) for c in (.1,1,10)}
    for iterations,leaves in itertools.product([100,200],[15,31]):
        candidates[f'GB{iterations}_{leaves}']=HistGradientBoostingClassifier(max_iter=iterations,max_leaf_nodes=leaves,
            learning_rate=.05,min_samples_leaf=50,l2_regularization=1,early_stopping=False,random_state=586)
    for name,m in candidates.items():
        key=name+('_pace' if timed else '')
        m.fit(fit[cols],fit.y)
        scores[key]=losses(sel,m.predict_proba(sel[cols])[:,1]).mean()
        models[key]=(m,cols)
        print(key,scores[key],flush=True)
winner=min(scores,key=lambda k:scores[k]+(.005 if k.startswith('GB') else 0))
base=min(['skill','constant'],key=lambda k:losses(sel,sel.skill.values if k=='skill' else np.full(len(sel),fit.y.mean())).mean())
m,cols=models[winner]
train=pd.concat([fit,sel])
m.fit(train[cols],train.y)
final=CalibratedClassifierCV(FrozenEstimator(m),method='sigmoid').fit(cal[cols],cal.y)
p=final.predict_proba(test[cols])[:,1]
b=test.skill.values if base=='skill' else np.full(len(test),train.y.mean())
delta=losses(test,p)-losses(test,b)
rng=np.random.default_rng(586)
ci=np.quantile([rng.choice(delta,len(delta)).mean() for _ in range(1000)],[.025,.975])
bins=pd.DataFrame({'bin':np.minimum((p*10).astype(int),9),'p':p,'y':test.y.values}).groupby('bin').agg({'y':['size','mean'],'p':'mean'})
bins.to_csv(out/'calibration.csv')
report=dict(source='EdNet KT1 research only',requested=count,validation=scores,winner=winner,features=cols,baseline=base,
    split_counts={k:[int(g.uid.nunique()),len(g)] for k,g in df.groupby('split')},audit=dict(audit),
    baseline_metrics=metrics(test,b),uncalibrated=metrics(test,m.predict_proba(test[cols])[:,1]),calibrated=metrics(test,p),
    paired_loss_interval=ci.tolist(),archives={p.name:hashlib.file_digest(p.open('rb'),'sha256').hexdigest() for p in raw.glob('*.zip')})
(out/'report.json').write_text(json.dumps(report,indent=2))
sio.dump(final,out/'estimator.skops')
print(out,winner,report['calibrated'],flush=True)

