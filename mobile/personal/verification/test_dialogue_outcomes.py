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
