"""Offline quota tests. No network, private models or production DB required."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from sqlalchemy import create_engine
from apps.api.app import scan_budget as budget, truthscan as t

class BudgetTest(TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.url="sqlite:///"+str(Path(tmp.name)/"test.sqlite")
        self.engine=create_engine(self.url)
        self.addCleanup(self.engine.dispose)
        schema=(Path(__file__).resolve().parents[1]/"apps/api/database/schema.sql").read_text()
        with self.engine.begin() as db:
            for sql in schema[schema.index("CREATE TABLE IF NOT EXISTS trustscan_budget"):].split(";"):
                if sql.strip(): db.exec_driver_sql(sql)
        for mock in (patch.object(budget,"database",return_value=self.engine),
                     patch.dict(os.environ,{"TL_TRUTHSCAN_ATTEMPT_CAP":"7","TRUTHSCAN_API_KEY":"dummy"}),
                     patch.object(t,"build_opener",side_effect=AssertionError("No network"))):
            mock.start()
            self.addCleanup(mock.stop)
        t.starts.clear()
        t.jobs.clear()

    def test_concurrent_shared_cap_and_restart(self):
        with ThreadPoolExecutor(max_workers=8) as pool:
            self.assertEqual(sum(pool.map(lambda _:budget.reserve(),range(24))),7)
        self.engine.dispose()
        self.assertFalse(budget.available())
        for kind in ("image","video","pdf"):
            report=dict(kind=kind,scores=[1,2,97])
            t.offer("other-browser",report)
            self.assertNotIn("review_ticket",report)
            self.assertEqual(report["scores"],[1,2,97])
            self.assertIn("review_note",report)

    def test_last_slot_and_pending_poll(self):
        os.environ["TL_TRUTHSCAN_ATTEMPT_CAP"]="1"
        a,b={"kind":"image"},{"kind":"image"}
        t.offer("A",a)
        t.offer("B",b)
        with patch.object(t,"submit",return_value="id") as send:
            for browser,row in [("A",a),("B",b)]:
                if browser=="B":
                    with self.assertRaises(t.HTTPException) as exc:
                        t.process(browser,row["review_ticket"],bytes.fromhex("ffd8ff"),"image/jpeg")
                    self.assertEqual(exc.exception.status_code,503)
                else:
                    t.process(browser,row["review_ticket"],bytes.fromhex("ffd8ff"),"image/jpeg")
            send.assert_called_once()
        token=a["review_ticket"]
        t.jobs[token]["next"]=0
        with patch.object(t,"call",return_value={"status":"pending"}):
            self.assertEqual(t.process("A",token)["status"],"pending")

    def test_early_exhaustion(self):
        for code,reason in [(429,b"Slow down"),(403,b"invalid key"),(403,b"insufficient_credits")]:
            error=HTTPError("https://example.org",code,"rejected",{},BytesIO(reason))
            with patch.object(t.provider_guard,"run",side_effect=error):
                with self.assertRaises((HTTPError,t.HTTPException)):
                    t.call(t.base("image")+"/v1/detect")
            self.assertEqual(budget.available(),reason!=b"insufficient_credits")

    def test_database_down(self):
        with patch.object(budget,"database",side_effect=RuntimeError):
            self.assertFalse(budget.reserve())
            report={"kind":"pdf","count":2}
            t.offer("A",report)
            self.assertEqual(report["count"],2)
            self.assertNotIn("review_ticket",report)
