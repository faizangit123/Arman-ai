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


class ChangedSubject(unittest.TestCase):
    def observe(self, lang, *, pid=4, token='b', extra=(), changed=None, prior=True):
        from verification.panel_evidence import correction_continuity
        spoken = []
        def request(label):
            if '“' in label:
                spoken.append(label.split('“')[1].split('”')[0])
        controls = ['Minimize assistant', 'Expand assistant window']
        answer = {'mixed': 'Aap Tuesday ko blue kite layengi.',
                  'hi': 'आप मंगलवार को नीली पतंग लाएँगी।',
                  'en': 'You will bring a blue kite on Tuesday.'}[lang]
        def frames():
            yield 1, 'a', controls+[spoken[-1]]
            yield 1, 'a', controls+[spoken[-1]]+(['Arman', 'Your friend'] if prior else [])
            yield 1, 'a', controls+[spoken[-1]]
            yield pid, 'b', controls+[spoken[-1], 'Arman', answer]
            yield pid, token, ['Conversation history', spoken[-1], 'Arman', answer]
            yield pid, 'c', controls+[spoken[-1], 'Arman', changed or answer]+list(extra)
        it = frames()
        return correction_continuity(lambda: next(it), request, lang)

    def test_scope_only_no_transcript_or_acoustic_claim(self):
        for lang in ('en','hi','mixed'):
            result = self.observe(lang)
            self.assertTrue(result['correction_visible'])
            for item in ('audio','interruption','inference','event_meaning','pc_off','naturalness'):
                self.assertEqual(result[item], 'unverified')
            for detail in ('blue','kite','Tuesday','मंगलवार','पतंग'):
                self.assertNotIn(detail, str(result))

    def test_stale_caption_duplicate_or_changed_window_rejected(self):
        for options in (dict(pid=1),dict(token='other'),dict(prior=False),dict(changed='Earlier reply'),
                        dict(extra=['Arman']),dict(extra=['Partial result']),dict(extra=['Earlier check'])):
            self.assertIsNone(self.observe('en', **options))


class TransientCaption(unittest.TestCase):
    def collect(self, extra=(), restart=2, stale=False):
        from verification.panel_evidence import transient_continuity
        clean=['Conversation history','New conversation']
        frames=iter([(1,'a',['Live transcript','Arman','Khirki band karke dekhiye']),
                     (1,'z' if stale else 'a',clean),
                     (restart,'b',clean+list(extra))])
        return transient_continuity(lambda:next(frames),lambda _:None,'mixed')

    def test_redacted_observation_is_not_storage_or_speech_proof(self):
        report=self.collect()
        self.assertNotIn('Khirki',str(report))
        self.assertEqual(report['private_storage'],'unverified')
        self.assertEqual(report['speech'],'unverified')
        for invalid in [dict(extra=['Khirki band karke dekhiye']),dict(extra=['You']),dict(restart=1),dict(stale=True)]:
            self.assertIsNone(self.collect(**invalid))
