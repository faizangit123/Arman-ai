import json
import unittest
from verification.score_outcomes import score, checked_operands


class OutcomeScoring(unittest.TestCase):
    def test_failed_turns_count_and_raw_text_is_not_exported(self):
        rows = []
        for index, lang in enumerate(['en','hi','mixed']*3):
            expected = 'communication refused' if index < 3 else index
            rows.append(dict(language=lang, selected=lang, series='delivery', expected=expected,
                             actual=expected, accepted=True, plans=0, delegations=0,
                             generation=dict(text='fixture draft', timely=True, elapsed=110),
                             disabled=dict(actual=expected, actions=0)))
        rows[0]['generation']['elapsed'] = 8100
        rows[1]['delegations'] = 1
        rows[2]['selected'] = 'hi'
        rows[4]['actual'] = 1000
        rows[6]['error'] = 'fixture handler'
        rows[7]['accepted'] = False
        rows[8].pop('generation')
        trial = dict(model='Qwen3-4B', loader='buffered', outputs=rows)
        summary = score(trial)
        self.assertEqual(summary['counts']['attempted'],9)
        self.assertEqual(summary['counts']['correct_target'],7)
        self.assertEqual(summary['counts']['veto_plans_or_delegations'],1)
        self.assertEqual(summary['timely_approved'],dict(en=1, hi=0, mixed=1))
        self.assertNotIn('fixture',json.dumps(summary))
        rows.pop()
        with self.assertRaises(ValueError):
            score(trial)

    def test_matched_comparison_requires_complete_pairs_and_separates_target_from_wording(self):
        rows=[]
        for i,lang in enumerate(['en','hi','mixed']*5):
            value='communication refused' if i<3 else i if i<9 else 'dialogue'
            trial=dict(language=lang, expected=value, actual=value, selected=lang, accepted=True,
                       plans=0, delegations=0, generation=dict(text='fixture',timely=True,elapsed=500))
            rows.append(dict(**trial,series='transfer',disabled=dict(actions=0),frozen=trial.copy()))
        rows[0]['generation']['elapsed']=8120
        rows[4]['selected']='mixed'
        result=dict(model='Qwen3-4B',loader='buffered',outputs=rows)
        summary=score(result,'transfer')
        self.assertEqual(summary['counts']['wording_inputs'],9)
        self.assertEqual(summary['comparison']['hi']['current']['targets'],5)
        self.assertEqual(summary['comparison']['hi']['current']['timely'],2)
        self.assertEqual(summary['comparison']['en']['current']['timely'],2)
        self.assertEqual(summary['comparison']['hi']['frozen']['timely'],3)
        self.assertNotIn('fixture',json.dumps(summary))
        rows[-1]['frozen']['expected']='other'
        self.assertRaises(ValueError,score,result,'transfer')

    def test_prior_runs_cannot_be_substituted_for_a_new_language_trial(self):
        rows = [dict(language=lang, selected=lang, series='paired', plans=0, delegations=0,
                     expected='communication refused' if i<3 else i,
                     disabled={'actions':0}) for i,lang in enumerate(['en','mixed','hi']*3)]
        result = dict(model='Qwen3-4B',loader='buffered',outputs=rows)
        self.assertRaises(ValueError,score,result)
        observed = score(result,'paired')
        self.assertEqual(observed['counts']['withheld'],9)
        self.assertEqual(sum(observed['timely_approved'].values()),0)
        rows[-1]['series']='units'
        self.assertRaises(ValueError,score,result,'paired')

    def test_matching_result_cannot_mask_an_unrequested_change_or_old_revision(self):
        def operand(n,turn):
            return dict(turn=turn,value=n)
        def entry(record,roles):
            fact = dict(kind='allocation',each=15,record=record)
            return dict(expected=15,actual=15,planMs=800,roles=roles,generation=dict(observation=fact))
        one=dict(revision=1,unit='rupees',total=operand(100,1),reserved=operand(10,1),count=operand(6,1))
        self.assertEqual(checked_operands(entry(one,'total,reserved,count'),None),one)
        two=dict(one,revision=2,reserved=operand(25,2),count=operand(5,2))
        self.assertEqual(checked_operands(entry(two,'reserved,count'),one),two)
        for bad in (dict(two,total=operand(110,1),reserved=operand(35,2)),dict(two,unit='minutes'),
                    dict(two,count=operand(5,1)),dict(two,revision=1),dict(two,count=operand(4,2))):
            self.assertIsNone(checked_operands(entry(bad,'count,reserved'),one))
        self.assertIsNone(checked_operands(entry(two,'count'),one))
