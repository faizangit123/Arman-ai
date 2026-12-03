import pytest
from backend.skills.registry import SkillRegistry


def test_discovery_and_unique_names():
    registry = SkillRegistry().discover()
    assert set(registry.skills) == {
        "youtube",
        "food_search",
        "draft_action",
        "reminders",
        "contacts", "calendar", "schedule", "notebook", "cloud_read", "cloud_action", "web_research", "schedule_routine", "phone_delivery", "spreadsheet", "cloud_spreadsheet", "sheet_attachment", "sheet_feed",
    }
    with pytest.raises(ValueError, match="Duplicate"):
        registry.register(registry.skills["youtube"])
