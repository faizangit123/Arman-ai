"""Synthetic XML and text only. Does not count as connected Android evidence."""
import unittest
import xml.etree.ElementTree as ET
from verification.android_evidence import WebObservation, labels_of, swipe

from datetime import datetime, timedelta, timezone

NOW = datetime.now(timezone.utc).replace(microsecond=0)
FIRST = (NOW - timedelta(seconds=2)).strftime('%Y-%m-%d %H:%M:%S UTC')
SECOND = (NOW - timedelta(seconds=1)).strftime('%Y-%m-%d %H:%M:%S UTC')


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

    def test_request_boundary_and_exact_topic(self):
        labels = frame()
        for topic, requested in [('rain', NOW - timedelta(seconds=3)), ('rain shadows', NOW)]:
            evidence = WebObservation(topic, requested=requested)
            evidence.see(labels)
            self.assertFalse(evidence.ready())
        evidence = WebObservation('rain shadows', requested=NOW - timedelta(seconds=3))
        evidence.see(labels)
        self.assertTrue(evidence.ready())
        self.assertNotIn('/one', str(evidence.report()))
        self.assertNotIn('Rain shadows occur', str(evidence.last_page))
        stale = (NOW - timedelta(minutes=15)).strftime('%Y-%m-%d %H:%M:%S UTC')
        old = WebObservation('rain shadows')
        old.see(frame(checked=stale))
        self.assertFalse(old.ready())

    def test_comparison_card_needs_both_domain_and_clock_matches(self):
        card = ['figures differ · Scope unconfirmed', 'first.example · 42 km · '+FIRST, 'second.example · 77 km · '+SECOND]
        for variant in (card, card[:2], [card[0], card[1], card[1]],
                        [card[0], card[1], card[2].replace(SECOND, FIRST)]):
            check = WebObservation('rain shadows')
            check.see(frame()+variant)
            self.assertTrue(check.ready())
            self.assertEqual(check.comparison(), 'figures differ' if variant == card else None)
            self.assertNotIn('42 km', repr(check))

    def test_passive_reader_cannot_merge_processes_or_imply_typed_or_audible_input(self):
        from unittest.mock import patch
        import verify_phone_research as cli
        moment = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
        rows = [v.replace(FIRST, moment).replace(SECOND, moment) for v in frame()]
        card = ['scope unverified', 'first.example · '+moment, 'second.example · '+moment]
        for pid in [98, 99]:
            with patch.object(cli, 'foreground_labels', side_effect=[(98, card), (pid, rows)]):
                summary = cli.observe('adb','fixture','rain shadows',lambda _:None)
                if pid == 99:
                    self.assertIsNone(summary)
                else:
                    self.assertEqual(summary['audible_speech'],'unverified')
                    self.assertNotIn('typed',summary['entry'])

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
