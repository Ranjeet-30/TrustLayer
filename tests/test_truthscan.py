import unittest, os, time
from unittest.mock import patch
from apps.api.app import truthscan as t


class TestTruthScan(unittest.TestCase):
    def setUp(self):
        # Unit tests must never use the real account counter.
        quota = patch.object(t,"scan_budget")
        quota.start()
        self.addCleanup(quota.stop)
        env=patch.dict(os.environ,{"TRUTHSCAN_API_KEY":"example"})
        env.start()
        self.addCleanup(env.stop)
        t.jobs.clear()
        t.starts.clear()
        balance=patch.object(t,"call",return_value={"credits":1000})
        self.balance=balance.start()
        self.addCleanup(balance.stop)

    def test_short_balance(self):
        self.balance.return_value={"credits":"4000"}
        r={"kind":"video"}
        t.offer("A",r,5040)
        self.assertNotIn("review_ticket",r)
        self.assertIn("4000 available",r["review_note"])
        self.assertIn("frame_ticket",r)
        self.balance.return_value={"credits":6000}
        r={"kind":"video"}
        t.offer("A",r,5040)
        self.assertIn("review_ticket",r)

    def test_video_auth(self):
        with patch.dict(os.environ,{"TRUTHSCAN_VIDEO_API_KEY":"alternate","TRUTHSCAN_ORGANIZATION_ID":"org"}):
            self.balance.return_value={"id":"job"}
            t.submit("video","video/mp4",b"video","generic")
            headers=self.balance.call_args.args[2]
            self.assertEqual(headers["key"],"alternate")
            self.assertEqual(headers["x-organization-id"],"org")
            self.assertEqual(t.video_headers()["apikey"],"alternate")
            self.assertNotIn("apikey",headers)

    def test_video_denied(self):
        from io import BytesIO
        for message,expected in [(b"Not enough credits","Insufficient"),(b"User verification failed","key rejected"),(b"organization","workspace"),(b"restricted","permissions")]:
            r={"kind":"video"}
            t.offer("A",r)
            error=t.HTTPError("https://example.org",403,"Denied",{},BytesIO(message+b" SECRET"))
            with patch.object(t,"call",side_effect=error) as send:
                with self.assertRaises(t.HTTPException) as e:
                    t.process("A",r["review_ticket"],b"0000ftyp","video/mp4","generic")
                self.assertEqual(e.exception.status_code,403)
                self.assertIn(expected,e.exception.detail)
                self.assertNotIn("SECRET",e.exception.detail)
                send.assert_called_once()

    def test_empty_video_balance(self):
        self.balance.return_value={"credits":0}
        report={"kind":"video"}
        t.offer("A",report)
        self.assertNotIn("review_ticket",report)
        self.assertIn("upload skipped",report["review_note"])
        token=report["frame_ticket"]
        with patch.object(t,"submit",return_value="sample"),patch.object(t,"archive",return_value=1) as db:
            t.jobs[token]["record"]=12
            t.process("A",token,bytes.fromhex("ffd8ff"),"image/jpeg")
            t.jobs[token]["next"]=0
            self.balance.return_value=dict(status="done",result=24,result_details={"final_result":"Real"})
            response=t.process("A",token)
            self.assertNotIn("truthscan",response)
            self.assertEqual(response["frameReview"]["kind"],"image")
            self.assertEqual(db.call_args.args[1],"frameReview")

    def test_pipeline(self):
        for kind,mime in (("image","image/jpeg"),("pdf","application/pdf"),("video","video/mp4")):
            report={"kind":kind,"id":12}
            t.offer("A",report)
            token=report["review_ticket"]
            raw={"image": bytes.fromhex("ffd8ff"),"pdf": b"%PDF-1.7","video": b"0000ftyp"}[kind]
            calls=[]
            def fake(url,body=None,headers=None,method=None):
                calls.append(url)
                if "get-presigned-url" in url:
                    return dict(presigned_url="https://nyc3.digitaloceanspaces.com/test/file?signature=x",file_path="file")
                if method=="PUT":
                    self.assertEqual(headers["x-amz-acl"],"private")
                    self.assertNotIn("example",str(headers))
                    return {}
                if url.endswith("/query"):
                    return dict(status="done",result=.31,summary={"label":"Genuine"},result_details={"final_result":"Real"})
                return {"id":"id"}
            with patch.object(t,"call",fake),patch.object(t,"archive",return_value=1) as db:
                with self.assertRaises(t.HTTPException):
                    t.process("B",token,raw,mime)
                self.assertFalse(calls)
                self.assertEqual(t.process("A",token,raw,mime)["status"],"pending")
                with self.assertRaises(t.HTTPException):
                    t.process("A",token,raw,mime)
                t.jobs[token]["next"]=0
                output=t.process("A",token)
                self.assertTrue(output["saved"])
                self.assertEqual(db.call_args.args[0],"A")
                self.assertEqual(output["truthscan"].get("score"),dict(image=.31,video=31,pdf=None)[kind])
                with self.assertRaises(t.HTTPException):
                    t.process("A",token)

    def test_rejects_wrong_host(self):
        with patch.object(t,"call",return_value=dict(presigned_url="https://example.org/file?a=b",file_path="file")) as req:
            with self.assertRaises(ValueError):
                t.submit("pdf","application/pdf",b"x","generic")
            self.assertEqual(req.call_count,1)

    def test_direct_media(self):
        for kind,mime,mode in [("image","image/webp","generic"),("image","image/jpeg","generic"),
                                ("image","image/png","generic"),("video","video/mp4","faceswap"),
                                ("video","video/webm","generic")]:
            with patch.object(t,"call",return_value={"document_id":"abc"}) as send:
                self.assertEqual(t.submit(kind,mime,b"sample",mode),"abc")
                self.assertEqual(send.call_count,1)
                url,body,headers=send.call_args.args
                self.assertTrue(url.endswith("/v1/detect" if kind=="image" else "/detect-file"))
                self.assertEqual(headers["apikey" if kind=="image" else "key"],"example")
                for part in (mime.encode(),mode.encode(),b'name="file"',b"sample"):
                    self.assertIn(part,body)

    def test_pdf_contract(self):
        with patch.object(t,"call",side_effect=[dict(presigned_url="https://nyc3.digitaloceanspaces.com/bucket/a.pdf?signature=test",file_path="a.pdf"),{},dict(id="abc")]) as send:
            self.assertEqual(t.submit("pdf","application/pdf",b"pdf","generic"),"abc")
            self.assertEqual(send.call_args.args[1]["url"],"https://bucket.nyc3.digitaloceanspaces.com/a.pdf")
            self.assertNotIn("example",str(send.call_args_list[1]))
        for response in ({"label":"Genuine"},{"summary":{"label":"Genuine"}},{"result_details":{"summary":{"label":"Genuine"}}}):
            self.assertEqual(t.normalize("pdf",response,"generic")["label"],"Genuine")

    def test_no_config(self):
        with patch.dict(os.environ,{"TRUTHSCAN_API_KEY":""}):
            report={"kind":"pdf"}
            t.offer("A",report)
            self.assertNotIn("review_ticket",report)

    def test_score_formats(self):
        for raw,expected in [(0,0),(1,100),("0.101969311406719",10.2),("95%",95),({"prob_fake":"0.37"},37)]:
            for mode in ("generic","faceswap"):
                self.assertEqual(t.normalize("video",{"result":raw},mode)["score"],expected)
        for raw in [True,False,"NaN","-1",None,101,"Infinity","500%"]:
            with self.assertRaises(t.VideoResultError):
                t.normalize("video",{"result":raw},"generic")

    def test_video_ml(self):
        agg={"label":"ai_generated","prob_fake":"0.92"}
        data={"result":None,"result_details":{"final_stage":"ml","ml":{"aggregate":agg}}}
        self.assertEqual(t.normalize("video",data,"generic")["score"],92)
        agg["label"]="cancelled"
        with self.assertRaises(t.VideoResultError):
            t.normalize("video",data,"generic")
        data["result"]=0.2
        self.assertEqual(t.normalize("video",data,"generic")["score"],20)

    def test_existing_job_only(self):
        for invalid in (False,True):
            report={"kind":"video"}
            t.offer("A",report)
            token=report["review_ticket"]
            with patch.object(t,"submit",return_value="same") as send:
                t.process("A",token,b"0000ftyp","video/mp4")
                with patch.object(t,"call") as poll:
                    poll.return_value={"status":"done","result":None,"result_details":{"is_valid":not invalid}}
                    for i in range(3):
                        t.jobs[token]["next"]=0
                        if i==2:
                            poll.return_value={"data":{"id":"same","status":"done","result":"0.82"}}
                        res=t.process("A",token)
                        if invalid:
                            self.assertEqual(res["status"],"unavailable")
                            self.assertNotIn("truthscan",res)
                            break
                        if i<2:self.assertEqual(res["status"],"pending")
                        else:self.assertEqual(res["truthscan"]["score"],82)
                    send.assert_called_once()
                    for call in poll.call_args_list:self.assertEqual(call.args[1],{"id":"same"})

    def test_errors(self):
        r={"kind":"video"}
        t.offer("A",r)
        with patch.object(t,"call",side_effect=TimeoutError("confidential")):
            with self.assertRaises(t.HTTPException) as e:
                t.process("A",r["review_ticket"],b"0000ftyp","video/mp4","faceswap")
            self.assertNotIn("confidential",e.exception.detail)
        with self.assertRaises(ValueError):
            t.normalize("video",{"result":95},"generic")

if __name__=="__main__":
    unittest.main()
