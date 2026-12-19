"""Deterministic training and evaluation. No field data or remote inference."""
from pathlib import Path
import json
import random
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.pipeline import make_pipeline
from sklearn.metrics import classification_report, confusion_matrix

ROOT = Path(__file__).resolve().parent
VERSION = "tfidf-42-v1"
# Each split has different situation phrases, locations and severity phrasing.
SCENES = {
 "Flood": ("boats and water", "river overflow|flood water rising|inundated streets|canal breach|houses under water|rapid flooding|river water entering houses|canal overflow flooding streets|submerged road by rising river|water breached canal bank"),
 "Cyclone": ("shelter and tarps","cyclone landfall|storm surge|roofs torn by wind|violent coastal winds|tropical storm|cyclonic gusts|storm wind tears roofs|coastal cyclone approaching port|gusts and surge along shore|tropical winds during landfall"),
 "Earthquake": ("rescue equipment","ground shaking|earthquake rubble|seismic tremor|aftershock reported|walls cracked by quake|building collapse|tremor cracked walls|seismic shaking near homes|aftershock and falling rubble|quake damage to building"),
 "Landslide": ("earthmoving equipment","slope failure|mudslide blocks lane|landslide debris|rocks falling|hill soil slipping|mud covers road|debris falling from slope|hill road buried by landslide|slipping hillside and rocks|mudslide across road"),
 "Fire": ("fire response team","fire spreading|smoke and flames|factory burning|wildfire in woods|blaze in shop|house ablaze|flames in house|smoke from wildfire|burning shop with smoke|factory blaze spreading"),
 "Drought": ("water tanks","wells dry|drought in farms|water scarcity|failed monsoon|crops wilting|reservoir empty|water wells empty|monsoon failed again|dry reservoir near farms|crop scarcity during drought"),
 "Heatwave": ("water and shade","heatwave warning|extreme heat|heat stress|high temperatures|sun exposure|hot days|heatwave brings hot weather|extreme temperatures recorded|heat exhaustion in sun|days of high heat"),
 "Infrastructure failure": ("engineering team","bridge collapse|power failure|damaged road|electric lines down|pipeline burst|grid outage|damaged bridge|power grid down|pipeline failure and outage|electric lines damaged"),
 "Other natural disasters": ("assessment team","coastal erosion|lightning strikes|hail damage|dust storm|tsunami waves|volcanic ash|erosion and waves|hail and lightning|ash over fields|dust and hail")
}
URGENCY = {
 "Critical":"people trapped|life threatening injuries|families stranded|several missing|urgent rescue needed|people buried|missing people|rescue stranded residents|children trapped|families need urgent rescue",
 "High":"road blocked|many affected|supplies needed soon|access restricted|homes damaged|evacuation requested|many homes affected|restricted road access|evacuation needed|supplies requested soon",
 "Routine":"inspection requested|minor damage|no injuries|monitor situation|stable conditions|precautionary review|minor issue|conditions stable|no damage reported|inspection for review"
}

def dataset():
    rows = []
    for name, span, place in [('train',range(6),'market'), ('validation',range(6,8),'school'), ('test',range(8,10),'station')]:
        for category, (_, phrases) in SCENES.items():
            for severity, urgency in URGENCY.items():
                for a in span:
                    for b in span:
                        rows.append((name, f"{phrases.split('|')[a]} near {place}, {urgency.split('|')[b]}", category, severity))
    random.Random(42).shuffle(rows)
    df = pd.DataFrame(rows, columns=['split','text','category','severity'])
    assert df.text.is_unique
    return df

def metrics(y, pred):
    labels = sorted(set(y))
    return dict(labels=labels, matrix=confusion_matrix(y,pred,labels=labels).tolist(),
                scores=classification_report(y,pred,labels=labels,output_dict=True,zero_division=0))

def train(output=ROOT/'artifacts'):
    output.mkdir(exist_ok=True,parents=True)
    df = dataset()
    df.to_csv(output/'corpus.csv',index=False)
    tr = df.query("split=='train'")
    models, results = {}, {}
    for target in ['category','severity']:
        model = make_pipeline(TfidfVectorizer(strip_accents='unicode',ngram_range=(1,2),sublinear_tf=True), LogisticRegression(C=7,random_state=42,max_iter=1000))
        model.fit(tr.text,tr[target])
        models[target] = model
        for split in ['validation','test']:
            part = df[df.split==split]
            results[target+'_'+split] = metrics(part[target],model.predict(part.text))
    test = df[df.split=='test']
    baseline = [next((k for k in SCENES if k.lower() in t.lower()), 'Other natural disasters') for t in test.text]
    results['keyword_test'] = metrics(test.category,baseline)
    (output/'metrics.json').write_text(json.dumps(results,indent=2))
    joblib.dump(models,output/'model.joblib')
    return models

def classify(models,text):
    result = dict(version=VERSION, source="Synthetic English scenarios", advisory=True)
    reasons = {}
    for target, model in models.items():
        probs = model.predict_proba([text])[0]
        idx = int(probs.argmax())
        result[target] = str(model.classes_[idx])
        result[target+'Confidence'] = round(float(probs[idx]),4)
        tf, lr = model.steps[0][1],model.steps[1][1]
        contrib = tf.transform([text]).toarray()[0]*lr.coef_[idx]
        reasons[target] = [str(tf.get_feature_names_out()[i]) for i in contrib.argsort()[::-1][:4] if contrib[i]>0]
    result.update(resource=SCENES[result['category']][0], reasons=reasons,
                  review=min(result['categoryConfidence'],result['severityConfidence'])<.55)
    return result

def forecast(values):
    y = np.array(values,dtype=float)
    x = np.array([y[i-7:i] for i in range(7,len(y)+1)])
    actual = y[7:]
    start = int(len(actual)*.75)
    pred = []
    for i in range(start,len(actual)+1):
        fit = Ridge(alpha=5).fit(x[:i],actual[:i])
        pred.append(max(0.,float(fit.predict(x[i:i+1])[0])))
    truth = actual[start:]
    def evaluate(p):
        err = abs(truth-p)
        return dict(mae=float(np.mean(err)),rmse=float(np.sqrt(np.mean(err**2))),
                    smape=float(np.mean(200*err/np.maximum(1e-8,abs(truth)+abs(p)))))
    error = float(np.quantile(abs(truth-pred[:-1]),.9))
    return dict(history=y.tolist(),next=pred[-1],baselineNext=float(y[-7:].mean()),
                lower=max(0.,pred[-1]-error),upper=pred[-1]+error,
                ridge=evaluate(np.array(pred[:-1])),movingAverage=evaluate(x[start:-1].mean(axis=1)),
                actual=truth.tolist(),predicted=pred[:-1],sparse=bool(np.count_nonzero(y)<14))

if __name__ == '__main__':
    train()
    print((ROOT/'artifacts/metrics.json').read_text()[:350])
