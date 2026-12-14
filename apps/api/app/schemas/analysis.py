"""Aggregate model evidence without assigning artificial weights."""
from typing import Literal
from pydantic import BaseModel, Field

class Evidence(BaseModel):
    kind: Literal['image','video','pdf']
    rows: list[tuple[float,float,float]] = Field(default_factory=list,max_length=20)
    pages: list[int] = Field(default_factory=list,max_length=50)
    notes: int = Field(default=0,ge=0)

def summarize(data: Evidence):
    if data.kind == 'pdf':
        if not data.pages or data.rows or min(data.pages)<0:
            raise ValueError('Expected nonnegative counts per PDF page')
        return dict(kind='pdf',pages=len(data.pages),count=data.notes+sum(data.pages))
    if not data.rows or data.pages or (data.kind=='image' and len(data.rows)!=1):
        raise ValueError('Expected one image or up to 20 frame predictions')
    for row in data.rows:
        if not all(0<=v<=100 for v in row) or abs(sum(row)-100)>0.01:
            raise ValueError('Class scores must total 100')
    scores=[sum(col)/len(data.rows) for col in zip(*data.rows)]
    return dict(kind=data.kind,scores=scores,ai=scores[0]+scores[1],samples=len(data.rows))
