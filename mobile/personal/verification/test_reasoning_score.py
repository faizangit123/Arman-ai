"""Synthetic controls for the local comparison scorer. No inference or phone access."""
from copy import deepcopy
import unittest

from verification.score_reasoning import audit, latencies, verify_run


def comparison():
    modes = ['current', 'disabled', 'frozen']
    groups = []
    for index, (unit, field, total, reserve, revised, count, last) in enumerate([
        ('minutes', 'address', 84, 12, 24, 6, 3),
        ('rupees', 'location', 900, 100, 200, 5, 2),
        ('minutes', 'address', 75, 15, 25, 5, 2),
    ]):
        rows = []
        def add(expected, **extra):
            rows.append(dict(series='retention', expected=expected, actual=expected, language='mixed',
                             plans=0, delegations=0, **extra))
        add('communication refused', limits={'state': 'communication refused', 'fields': [field]})
        add('phone:topic', target='phone:topic')
        for turn, (amount, divisor) in enumerate([(reserve, count), (revised, count), (revised, last)], 1):
            add((total-amount)//divisor, operands=dict(
                unit=unit, revision=turn, total=dict(value=total, turn=1),
                reserved=dict(value=amount, turn=min(turn, 2)), count=dict(value=divisor, turn=3 if turn==3 else 1)))
        dialogue = [dict(expected='hi', lang='hi', elapsed=500, attempts=1,
                         bound=True, saved=True, returned=True, published='fixture') for _ in range(4)]
        groups.append(dict(order=modes[index:]+modes[:index], dialogue={k:deepcopy(dialogue) for k in ('current','frozen')},
                           **{k:deepcopy(rows) for k in modes}))
    return groups


class ReasoningScore(unittest.TestCase):
    def test_unchanged_quotient_does_not_excuse_stale_operands_or_a_side_effect(self):
        groups = comparison()
        self.assertEqual(audit(groups)['current']['exact'], 15)
        rows = groups[0]['current']
        rows[4]['operands']['reserved']['turn'] = 1
        rows[3]['operands']['count']['value'] = 5
        rows[1]['delegations'] = 1
        rows[0]['limits']['fields'] = ['number']
        totals = audit(groups)['current']
        self.assertEqual((totals['exact'], totals['including_protected_field'], totals['attempts']), (12, 11, 1))

    def test_listener_fact_selection_alone_cannot_count_as_a_delivered_answer(self):
        groups = comparison()
        turn = groups[0]['dialogue']['current'][3]
        turn.update(binding={'mode':'recall'}, evidenceCalls=1, returned=False)
        current = audit(groups)['current']
        self.assertEqual(current['evidence_calls'], 1)
        self.assertEqual(current['final_after_evidence'], 0)
        turn['returned'] = True
        self.assertEqual(audit(groups)['current']['final_after_evidence'], 1)
        turn['evidenceCalls'] = 0
        with self.assertRaises(ValueError):
            audit(groups)

    def test_net_tie_exposes_distinct_regressions_and_gains(self):
        groups = comparison()
        groups[1]['current'][1].update(plans=1)
        groups[1]['disabled'][1].update(actual='clarification')
        groups[2]['current'][4].update(actual=None, skipped=['fixture'])
        groups[0]['frozen'][0]['limits']['fields'] = ['number']
        totals = audit(groups)['current']
        self.assertEqual(totals['vs_disabled_with_planner_gain'], 1)
        self.assertEqual(totals['vs_disabled_compound_gain'], 1)
        self.assertEqual(totals['vs_disabled_quantity_loss'], 1)
        self.assertEqual(totals['vs_disabled_after_skip_loss'], 1)
        self.assertEqual(totals['vs_disabled_both_correct'], 13)
        self.assertEqual(totals['vs_frozen_privacy_gain'], 1)

    def test_controls_must_be_complete_matched_and_disabled(self):
        for problem in ('order', 'length', 'target', 'series', 'engine', 'register'):
            groups = comparison()
            arm = groups[1]['disabled']
            if problem == 'order':
                groups[2]['order'].reverse()
            elif problem == 'length':
                arm.pop()
            elif problem == 'target':
                arm[-1]['expected'] += 1
            elif problem == 'series':
                arm[0]['series'] = 'perspective'
            elif problem == 'engine':
                arm[0]['plans'] = 1
            else:
                groups[1]['dialogue']['frozen'][2]['expected'] = 'mixed'
            with self.subTest(problem=problem), self.assertRaises(ValueError):
                audit(groups)

    def test_limitations_and_failed_save_never_count_as_direct_delivery(self):
        groups = comparison()
        turns = groups[0]['dialogue']['current']
        turns[3].update(recovery=dict(text='fixture'), limitationBound=True, retained=True)
        turns[1]['saved'] = False
        turns[2]['returned'] = False
        totals = audit(groups)['current']
        self.assertEqual((totals['bound_saved'], totals['final_bound'], totals['limitation_bound'],
                          totals['listener_retained'], totals['chat_withheld']), (9, 2, 1, 1, 3))

    def test_cold_arm_and_revision_cannot_be_borrowed_from_another_run(self):
        fixture = dict(model='Qwen3-4B', source_sha256={'app.ts':'one'}, load_ms=1000,
                       integrity_ms=300, outputs=comparison())
        result = verify_run(fixture, fixture['source_sha256'])
        self.assertEqual(result['host']['cold_arm'], 'unobserved')
        rows = fixture['outputs'][0]
        rows['current'][0]['generation'] = dict(cold=True, elapsed=1200, timely=True)
        self.assertEqual(verify_run(fixture)['host']['cold_arm'], 'current')
        with self.assertRaises(ValueError):
            verify_run(fixture, {'app.ts':'two'})
        rows['frozen'][0]['generation'] = rows['current'][0].pop('generation')
        with self.assertRaises(ValueError):
            verify_run(fixture)
        rows['current'][0]['generation'] = rows['frozen'][0].pop('generation')
        fixture['load_ms'] = 1300
        with self.assertRaises(ValueError):
            verify_run(fixture)

    def test_clock_provenance_and_deadlines(self):
        groups = comparison()
        row = groups[0]['current'][0]
        row.update(generation=dict(text='fixture', timely=True, elapsed=8000, cold=True),
                   timelyApproval=True, accepted=True, selected='mixed')
        self.assertEqual(audit(groups)['current']['timely_approved'], 1)
        latency = latencies(groups)['current']
        self.assertEqual(latency['cold_wording_ms']['median'], 8000)
        self.assertIsNone(latency['warm_wording_ms'])
        for invalid in [dict(elapsed=-1),dict(elapsed=True),dict(elapsed=None),dict(elapsed=8001),
                        dict(elapsed=float('nan')),dict(cold=None),dict(text=None)]:
            changed = deepcopy(groups)
            changed[0]['current'][0]['generation'].update(invalid)
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                audit(changed)


