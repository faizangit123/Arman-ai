from urllib.parse import urlencode
from pydantic import Field
from backend.core.schemas import Input
from .base import BaseSkill, open_link


class Query(Input):
    query: str = Field(default="", max_length=300)


class YouTube(BaseSkill):
    name = "youtube"
    description = "Open YouTube, optionally searching for a video."
    parameters_schema = Query

    async def execute(self, args, ctx):
        url = "https://www.youtube.com/"
        if args.query:
            url += "results?" + urlencode({"search_query": args.query})
        return await open_link(url, "Your YouTube link is ready.")
