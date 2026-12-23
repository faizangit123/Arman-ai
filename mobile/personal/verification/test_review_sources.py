import tempfile
import unittest
from pathlib import Path

from verify_review_editions import current_modules


class ReviewSources(unittest.TestCase):
    def test_only_the_real_entry_and_unique_current_modules_count(self):
        with tempfile.TemporaryDirectory() as work:
            path = Path(work)
            (path / "App.tsx").write_text("first\nsecond\n", encoding="utf8")
            required = {"App.tsx"}
            mapping = {"sources": ["/App.tsx", "/node_modules/vendor/App.tsx"],
                       "sourcesContent": ["first\r\nsecond\n", "vendor"]}
            self.assertEqual(current_modules(mapping, path, required), required)
            for sources, contents in [
                (["/node_modules/vendor/App.tsx"], ["first\nsecond"]),
                (["/App.tsx"], ["older"]),
                (["/App.tsx"], [None]),
                (["/App.tsx"], []),
                (["/App.tsx", "/App.tsx"], ["first\nsecond"] * 2),
                (["/App.tsx", "/verification/checkoutEntry.tsx"], ["first\nsecond", "fixture"]),
            ]:
                with self.assertRaises(AssertionError):
                    current_modules({"sources": sources, "sourcesContent": contents}, path, required)
