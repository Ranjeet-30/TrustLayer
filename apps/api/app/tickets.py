"""Bounded single-process handoff from frame inference to report aggregation."""
from collections import OrderedDict
from secrets import token_hex
from threading import Lock
from time import monotonic

from pydantic import BaseModel, ConfigDict, Field
from .schemas.analysis import Evidence, Sample, PageScan


class Reference(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: int = Field(ge=1, le=50)
    ticket: str = Field(pattern=r"^[a-f0-9]{64}$")


class Submission(Evidence):
    model_config = ConfigDict(extra="forbid")
    cropped_face: bool = False
    filename: str = Field(default="", max_length=255)
    details: str = Field(default="", max_length=400)
    samples: list[str] = Field(default_factory=list, max_length=20)
    scans: list[Reference] = Field(default_factory=list, max_length=3)


class Tickets:
    def __init__(self):
        self.items = OrderedDict()
        self.lock = Lock()

    def prune(self):
        while self.items and next(iter(self.items.values()))[0] <= monotonic():
            self.items.popitem(last=False)

    def issue(self, owner, value):
        key = token_hex(32)
        with self.lock:
            self.prune()
            if len(self.items) >= 512:
                self.items.popitem(last=False)
            self.items[key] = (monotonic()+300, owner, value)
        return key

    def resolve(self, owner, data):
        keys = data.samples + [s.ticket for s in data.scans]
        with self.lock:
            self.prune()
            if len(keys) != len(set(keys)) or any(
                key not in self.items or self.items[key][1] != owner for key in keys
            ):
                raise ValueError("Expired or invalid analysis reference")
            samples = [self.items[k][2] for k in data.samples]
            docs = [self.items[s.ticket][2] for s in data.scans]
            if any(not isinstance(x, Sample) for x in samples) or any(isinstance(x, Sample) for x in docs):
                raise ValueError("Wrong reference type")
            for k in keys:
                del self.items[k]
        return Evidence(**data.model_dump(exclude={'samples','scans','cropped_face','filename','details'}), samples=samples,
                        scans=[PageScan(page=r.page, features=x) for r,x in zip(data.scans,docs)])
