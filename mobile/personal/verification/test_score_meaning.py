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

    def test_a_second_proposal_requires_a_scoped_independent_first_turn(self):
        from verification.score_meaning import bounded_decisions
        first = '{"goal":"independent","target":"","register":"hi"}'
        self.assertTrue(bounded_decisions([first,'{}']))
        self.assertFalse(bounded_decisions([first,'{}','{}']))
        for bad in ['{}',first.replace('hi','other'),first.replace('independent','rain'),first.replace('""','"shop"')]:
            self.assertFalse(bounded_decisions([bad,'{}']))

    def test_corrections_flow_to_the_next_turn_in_the_same_arm_only(self):
        from verification.score_meaning import conversation_scores
        rows = []
        for city in ['City A', 'City B']:
            for goal in ('revise','rain'):
                follow = goal == 'rain'
                enabled = dict(goal=goal, target=city, reads=['forecast'], correct=True)
                disabled = dict(goal='chat', target='', reads=[], correct=False)
                item = dict(ordinal=len(rows)+1, follow=follow, goal=goal, target=city, enabled=enabled,
                            disabled=disabled, priorCity=city if follow else 'Old', disabledCity='Old')
                rows.append(dict(item, frozen=deepcopy(item)))
        self.assertEqual(conversation_scores(rows)['trip_continuity'],
                         {'pairs':2,'current':2,'off':0,'frozen':2})
        for change in [dict(disabledCity='City A'),dict(priorCity='City B'),
                       dict(ordinal=9),dict(follow=False)]:
            bad = deepcopy(rows)
            bad[1].update(change)
            with self.assertRaises(ValueError):
                conversation_scores(bad)
        self.assertFalse(conversation_scores([{}]))

    def test_warm_measurement_includes_rejections_and_stays_separate_from_load(self):
        from verification.score_meaning import latency_profile
        def entry(ms,*steps):
            return dict(elapsed=ms,timely=ms<=8000,text=None,requests=[dict(kind=k) for k in steps])
        rows=[entry(12000,'draft'), entry(600,'draft','assessment'),entry(840,'draft'),entry(1500)]
        result = latency_profile(rows,10000)
        self.assertEqual(result['first_request_ms'],2000)
        self.assertEqual(result['warm_median_ms'],840)
        self.assertEqual(result['warm_p95_ms'],1500)
        for key in ['review_withheld','deadline_misses','unaccepted_draft','no_draft']:
            self.assertEqual(result[key],1)
        for bad in [rows+[entry(575,'assessment')],rows[:1]]:
            with self.assertRaises(ValueError):
                latency_profile(bad,10000)
