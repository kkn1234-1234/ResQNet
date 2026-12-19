from fastapi import FastAPI
from pydantic import BaseModel, Field, FiniteFloat, StringConstraints
from typing import Annotated
from model import train, classify, forecast, VERSION

app = FastAPI(title="ResQNet · synthetic advisory service",version=VERSION)
# Training is cheap. Avoid deserializing externally supplied pickles.
models = train()

class Report(BaseModel):
    text: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=2000)]

class History(BaseModel):
    series: dict[
        Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=64)],
        Annotated[list[Annotated[FiniteFloat,Field(ge=0,le=1e12)]],Field(min_length=28,max_length=180)]
    ] = Field(min_length=1,max_length=10)

@app.get('/health')
def health():
    return {"version":VERSION,"status":"ok"}

@app.post('/classify')
def advice(report: Report):
    return classify(models,report.text)

@app.post('/forecast')
def predict(data: History):
    return {k:forecast(v) for k,v in data.series.items()}
