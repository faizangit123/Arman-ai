"""Exercise the optional mobile service over real HTTPS with the owner's billing-disabled test project."""
import asyncio
import hashlib
import os
from pathlib import Path
import secrets
import socket
import ssl
import tempfile
import time

import httpx
import uvicorn
from cryptography import x509
from cryptography.hazmat.primitives import serialization
from .core import engine
from .core.bridge_tls import identity
from .mobile_relay import app


async def check():
    with tempfile.TemporaryDirectory() as root, socket.socket() as listener:
        engine.DATA_ROOT=Path(root)
        filename,certificate=identity()
        context=ssl.create_default_context()
        public=x509.load_der_x509_certificate(certificate).public_bytes(serialization.Encoding.PEM).decode()
        context.load_verify_locations(cadata=public)
        listener.bind(("127.0.0.1",0))
        listener.listen()
        server=uvicorn.Server(uvicorn.Config(app,ssl_certfile=filename,ssl_keyfile=filename,log_level="warning",access_log=False))
        service=asyncio.create_task(server.serve(sockets=[listener]))
        try:
            for _ in range(100):
                if server.started:break
                await asyncio.sleep(.05)
            token=secrets.token_urlsafe(32)
            os.environ.update(ARMAN_MOBILE_PASS_HASH=hashlib.sha256(token.encode()).hexdigest(),
                              ARMAN_MOBILE_PASS_EXPIRES=str(int(time.time()+300)),ARMAN_BILLING_DISABLED="confirmed")
            async with httpx.AsyncClient(verify=context,trust_env=False,timeout=65) as client:
                url=f"https://127.0.0.1:{listener.getsockname()[1]}/chat"
                payload={"text":"In one word, what is the capital of France?"}
                assert (await client.post(url,json=payload)).status_code==401
                reply=await client.post(url,headers={"Authorization":"Bearer "+token},json=payload)
                reply.raise_for_status()
                assert "paris" in reply.json()["text"].lower()
                follow=await client.post(url,headers={"Authorization":"Bearer "+token},json={
                    "text":"In one word, which city did you just name?",
                    "history":[{"role":"user","content":payload["text"]},{"role":"assistant","content":reply.json()["text"][:700]}]})
                follow.raise_for_status()
                assert "paris" in follow.json()["text"].lower()
                print("Live online follow-up retained the previous exchange.")
                os.environ["ARMAN_MOBILE_PASS_EXPIRES"]="0"
                assert (await client.post(url,headers={"Authorization":"Bearer "+token},json=payload)).status_code==401
                print("HTTPS chat returned Paris through",reply.json()["model"],"and rejected missing and expired access passes.")
        finally:
            server.should_exit=True
            await service


if __name__=="__main__":
    asyncio.run(check())
