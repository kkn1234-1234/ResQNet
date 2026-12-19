from fastapi.testclient import TestClient
from main import app
from model import dataset, forecast
c = TestClient(app)

def test_splits():
    df=dataset()
    assert df.text.is_unique and len(df[df.split=='test'])==108
    for a,b in [('train','test'),('validation','test'),('train','validation')]:
        assert not set(df[df.split==a].text.str.split(' near').str[0]) & set(df[df.split==b].text.str.split(' near').str[0])

def test_prediction():
    data=c.post('/classify',json={'text':'river flood water rising, people trapped'}).json()
    assert data['category']=='Flood' and data['advisory'] and data['reasons']['category']
    assert c.post('/classify',json={'text':'zzz'}).json()['review']

def test_invalid_forecast_inputs():
    for data in [{'Food':[-1]*30},{'Food':[1e20]*30},{'   ':[1]*40},{}]:
        assert c.post('/forecast',json={'series':data}).status_code==422
    assert c.post('/classify',json={'text':'  '}).status_code==422

def test_all_class_scores_and_artifact_consistency():
    import json
    from model import ROOT, SCENES, URGENCY
    metrics=json.loads((ROOT/'artifacts'/'metrics.json').read_text())
    for target,labels in [('category',SCENES),('severity',URGENCY)]:
        scores=metrics[target+'_test']
        assert set(scores['labels'])==set(labels)
        assert sum(sum(row) for row in scores['matrix'])==108
        assert sum(scores['scores'][k]['support'] for k in labels)==108

def test_forecast():
    assert forecast([0]*40)['ridge']['mae']==0
    assert c.post('/forecast',json={'series':{'Food':[1,2]}}).status_code==422
    a=list(range(60))
    assert forecast(a)['predicted'][0]==forecast(a[:-1]+[9000])['predicted'][0]
