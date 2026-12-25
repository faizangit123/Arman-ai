"""Exercise the matching function without loading Android or running adb."""
import ast
from pathlib import Path
import re
import unittest


class ViewerWindow(unittest.TestCase):
    def test_only_a_matching_resumed_viewer_is_an_eligible_handoff(self):
        source=Path(__file__).resolve().parents[1]/"verify_parallel_workspace.py"
        tree=ast.parse(source.read_text(encoding="utf8"))
        tree.body=[item for item in tree.body if isinstance(item, ast.FunctionDef) and item.name=="foreground_viewer"]
        env={"re":re,"package":"ai.arman.personal"}
        exec(compile(tree,str(source),"exec"),env)
        current=env["foreground_viewer"]
        viewers={"org.example.writer","android","ai.arman.personal"}
        self.assertTrue(current("topResumedActivity=ActivityRecord{1 u0 org.example.writer/.Document t9}",viewers))
        for line in ["mResumedActivity: ActivityRecord{1 u0 other/.Document t9}",
                     "mResumedActivity: ActivityRecord{1 u0 org.example.writer/.ChooserActivity t9}",
                     "mResumedActivity: ActivityRecord{1 u0 android/.ResolverActivity t9}",
                     "mResumedActivity: ActivityRecord{1 u0 ai.arman.personal/.MainActivity t9}",
                     "mResumedActivity: ActivityRecord{1 u10 org.example.writer/.Document t9}",
                     "lastPausedActivity=ActivityRecord{1 u0 org.example.writer/.Document t9}"]:
            self.assertFalse(current(line,viewers))
