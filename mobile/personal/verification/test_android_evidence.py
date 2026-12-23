"""Synthetic XML and text only. Does not count as connected Android evidence."""
import unittest
import xml.etree.ElementTree as ET
from verification.android_evidence import WebObservation, labels_of, swipe

FIRST = "2025-02-01 04:30:00 UTC"
SECOND = "2025-02-01 04:30:01 UTC"


def frame(site="second.example", checked=SECOND):
    return [
        "Web sources · rain shadows",
        f"first.example reports, Rain shadows occur. {site} ke mutabik, Rain shadows form.",
        "Read source 1 · first.example, First",
        "Checked " + FIRST + " · Publication date unknown",
        "https://first.example/one",
        "Open source 1",
        "Read source 2 · " + site,
        "Checked " + checked,
        "https://" + site + "/two",
        "mwmbl · 38 eligible links",
    ]


class TestEvidence(unittest.TestCase):
    def test_matched_attribution_and_time(self):
        for checked in [FIRST, SECOND]:
            evidence = WebObservation("rain shadows")
            labels = frame(checked=checked)
            evidence.see(labels[:6])
            self.assertFalse(evidence.ready())
            evidence.see(labels[6:])
            self.assertTrue(evidence.ready())
            self.assertEqual(evidence.report()["audible_speech"], "unverified")

    def test_checked_generation_can_attribute_before_or_after_site(self):
        for clause in ('According to first.example, Rain shadows form.', 'first.example: Rain shadows form.',
                       'first.example के अनुसार, Rain shadows form.'):
            labels = frame()
            labels[1] = clause + ' second.example states, Rain shadows occur.'
            item = WebObservation('rain shadows')
            item.see(labels)
            self.assertTrue(item.ready())
        labels[1] = 'https://first.example: Rain shadows. second.example reports, Rain shadows.'
        item = WebObservation('rain shadows')
        item.see(labels)
        self.assertFalse(item.ready())

    def test_reject_stale_or_ambiguous_evidence(self):
        for index in range(len(frame())):
            labels = frame()
            del labels[index]
            evidence = WebObservation("rain shadows")
            evidence.see(labels)
            if index != 5:
                self.assertFalse(evidence.ready(), index)
        for entries in [
            frame("news.first.example"), frame(checked="2025-13-33 04:00:00 UTC"),
            frame() + ["Earlier results. Refresh to check for changes."],
            frame() + ["Stop checking sources"],
        ]:
            evidence = WebObservation("rain shadows")
            evidence.see(entries)
            self.assertFalse(evidence.ready())
        refreshed = WebObservation("rain shadows", {"first.example": FIRST})
        refreshed.see(frame())
        self.assertFalse(refreshed.ready())
        refreshed.see([entry.replace(FIRST, SECOND) for entry in frame()])
        self.assertTrue(refreshed.ready())

    def test_other_apps_and_non_scrollable_areas_are_ignored(self):
        tree = ET.fromstring('<root><node package="another" text="Other" scrollable="true" bounds="[0,0][800,900]"/>'
                             '<node package="app" text="Here" scrollable="true" bounds="[200,90][480,540]"/></root>')
        self.assertEqual(labels_of(tree,"app"), ["Here"])
        self.assertIsNone(swipe(tree,"absent",True))
        a = tuple(map(int, swipe(tree,"app",True)))
        b = tuple(map(int, swipe(tree,"app",False)))
        self.assertEqual(a[0],340)
        self.assertTrue(90 < a[1] < a[3] < 540)
        self.assertEqual(a[1], b[3])


if __name__ == "__main__":
    unittest.main()
