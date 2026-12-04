"""Check tool selection by an installed local model, with no Google credential."""
import asyncio
from .core.llm import Gemini


async def check():
    router=Gemini(api_key="",allow_local=True)
    try:
        history={"text":"Use the probe tool with word ready."}
        tools=[{"name":"probe","description":"Record the test word.","parameters":{
            "type":"object","properties":{"word":{"type":"string"}},"required":["word"]}}]
        turn=await router.step(history,tools,[])
        if not any(call.name=="probe" and call.args.get("word")=="ready" for call in turn.calls):
            raise RuntimeError("The local model did not return the expected tool call.")
        print("Local tool selection verified using",history["local_model"])
    finally:
        await router.close()

if __name__=="__main__":
    asyncio.run(check())
