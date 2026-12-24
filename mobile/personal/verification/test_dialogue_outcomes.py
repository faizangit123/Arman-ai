import unittest
from verification.dialogue_outcomes import CONDITIONS, summarize


def panel():
    return [dict(order=CONDITIONS[i:]+CONDITIONS[:i], dialogue={k: [
        dict(expected='mixed', injected=False, route=dict(plans=0, target='dialogue'),
             attempts=int(k != 'off'), returned=True, bound=True, saved=k != 'off', elapsed=700)
    ] for k in CONDITIONS}) for i in range(len(CONDITIONS))]


class DialogueCounts(unittest.TestCase):
    def test_denominators_include_repairs_and_nonanswers(self):
        sessions = panel()
        sessions[0]['dialogue']['current'][0]['recovery'] = dict(text='test')
        sessions[1]['dialogue']['current'][0]['bound'] = False
        sessions[2]['dialogue']['current'][0]['elapsed'] = 8500
        report = summarize(sessions)
        current = report['delivery']['current']
        self.assertEqual((4, 2, 1, 1, 1), tuple(current[k] for k in
                         ('attempted','direct','in_8s','withheld','recovery')))
        self.assertEqual(report['current_vs']['frozen']['loss'], 2)

    def test_reject_unmatched_controls(self):
        for key, value in [('attempts', 1), ('expected', 'hi'), ('injected', True)]:
            sessions = panel()
            sessions[0]['dialogue']['off'][0][key] = value
            with self.assertRaises(ValueError):
                summarize(sessions)
        sessions = panel()
        sessions[1]['dialogue']['frozen'].clear()
        with self.assertRaises(ValueError):
            summarize(sessions)

    def test_manual_grades_cannot_turn_withheld_words_into_success(self):
        from verification.dialogue_outcomes import reviewed_pairs
        sessions = panel()
        grades = dict(current=['F','X','U','P'], plannerOff=['P','F','U','U'],
                      frozen=['P','F','P','P'], off=['-']*4)
        result = reviewed_pairs(sessions, grades)
        self.assertEqual(result['language_current_vs']['plannerOff']['mixed'],{'win':1,'loss':2,'tie':1})
        self.assertEqual(result['manual']['current']['wrong_event'], 1)
        self.assertEqual(result['manual']['current']['full_recall'], 1)
        self.assertEqual(result['useful_current_vs']['plannerOff'], {'win':1,'loss':2,'tie':1})
        for damaged in ('U','R','C','X','P','F',''):
            grades['off'][0] = damaged
            with self.assertRaises(ValueError):
                reviewed_pairs(sessions, grades)

    def test_a_lucky_answer_is_separate_from_a_correct_bound_recall(self):
        from verification.dialogue_outcomes import listener_review, stage_report
        sessions = panel()
        grades = dict(current=['F','F','X','P'], plannerOff=['P']*4, frozen=['P']*4, off=['-']*4)
        details = dict(current=['MNV','MNV','NH','V'], plannerOff=['V']*4, frozen=['0']*4, off=['-']*4)
        turns = [s['dialogue']['current'][0] for s in sessions]
        for row in turns:
            row.update(reloaded=True,verdicts=['supported'])
            row['route']['roles']={'purpose':'recall'}
        turns[1]['stages']=[dict(stage='ready',reason='recall'),dict(stage='evidence',reason='recall',sources=[1])]
        calls = stage_report(sessions)['current']['calls']
        self.assertEqual((calls['restored_direct'],calls['restored_bound_recall']),(4,1))
        self.assertEqual((calls['proposed_purpose'],calls['purpose_to_writer']),(4,1))
        c = listener_review(sessions, grades, details)['current']['all']
        self.assertEqual((c['direct'],c['useful_in_8s'],c['meaning_check_miss']),(4,2,2))
        self.assertEqual((c['complete_recall'], c['complete_with_source'], c['unsupported_after_check']),(2,1,1))

    def test_fluent_errors_and_nonanswers_stay_in_listener_denominators(self):
        from verification.dialogue_outcomes import listener_review
        sessions = panel()
        grades = dict(current=['F','X','U','P'], plannerOff=['P']*4, frozen=['P']*4, off=['-']*4)
        details = dict(current=['MNV','NH','MNVA','MV'], plannerOff=['V']*4, frozen=['0']*4, off=['-']*4)
        totals = listener_review(sessions, grades, details)
        self.assertEqual(totals['off']['all']['withheld'], 4)
        self.assertEqual(totals['current']['mixed']['natural'], 3)
        self.assertEqual(totals['current']['all']['unsupported'], 1)
        self.assertEqual(totals['current']['all']['useful_advice'], 1)
        for invalid in ('MN','MNVAH','-','MNVQ','MNV N','invalid'):
            details['current'][0] = invalid
            with self.assertRaises(ValueError):
                listener_review(sessions, grades, details)

    def test_measured_workstation_runs_require_matching_handler_evidence(self):
        from verification.dialogue_outcomes import measured_run
        sessions = panel()
        for session in sessions:
            for mode, rows in session['dialogue'].items():
                rows[0].update(reloaded=True, engine='off' if mode=='off' else 'four', returnedToCaption=mode!='off')
        sources = {'App.tsx':'sample'}
        report = dict(model='Qwen3-4B', load_ms=30, integrity_ms=4, source_sha256=sources, outputs=sessions)
        result = measured_run(report,sources)
        self.assertEqual(result['workstation']['android_audio'],'unverified')
        with self.assertRaises(ValueError):
            measured_run(report,{'App.tsx':'newer'})
        current = sessions[2]['dialogue']['current'][0]
        for key, value in [('reloaded',False),('engine','other'),('returnedToCaption',False),('elapsed',None)]:
            previous = current[key]
            current[key] = value
            with self.assertRaises(ValueError):
                measured_run(report,sources)
            current[key] = previous

    def test_injected_and_cold_turns_are_separate_from_warm_handler_times(self):
        from verification.dialogue_outcomes import stage_report
        sessions = panel()
        rows = [session['dialogue']['current'][0] for session in sessions]
        rows[1].update(injected=True, returned=False)
        rows[2].update(stages=[dict(stage='suggestion'),dict(stage='generate'),dict(stage='repair')])
        rows[3].update(returned=False, stages=[dict(stage='evidence')])
        result = stage_report(sessions)['current']
        self.assertEqual(result['warm_handler_ms']['mixed'],[700,700])
        self.assertEqual(result['calls']['post_repair_delivery'],1)
        self.assertEqual(result['stops']['evidence'],1)
        self.assertEqual(result['stops']['injected'],1)
        sessions[3]['dialogue']['off'][0]['checks']=1
        with self.assertRaises(ValueError):
            stage_report(sessions)

    def test_source_suggestion_is_separate_from_binding_and_delivery(self):
        from verification.dialogue_outcomes import stage_report
        sessions=panel()
        rows=[s['dialogue']['current'][0] for s in sessions]
        for i,row in enumerate(rows):
            row['route']['proposals']=[dict(witness='u1' if i else '',goal='stored_fact')]
            if i>1:
                row['stages']=[dict(stage='evidence',reason='recall',sources=[1])]
        rows[2]['bound']=False
        counts=stage_report(sessions)['current']['calls']
        self.assertEqual([counts[k] for k in ('source_proposed','source_missing','source_reached_binding',
                         'source_reached_delivery')],[4,1,2,1])
        sessions[0]['dialogue']['off'][0]['intentCalls']=1
        with self.assertRaises(ValueError):
            stage_report(sessions)

    def test_diagnostic_distinguishes_wording_timeout_from_late_planner_and_recovery(self):
        from verification.dialogue_outcomes import stage_report
        sessions=panel()
        row=sessions[1]['dialogue']['current'][0]
        row.update(chatFailure='deadline',recovery=dict(text='fixture'))
        row['route']['planStages']=[dict(accepted=False,budget=5500,ms=6001)]
        calls=stage_report(sessions)['current']['calls']
        self.assertEqual((calls['plan_deadline'],calls['failure_deadline'],calls['recovered_deadline']),(1,1,1))
        row['chatFailure']='native error must not appear'
        with self.assertRaises(ValueError):
            stage_report(sessions)
        row.pop('recovery')
        row['chatFailure']='deadline'
        with self.assertRaises(ValueError):
            stage_report(sessions)
