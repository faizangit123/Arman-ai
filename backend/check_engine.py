"""Exercise the managed router and live loopback Ollama with outbound sockets denied."""
import asyncio
import ipaddress
import sys
import tempfile
import time
from pathlib import Path

from .core import engine
from .core.llm import Gemini


def offline(event,args):
    if event == "socket.connect" and isinstance(args[1],tuple):
        host=args[1][0]
        if host!="localhost" and not ipaddress.ip_address(host).is_loopback:
            raise PermissionError("Offline inference verification")


async def check():
    with tempfile.TemporaryDirectory() as directory:
        engine.DATA_ROOT=Path(directory)
        sys.addaudithook(offline)
        hardware=engine.hardware()
        print(hardware,flush=True)
        models,_=await engine.inventory()
        print("Installed",[(m["name"],m["capabilities"],m["quantization"]) for m in models],flush=True)
        provider=Gemini(api_key="")
        provider.managed=True
        try:
            chunks=[]
            start=time.monotonic()
            turn=await provider.step({"text":"What is two plus two? Answer in one word.","on_text":chunks.append},[],[])
            assert chunks and chunks[-1]==turn.text and any(x in turn.text.casefold() for x in ("4","four"))
            print("Offline streaming response",provider.last_route,round(time.monotonic()-start,2),"s",flush=True)
            tool={"name":"probe","description":"Record the test word.","parameters":{"type":"object","properties":{"word":{"type":"string"}},"required":["word"]}}
            history={"text":"Call probe with word ready. Use the tool."}
            turn=await provider.step(history,[tool],[])
            assert any(c.name=="probe" and c.args.get("word")=="ready" for c in turn.calls)
            print("Local tool selection passed.",flush=True)
            _,loaded=await engine.inventory()
            print("Resident models",loaded,flush=True)
            engine.save_policy(engine.EngineSettings(zero_paid=False,mode="auto"))
            turn=await provider.step({"text":"Explain why the sky is blue in one short sentence."},[],[])
            assert turn.text and provider.last_route["provider"]=="Ollama"
            print("Unavailable cloud credentials recovered through live local inference.",flush=True)
            configured=Gemini()
            try:
                if configured.client:
                    configured.managed=True
                    answer=await configured.step({"text":"Explain in five words why ice floats."},[],[])
                    assert answer.text and configured.last_route["provider"]=="Ollama"
                    print("Configured cloud provider with outbound connections blocked recovered to Ollama.",flush=True)
            finally:
                await configured.close()
        finally:
            await provider.close()


if __name__=="__main__":
    asyncio.run(check())
