"""Synthetic inputs only. No identity or service connections are required."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from .mobile_relay import app
import httpx

from .managed_access import Ledger, Refused
from .managed_chat import PACKAGE, execute, receipt, trusted


class Managed(IsolatedAsyncioTestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = str(Path(directory.name)/"sessions.sqlite")
        self.now = 1900000000
        self.db = Ledger(self.path, lambda: self.now)

    def test_nonce_rotation_scope_and_persistence(self):
        nonce = self.db.challenge()
        self.db.consume(nonce)
        with self.assertRaises(Refused):
            self.db.consume(nonce)
        stale = self.db.challenge()
        old = self.db.issue()
        self.now += 76
        with self.assertRaises(Refused):
            self.db.consume(stale)
        with self.assertRaises(Refused):
            self.db.reserve(old["access"], 100)
        renewed = Ledger(self.path, lambda: self.now).issue(old["refresh"])
        for token in [old["refresh"], old["access"], renewed["access"]]:
            with self.assertRaises(Refused):
                self.db.issue(token)
        self.db.revoke(renewed["refresh"])
        with self.assertRaises(Refused):
            self.db.reserve(renewed["access"], 100)
        with self.assertRaises(Refused):
            self.db.issue(renewed["refresh"])
        self.assertNotIn(renewed["refresh"].encode(), Path(self.path).read_bytes())

    def test_racing_replays_and_global_concurrency(self):
        grant = self.db.issue()
        def attempt(_):
            try:
                return self.db.reserve(grant["access"], 1400)
            except Refused:
                return None
        with ThreadPoolExecutor(4) as workers:
            jobs = list(filter(bool, workers.map(attempt, range(4))))
        self.assertEqual(len(jobs), 1)
        another = self.db.issue(grant["refresh"])
        with self.assertRaises(Refused):
            self.db.reserve(another["access"], 1400)
        self.db.reserve(self.db.issue()["access"], 1300)
        with self.assertRaises(Refused):
            self.db.reserve(self.db.issue()["access"], 1500)
        self.db.release(jobs[0])
        self.assertIsNone(attempt(None))

    def test_day_limit_and_refresh_expiry(self):
        grant = self.db.issue()
        for _ in range(10):
            self.db.release(self.db.reserve(grant["access"], 320))
            grant = self.db.issue(grant["refresh"])
        self.now += 61
        with self.assertRaises(Refused):
            self.db.reserve(grant["access"], 320)
        self.now += 15*86400
        with self.assertRaises(Refused):
            self.db.preflight(grant["refresh"])

    def test_per_device_and_global_precharge(self):
        for _ in range(3):
            grant = self.db.issue()
            for _ in range(5):
                self.db.release(self.db.reserve(grant["access"], 4000))
                self.now += 65
                grant = self.db.issue(grant["refresh"])
            with self.assertRaises(Refused):
                self.db.reserve(grant["access"], 1)
        grant = self.db.issue()
        self.db.release(self.db.reserve(grant["access"], 4000))
        with self.assertRaises(Refused):
            self.db.reserve(self.db.issue()["access"], 1)
        self.now += 86400
        self.db.reserve(self.db.issue()["access"], 1)

    def test_attestation_bound_to_current_challenge_and_app(self):
        payload = {"requestDetails":{"requestPackageName":PACKAGE,"nonce":"unit","timestampMillis":self.now*1000},
                   "appIntegrity":{"packageName":PACKAGE,"appRecognitionVerdict":"PLAY_RECOGNIZED",
                                   "certificateSha256Digest":["signed"]},
                   "deviceIntegrity":{"deviceRecognitionVerdict":["MEETS_DEVICE_INTEGRITY"]},
                   "accountDetails":{"appLicensingVerdict":"LICENSED"}}
        self.assertTrue(trusted(payload, "unit", "signed", self.now))
        for args in [("other","signed",0), ("unit","wrong",0), ("unit","signed",61)]:
            self.assertFalse(trusted(payload, *args[:2], self.now+args[2]))
        payload["accountDetails"].clear()
        self.assertFalse(trusted(payload, "unit", "signed", self.now))

    async def test_asgi_rejects_non_tls_unconfigured_and_replay(self):
        config = {"ARMAN_ACCESS_DATABASE":self.path,"ARMAN_BILLING_DISABLED":"confirmed",
                  "ARMAN_PLAY_SIGNING_SHA256":"q"*43,"ARMAN_FREE_ROUTER_KEY":"synthetic"}
        grant = Ledger(self.path).issue()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="https://fixture.invalid/managed/v1/") as client:
            with patch.dict(os.environ, {}, clear=True):
                self.assertEqual((await client.post("challenge",json={})).status_code,503)
            with patch.dict(os.environ, config, clear=True), patch("backend.managed_chat.free_account") as account:
                self.assertEqual((await client.post("http://fixture.invalid/managed/v1/challenge",json={})).status_code,403)
                auth = {"Authorization":"Bearer "+grant["refresh"]}
                response = await client.post("renew", headers=auth, json={})
                self.assertEqual(response.status_code,200)
                self.assertEqual(response.headers["cache-control"],"no-store")
                self.assertEqual((await client.post("renew", headers=auth, json={})).status_code,401)
                account.assert_awaited_once()
                self.assertEqual((await client.post("answer", headers=auth, json={"url":"invalid"})).status_code,400)
                self.assertEqual((await client.post("https://fixture.invalid/chat",json={"text":"test"})).status_code,401)
                self.assertEqual((await client.post("http://fixture.invalid/chat",json={"text":"test"})).status_code,403)

    async def test_revoked_during_probe_is_not_rotated(self):
        grant = self.db.issue()
        async def revoke(*args):
            self.db.revoke(grant["refresh"])
        with patch("backend.managed_chat.free_account", revoke), self.assertRaises(Refused):
            await execute("renew", {}, grant["refresh"], self.db, None, {}, "")
        with self.assertRaises(Refused):
            self.db.reserve(grant["access"], 256)

    async def test_actual_relay_routes_from_challenge_to_revocation(self):
        calls = []
        config = {"ARMAN_ACCESS_DATABASE":self.path, "ARMAN_BILLING_DISABLED":"confirmed",
                  "ARMAN_PLAY_SIGNING_SHA256":"a"*43, "ARMAN_FREE_ROUTER_KEY":"synthetic"}
        question = "Kya baraf paani par tairti hai?"
        def upstream(request):
            calls.append(request.url.path)
            self.assertEqual(request.url.host,"openrouter.ai")
            if request.url.path=="/api/v1/key":
                return httpx.Response(200,json={"data":{"is_free_tier":True}})
            args = json.loads(request.content)
            self.assertEqual(args["messages"][1], {"role":"user","content":question})
            self.assertNotIn("tools",args)
            return httpx.Response(200,json={"model":"synthetic/example",
                "usage":{"prompt_tokens":144,"completion_tokens":8,"cost":0},
                "choices":[{"finish_reason":"stop","message":{"role":"assistant",
                "content":json.dumps({"kind":"conversation","answer":"Synthetic fixture."})}}]})
        factory = httpx.AsyncClient
        def fixture(**kwargs):
            return factory(transport=httpx.MockTransport(upstream),**kwargs)
        def auth(code):
            return {"Authorization":"Bearer "+code}
        async with factory(transport=httpx.ASGITransport(app=app),
                           base_url="https://fixture.invalid/managed/v1/") as client:
            with (patch.dict(os.environ, config, clear=True),
                  patch("backend.managed_chat.httpx.AsyncClient", fixture),
                  patch("backend.managed_chat.decode") as decoder):
                nonce = (await client.post("challenge",json={})).json()["nonce"]
                import time
                decoder.return_value = {
                    "requestDetails":{"requestPackageName":PACKAGE,"nonce":nonce,
                                      "timestampMillis":int(time.time()*1000)},
                    "appIntegrity":{"packageName":PACKAGE,"appRecognitionVerdict":"PLAY_RECOGNIZED",
                                    "certificateSha256Digest":["a"*43+"="]},
                    "deviceIntegrity":{"deviceRecognitionVerdict":["MEETS_DEVICE_INTEGRITY"]},
                    "accountDetails":{"appLicensingVerdict":"LICENSED"}}
                enrollment={"attestation":"fixture"}
                device=(await client.post("enroll",headers=auth(nonce),json=enrollment)).json()
                self.assertEqual((await client.post("enroll",headers=auth(nonce),json=enrollment)).status_code,401)
                decoder.assert_awaited_once()
                self.assertEqual(device["scope"],"public.chat")
                session=(await client.post("renew",headers=auth(device["refresh"]),json={})).json()
                send=auth(session["access"])
                message={"language":"mixed","text":question}
                result=await client.post("answer",headers=send,json=message)
                self.assertEqual(result.json()["usage"]["cost"],0)
                self.assertNotIn("refresh",result.json())
                self.assertEqual((await client.post("answer",headers=send,json=message)).status_code,401)
                self.assertEqual(calls.count("/api/v1/chat/completions"),1)
                renewal=auth(session["refresh"])
                os.environ["ARMAN_BILLING_DISABLED"]="unknown"
                self.assertEqual((await client.post("renew",headers=renewal,json={})).status_code,503)
                self.assertEqual((await client.post("revoke",headers=renewal,json={})).status_code,200)
                os.environ["ARMAN_BILLING_DISABLED"]="confirmed"
                self.assertEqual((await client.post("renew",headers=renewal,json={})).status_code,401)

    async def test_cancelled_answer_never_replays_or_leaks_busy_slot(self):
        grant = self.db.issue()
        async def cancel(*args, **kwargs):
            raise asyncio.CancelledError()
        with patch("backend.managed_chat.free_account", cancel), self.assertRaises(asyncio.CancelledError):
            await execute("answer", {"text":"How do magnets work?", "language":"en"},
                          grant["access"], self.db, None, {}, "")
        with self.assertRaises(Refused):
            self.db.reserve(grant["access"], 100)
        fresh = self.db.issue(grant["refresh"])
        self.db.release(self.db.reserve(fresh["access"], 100))

    async def test_free_only_fixed_request_and_receipt(self):
        calls = []
        answer = {"usage":{"cost":0,"prompt_tokens":120,"completion_tokens":24}, "model":"synthetic/fixture",
                  "choices":[{"finish_reason":"stop","message":{"role":"assistant","content":"{}"}}]}
        async def fixture(req):
            if req.method=="GET":
                return httpx.Response(200, json={"data":{"is_free_tier":free}})
            calls.append(json.loads(req.content))
            return httpx.Response(200, json=answer)
        async with httpx.AsyncClient(transport=httpx.MockTransport(fixture)) as client:
            async def ask(extra=None):
                return await execute("answer",{"text":"Why are pebbles smooth?", "language":"mixed",**(extra or {})},
                    self.db.issue()["access"],self.db,client,{},"")
            free = False
            with self.assertRaises(Refused):
                await ask()
            free = True
            with self.assertRaises(Refused):
                await ask({"model":"other"})
            self.assertEqual(calls,[])
            self.assertEqual((await ask())["model"],"synthetic/fixture")
            self.assertEqual(len(calls),1)
            self.assertEqual(calls[0]["model"],"openrouter/free")
            self.assertFalse(calls[0]["provider"]["allow_fallbacks"])
            self.assertTrue(calls[0]["provider"]["zdr"])
            for cost in [None, True, False, 0.01]:
                answer["usage"]["cost"]=cost
                with self.assertRaises(Refused):
                    receipt(answer, 910)
            self.assertNotIn(b"pebbles", Path(self.path).read_bytes())
