import importlib
import inspect
import pkgutil
from fastapi import HTTPException
from backend import skills
from .base import BaseSkill


class SkillRegistry:
    def __init__(self):
        self.skills = {}
        self.disabled = set()

    def discover(self):
        for entry in pkgutil.iter_modules(skills.__path__):
            module = importlib.import_module(f"{skills.__name__}.{entry.name}")
            for _, cls in inspect.getmembers(module, inspect.isclass):
                if (
                    cls.__module__ == module.__name__
                    and issubclass(cls, BaseSkill)
                    and not inspect.isabstract(cls)
                ):
                    self.register(cls())
        return self

    def register(self, skill):
        if skill.name in self.skills:
            raise ValueError(f"Duplicate skill: {skill.name}")
        self.skills[skill.name] = skill

    def allowed(self, skill, user):
        return (
            user.role == "admin"
            or skill.min_plan == "free"
            or (skill.min_plan == "pro" and user.plan_tier in {"pro", "unlimited"})
        )

    def require(self, name, user):
        skill = self.skills.get(name)
        if not skill or name in self.disabled or not self.allowed(skill, user):
            raise HTTPException(403, "This skill is unavailable for this profile.")
        return skill

    def schema(self, skill):
        schema = skill.parameters_schema.model_json_schema()
        if skill.risk_level == "requires_approval":
            schema["properties"]["next_step"] = {
                "type": "string", "maxLength": 500,
                "description": "Only for a multi-step request: the remaining part explicitly requested by the user to perform after approval."
            }
        return schema

    def get_tools_for_llm(self, user):
        return [
            {
                "name": s.name,
                "description": s.description,
                "parameters": self.schema(s),
            }
            for s in self.skills.values()
            if self.allowed(s, user) and s.name not in self.disabled
        ]
