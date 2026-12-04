from urllib.parse import urlsplit

import httpx
from google import genai
from google.genai import types

from backend.core.config import settings
from backend.core.engine import policy
from backend.core.schemas import Input, Result, Short

from .base import BaseSkill


class Search(Input):
    query: Short


class WebResearch(BaseSkill):
    name = "web_research"
    risk_level = "requires_approval"
    parameters_schema = Search
    description = "Research public options and pricing on the web. Use only public search terms. Return sources for comparison."

    async def prepare(self, args, ctx):
        provider = "Brave Search" if settings.brave_search_api_key else "Google Search grounding"
        return dict(query=args.query, subject="Approve web search and any provider charges",
                    destination=provider, draft_body=args.query)

    async def execute(self, args, ctx):
        if not policy().cloud_allowed:
            raise ValueError("Online search requires enabling external provider use in AI Engine.")
        if settings.brave_search_api_key:
            async with httpx.AsyncClient(timeout=15) as client:
                res = await client.get(
                    "https://api.search.brave.com/res/v1/web/search",
                    params={"q": args.query, "count": 5},
                    headers={"X-Subscription-Token": settings.brave_search_api_key},
                )
                res.raise_for_status()
            sources = [
                {
                    "url": r["url"],
                    "title": r.get("title", ""),
                    "snippet": r.get("description", ""),
                }
                for r in res.json().get("web", {}).get("results", [])
                if urlsplit(r.get("url", "")).scheme in {"http", "https"}
            ]
            summary = "Search results"
        elif settings.llm_provider == "gemini" and settings.gemini_api_key:
            client = genai.Client(api_key=settings.gemini_api_key)
            try:
                response = await client.aio.models.generate_content(
                    model=settings.gemini_model,
                    contents=args.query,
                    config=types.GenerateContentConfig(
                        tools=[types.Tool(google_search=types.GoogleSearch())]
                    ),
                )
                meta = (
                    response.candidates[0].grounding_metadata
                    if response.candidates
                    else None
                )
                sources = (
                    [
                        dict(title=c.web.title, url=c.web.uri)
                        for c in (meta.grounding_chunks or [])
                        if c.web and c.web.uri
                    ]
                    if meta
                    else []
                )
                summary = (response.text or "")[:5000]
            finally:
                await client.aio.aclose()
                client.close()
        else:
            raise ValueError(
                "Web research needs a Gemini connection or BRAVE_SEARCH_API_KEY in backend/.env."
            )
        if not sources:
            raise ValueError("No cited results were available for that search.")
        return Result(message=summary, data={"sources": sources[:10]})