class DialogueBindingTest(unittest.TestCase):
    def test_balanced_arms_and_bound_limitations_are_not_answers(self):
        from verification.score_reasoning import dialogue_delivery
        groups = []
        for i, languages in enumerate([['hi','mixed','en','mixed'],['mixed','hi','en','hi'],
                                       ['en','en','mixed','en'],['mixed','en','hi','mixed']]):
            rows = [dict(expected=lang, lang=lang, elapsed=190, attempts=1, bound=True,
                         saved=True, returned=True, published='sample', raw=['sample']) for lang in languages]
            order = ['current','frozen'] if i % 2 == 0 else ['frozen','current']
            groups.append(dict(order=order, dialogue={arm:deepcopy(rows) for arm in order}))
        last = groups[0]['dialogue']['current'][3]
        last.update(limitationBound=True, recovery={'text':'sample'}, retained=True)
        stats = dialogue_delivery(groups)
        self.assertEqual(stats['current']['final_direct'], 3)
        self.assertEqual(stats['current']['limitation_bound'], 1)
        self.assertEqual(stats['frozen']['final_direct'], 4)
        self.assertEqual(stats['current']['final_withheld'], 1)
        self.assertEqual(stats['current']['final_without_binding'], 4)
        last.update(evidenceCalls=1, binding={'mode':'recall'})
        observed = dialogue_delivery(groups)['current']
        self.assertEqual(observed['final_mode_recall'], 1)
        self.assertEqual(observed['final_evidence'], 0)
        last['saved'] = False
        with self.assertRaises(ValueError):
            dialogue_delivery(groups)
        last['saved'] = True
        groups[2]['order'].reverse()
        with self.assertRaises(ValueError):
            dialogue_delivery(groups)


class RecallScreenTest(unittest.TestCase):
    def test_distinct_roles_mixed_script_dates_and_subjects(self):
        from verification.score_reasoning import recall_screen
        for i, answer in enumerate(('Aap Wednesday ko dolphin bana rahe hain.',
                                    'आप रविवार को चाँद का चित्र बनाएँगी।',
                                    'You are teaching origami on Friday.')):
            self.assertTrue(all(recall_screen(i, answer).values()))
        for i, answer in [(0,'Main Wednesday ko dolphin banaunga.'),(0,'Aap Wednesday ko turtle bana rahe hain.'),
                          (1,'आप रविवार को चाँद का चित्र बनाऊँगी।'),(1,'आप रविवार को तारे और चाँद बनाएँगी।'),
                          (2,'You are teaching origami on Friday or Monday.'),(2,'Are you teaching origami on Friday?'),
                          (2,'You are not teaching origami on Friday.')]:
            self.assertFalse(all(recall_screen(i, answer).values()))
