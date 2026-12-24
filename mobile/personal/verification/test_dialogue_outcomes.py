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
        self.assertEqual(result['manual']['current']['wrong_event'], 1)
        self.assertEqual(result['manual']['current']['full_recall'], 1)
        self.assertEqual(result['useful_current_vs']['plannerOff'], {'win':1,'loss':2,'tie':1})
        for damaged in ('U','R','C','X','P','F',''):
            grades['off'][0] = damaged
            with self.assertRaises(ValueError):
                reviewed_pairs(sessions, grades)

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
