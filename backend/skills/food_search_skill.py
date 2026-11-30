from urllib.parse import quote_plus
from typing import Literal
from pydantic import Field
from backend.core.schemas import Input
from .base import BaseSkill, open_link


class FoodQuery(Input):
    query: str = Field(default="food near me", max_length=300)
    kind: Literal["places", "menus", "recipes"] = "places"


class FoodSearch(BaseSkill):
    name = "food_search"
    description = "Find nearby food, menus or recipes via search links."
    parameters_schema = FoodQuery

    async def execute(self, args, ctx):
        term = quote_plus(args.query)
        links = {
            "places": "https://www.google.com/maps/search/?api=1&query=" + term,
            "menus": "https://www.google.com/search?q=" + term + "+menu",
            "recipes": "https://www.google.com/search?q=" + term + "+recipe",
        }
        return await open_link(
            links[args.kind], "Your food search is ready.", options=links
        )
