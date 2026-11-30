import pytest
from backend.skills.registry import SkillRegistry


def test_discovery_and_unique_names():
    registry = SkillRegistry().discover()
    assert set(registry.skills) == {
        "youtube",
        "food_search",
        "draft_action",
        "reminders",
        "contacts",
    }
    with pytest.raises(ValueError, match="Duplicate"):
        registry.register(registry.skills["youtube"])
