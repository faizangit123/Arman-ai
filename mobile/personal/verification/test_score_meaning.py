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


class TestAssessmentStages(unittest.TestCase):
    def test_duplicate_is_counted_once_against_the_original_issue(self):
        from verification.score_meaning import review_breakdown
        trace = [dict(stage='draft', ms=15), dict(stage='facts', ms=16),
                 dict(stage='assessment', ms=32, reason='time'),
                 dict(stage='repair', ms=40, reason='time'),
                 dict(stage='duplicate', ms=41, reason='time'), dict(stage='withheld', ms=42)]
        row = dict(elapsed=42, timely=True, stages=trace, text=None)
        report = review_breakdown([row, dict(row, timely=False, elapsed=9000)])
        self.assertEqual(report['final_losses'], {'time':1, 'deadline':1})
        self.assertEqual(report['duplicate_repairs'], 2)
        self.assertEqual(report['total_stage_ms']['assessment'], 32)
        for bad in [dict(row,text='not valid'), dict(row,stages=trace[:-1]), dict(row,elapsed=10),
                    dict(row,stages=trace[:-1]+[dict(stage='assessment',ms=41),trace[-1]])]:
            with self.assertRaises(ValueError):
                review_breakdown([bad])

    def test_unresolved_target_cannot_be_used_for_a_dependent_read(self):
        from verification.score_meaning import conversation_scores
        def item(n, follow):
            plan = dict(goal='clarify', awaitingCity=True, correct=False, target='', reads=[])
            part = dict(ordinal=n, follow=follow, goal='rain' if follow else 'revise', target='Town',
                        enabled=plan, disabled=plan, priorCity='' if follow else 'Old', disabledCity='' if follow else 'Old')
            return dict(part, frozen=deepcopy(part))
        rows = [item(n, n%2==0) for n in range(1,5)]
        self.assertEqual(conversation_scores(rows)['trip_continuity']['current'], 0)
        rows[1]['enabled']['reads'] = ['forecast']
        with self.assertRaises(ValueError):
            conversation_scores(rows)


class TestRoleScores(unittest.TestCase):
    def test_grounding_and_assessment_errors_remain_separate(self):
        from verification.score_roles import summarize
        rows = [dict(language=lang, field='synthetic', expected=good, ground=good, accepted=good, ms=74)
                for lang in ('hi','en','mixed','en') * 2 for good in (True, False)]
        model = dict(model='Qwen3-4B', load_ms=501, outputs=rows)
        rows[0].update(issue='speaker', accepted=False)
        rows[3].update(ground=True, accepted=True)
        totals = summarize([model])
        self.assertEqual(totals['valid_accepted'], 7)
        self.assertEqual(totals['invalid_accepted'], 1)
        self.assertEqual(totals['assessor_only_false_accepts'], 8)
        self.assertEqual(totals['controls_blocked_by_facts'], 7)
        self.assertEqual(totals['valid_rejected'], {'speaker':1})
        for invalid in [dict(issue='injected content'), dict(expected=False), dict(accepted=True)]:
            with self.assertRaises(ValueError):
                summarize([dict(model,outputs=[dict(rows[0], **invalid)]+rows[1:])])


class TestBilingualPairing(unittest.TestCase):
    def test_language_pairs_exclude_first_load_only(self):
        from verification.score_meaning import warm_pairs
        a=dict(language='mixed',observation={'kind':'summaryCount'},text='output',timely=True,cold=False)
        rows=[dict(a,cold=True,frozen=a),dict(a,frozen=dict(a,text=None)),
              dict(a,timely=False,frozen=a),dict(a,issue='timeout',frozen=dict(a,text=None))]
        self.assertEqual(warm_pairs(rows)['mixed'],dict(count=3,both=0,current_only=1,prior_only=1,neither=1))
        with self.assertRaises(ValueError):
            warm_pairs([dict(a,frozen=dict(a,language='hi'))])

    def test_controls_are_warm_and_never_print_text(self):
        from verification.score_meaning import exposed_controls
        rows = [dict(language=lang,observation={'kind':kind},text='sample',disabled=None,
                requests=[dict(kind='draft',text='sample')],timely=True,cold=False,elapsed=521)
                for lang,kind in [('mixed','followup'),('hi','followup'),('mixed','clarification'),
                                  ('hi','workbook'),('mixed','workbook')]]
        self.assertNotIn('sample',str(exposed_controls(rows)))
        for modified in [dict(cold=True),dict(elapsed=8001),dict(text='unverified'),dict(language='en')]:
            with self.assertRaises(ValueError):
                exposed_controls([dict(rows[0],**modified),*rows[1:]])
