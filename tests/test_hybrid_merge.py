import unittest
from unittest.mock import patch
from apps.api.app import truthscan as t

class HybridReview(unittest.TestCase):
    def use_patch(self, p):
        p.start()
        self.addCleanup(p.stop)

    def setUp(self):
        # Unit tests must never use the real account counter.
        quota = patch.object(t,"scan_budget")
        quota.start()
        self.addCleanup(quota.stop)
        self.use_patch(patch.object(t, "configured", return_value=True))
        self.use_patch(patch.object(t, "call", side_effect=AssertionError("Network disabled")))
        t.jobs.clear()
        t.starts.clear()

    def test_frame_only(self):
        result = {"kind":"video"}
        with patch.object(t, "video_note",return_value=t.EMPTY_VIDEO):
            t.offer("browser",result,30000)
        self.assertNotIn("review_ticket",result)
        self.assertTrue(t.jobs[result["frame_ticket"]]["frame_only"])

    def test_fast_mode(self):
        result = {"kind":"video"}
        with patch.object(t,"video_note",return_value=None) as check:
            t.offer("browser",result,12345)
            check.assert_called_once_with(12345)
        with patch.object(t,"compact_video",return_value=b"0000ftypfast"),patch.object(t,"submit",return_value="test") as submit:
            t.process("browser",result["review_ticket"],b"0000ftyporiginal","video/mp4",fast=True)
            submit.assert_called_once_with("video","video/mp4",b"0000ftypfast","generic")

    def test_paused_provider(self):
        result = {"kind":"video"}
        with patch.object(t,"video_note",side_effect=t.HTTPException(503,"paused")):
            t.offer("browser",result,1000)
        self.assertIn("review_note",result)
        self.assertNotIn("review_ticket",result)
