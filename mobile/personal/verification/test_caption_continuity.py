import unittest
from verification.panel_evidence import caption_continuity


class CaptionContinuity(unittest.TestCase):
    def collect(self, prefix='Pehle foreground', saved=None, token='a', extra=()):
        question = 'Market ki sketch mein depth kaise dikhaun?'
        answer = 'Pehle foreground mein ek bada stall banaiye.'
        compact = ['Minimize assistant', 'Expand assistant window', question, 'Arman']
        frames = iter([(1, 'a', compact+[prefix]), (1, token, ['Conversation history', question, 'Arman', answer]),
                       (1, 'b', compact+[saved or answer]+list(extra))])
        return caption_continuity(lambda: next(frames), lambda _: None, 'mixed')

    def test_visible_evidence_is_redacted_and_never_concludes_audibility(self):
        result = self.collect()
        self.assertTrue(result['visible_prefix'])
        self.assertEqual(result['synchronized_audio'], 'unverified')
        self.assertNotIn('foreground', str(result))

    def test_no_match_after_replacement_duplicate_partial_or_changed_window(self):
        for options in [{'prefix':'Pehle fore'}, {'saved':'Changed'}, {'token':'c'},
                        {'prefix':'Pehle foreground mein ek bada stall banaiye.'},
                        {'extra':['Partial result']}, {'extra':['Arman']}]:
            self.assertIsNone(self.collect(**options))


class InterruptionContinuity(unittest.TestCase):
    def inspect(self, stale=False, pid=10, window='a', duplicate=False, final='It is 11:23:14.'):
        from verification.panel_evidence import interruption_continuity
        controls = ['Minimize assistant', 'Expand assistant window']
        start = ['How can a beginner make a kite from paper?', 'Arman', 'Fold a square']
        question = ['What time is it?', 'Arman']
        new = question+['It is 11:23:14.']
        frames = iter([(10, 'a', controls+start),
                       (pid, 'a', controls+start+new+(['Fold a square now'] if stale else [])),
                       (10, window, ['Conversation history']+start+(new if duplicate else [])+question+[final])])
        return interruption_continuity(lambda: next(frames), lambda _: None, 'en')

    def test_interrupted_observation_never_records_text_time_or_implies_audio(self):
        report = self.inspect()
        self.assertTrue(report['replacement_visible'])
        self.assertEqual(report['speech'], 'unverified')
        self.assertNotIn('Fold', str(report))
        self.assertNotIn('11:23', str(report))

    def test_late_output_and_replacement_must_not_count_as_stable(self):
        for values in [dict(stale=True), dict(duplicate=True), dict(pid=11), dict(window='b'),
                       dict(final='It is 11:23:18.'),dict(final='No result')]:
            self.assertIsNone(self.inspect(**values))
