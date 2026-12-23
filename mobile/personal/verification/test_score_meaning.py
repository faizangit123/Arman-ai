import unittest
from copy import deepcopy
from verification.score_meaning import compare_frozen


class TestFrozenDecision(unittest.TestCase):
    def test_unknown_controls_do_not_count_as_losses_or_wins(self):
        row = dict(goal='chat', target='', language='mixed', elapsed=715, timely=True, attempts=['{}'],
                   proposed={'goal':'device.app'}, enabled={'correct':True})
        prior = deepcopy(row)
        prior['enabled']['correct'] = False
        row['frozen'] = prior
        scores = compare_frozen([row])
        self.assertEqual(scores['routing_gains'], 1)
        self.assertEqual(scores['unrelated_device_proposals'], 1)
        for change in [dict(goal='rain'), dict(target='Elsewhere'), dict(language='en'),
                       dict(timely=False), dict(attempts=['{}','{}']), dict(enabled={'correct':None})]:
            with self.assertRaises(ValueError):
                compare_frozen([dict(row, frozen={**prior, **change})])

    def test_warm_arms_do_not_report_cold_evidence_or_unattempted_answers(self):
        entry = dict(language='hi', observation={'kind':'status'}, cold=False, disabled=None,
                     elapsed=700, timely=True, text='sample', requests=[dict(kind='draft', text='sample')])
        matched = dict(entry, cold=True, frozen=entry)
        self.assertEqual(compare_frozen([matched])['frozen_timely_wording'], 1)
        for change in [dict(cold=True), dict(requests=[]), dict(text='different'), dict(elapsed=9000)]:
            with self.assertRaises(ValueError):
                compare_frozen([dict(matched, frozen={**entry, **change})])
