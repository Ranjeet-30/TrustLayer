"""Validate browser-provided evidence. No upload is stored in the database."""
from typing import Annotated, Literal
from pydantic import BaseModel, Field, FiniteFloat

Bounded = Annotated[FiniteFloat, Field(ge=-1, le=2)]
Document = Annotated[list[Bounded], Field(min_length=10, max_length=10)]


class Sample(BaseModel):
    generation: float | None = Field(default=None, ge=0, le=100)
    frame_sha256: str = ""
    features: list[Bounded] = Field(min_length=9, max_length=9)
    tiles: list[Bounded] = Field(min_length=64, max_length=64)


class PageScan(BaseModel):
    page: int = Field(ge=1, le=50)
    features: Document


class Evidence(BaseModel):
    kind: Literal['image', 'video', 'pdf']
    rows: list[tuple[float, float, float]] = Field(default_factory=list, max_length=20)
    pages: list[Annotated[int, Field(ge=0, le=10000)]] = Field(default_factory=list, max_length=50)
    notes: int = Field(default=0, ge=0, le=10000)
    checked: int = Field(default=0, ge=0, le=50)
    discrepancies: int = Field(default=0, ge=0, le=50)
    samples: list[Sample] = Field(default_factory=list, max_length=20)
    scans: list[PageScan] = Field(default_factory=list, max_length=3)


def summarize(data: Evidence):
    if data.kind == 'pdf':
        if (not data.pages or data.rows or data.samples
                or data.checked > len(data.pages) or data.discrepancies > data.checked
                or any(s.page > len(data.pages) for s in data.scans)
                or len(set(s.page for s in data.scans)) != len(data.scans)):
            raise ValueError('Invalid PDF evidence')
        return dict(kind='pdf', pages=len(data.pages), count=data.notes+sum(data.pages),
                    checked=data.checked, discrepancies=data.discrepancies,
                    flagged_pages=sum(n > 0 for n in data.pages))
    if (not data.rows or data.pages or data.notes or data.checked or data.discrepancies
            or (data.kind == 'image' and len(data.rows) != 1)
            or (data.samples and len(data.samples) != len(data.rows))
            or (data.scans and (data.kind != 'image' or data.samples or
                                len(data.scans) != 1 or data.scans[0].page != 1))):
        raise ValueError('Expected one image or up to 20 frame predictions')
    for i, row in enumerate(data.rows):
        if not all(0 <= v <= 100 for v in row) or abs(sum(row)-100) > 0.01:
            raise ValueError('Class scores must total 100')
        if data.samples and any(abs(v/100 - data.samples[i].features[j]) > 1e-5
                                for j,v in enumerate(row)):
            raise ValueError('Sample scores disagree')
    scores = [sum(col)/len(data.rows) for col in zip(*data.rows)]
    return dict(kind=data.kind, scores=scores, ai=scores[0]+scores[1], samples=len(data.rows))
