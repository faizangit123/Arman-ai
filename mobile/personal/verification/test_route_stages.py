import unittest
from verification.route_review import service_stages
from verification.route_report import comparison, binding_summary, supplied_summary


class Stages(unittest.TestCase):
    def setUp(self):
        self.attempt = dict(service='workers', language='mixed', task='reasoning',
                            access='authorized', cost='free-eligible', listener='unobserved',
                            request=9, firstContent=300, parsed=340, accepted=710, caption=830,
                            playback=980, heard=None, stop='none')

    def test_callback_is_not_a_listener_or_a_reported_cost(self):
        report, = service_stages([self.attempt, dict(self.attempt, listener='heard', heard=1020)])
        self.assertEqual(report['stages']['heard'], 1)
        self.assertEqual(report['stages']['playback'], 2)
        self.assertEqual(report['cost'], {'free-eligible': 2})
        self.assertNotIn('grade', report)

    def test_caption_can_follow_playback_and_listener_observations_are_independent(self):
        later = dict(self.attempt, caption=1150, listener="heard", heard=1010)
        muted = dict(self.attempt, playback=None)
        report, = service_stages([self.attempt, later, muted])
        self.assertEqual(report["captionMinusPlaybackMs"], dict(count=2, minimum=-150, maximum=170))
        self.assertEqual(report["requestToHeardMs"], dict(count=1, minimum=1001, maximum=1001))
        self.assertEqual(report["reviewMs"]["count"], 3)
        with self.assertRaises(ValueError):
            service_stages([dict(later, caption=600)])

    def test_early_failure_survives_without_credentials_or_speech(self):
        failed = dict(self.attempt, service='openrouter', access='unavailable', cost='unknown',
                      request=None, firstContent=None, parsed=None, accepted=None, caption=None,
                      playback=None, stop='access')
        rejected = dict(self.attempt, accepted=None, caption=None, playback=None, stop='method')
        first, second = service_stages([failed, rejected])
        self.assertEqual(first['stop'], {'access': 1})
        self.assertEqual(second['stages']['parsed'], 1)
        self.assertEqual(second['stages']['accepted'], 0)

    def test_relevance_stops_are_not_caption_or_playback_observations(self):
        reasons = ['off-topic', 'partial', 'contradicted', 'incoherent', 'wrong-language', 'uncertain']
        rows = [dict(self.attempt, stop=r, accepted=None, caption=None, playback=None) for r in reasons]
        report, = service_stages(rows)
        self.assertEqual(report['stages']['accepted'], 0)
        self.assertEqual(report['stop'], dict.fromkeys(reasons, 1))
        for r in reasons:
            with self.assertRaises(ValueError):
                service_stages([dict(self.attempt, stop=r)])

    def test_rejects_identifiers_and_impossible_observations(self):
        for changes in [dict(prompt='private'), dict(access='declined'), dict(stop='safety'),
                        dict(parsed=880), dict(heard=1000), dict(accepted=None),
                        dict(listener='heard'), dict(cost='subscribed'), dict(playback=True)]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                service_stages([dict(self.attempt, **changes)])

    def test_isolated_binding_summary_never_exports_text_or_listener_evidence(self):
        initial = dict(index=5, lang="hi", follow=False, accepted=True, draft="example",
                       delivered="example", stage="accepted", ms=2200)
        next_turn = dict(index=5, lang="hi", follow=True, accepted=False, draft="example",
                         stage="untrusted text", ms=40)
        observed = binding_summary([initial, next_turn])
        self.assertEqual(observed["hi_initial"]["returned"], 1)
        self.assertEqual(observed["hi_correction"]["returned"], 0)
        self.assertEqual(observed["hi_correction"]["stop_unknown"], 1)
        for value in ("example", "untrusted text", "heard", "useful"):
            self.assertNotIn(value, str(observed))
        for rows in ([next_turn], [initial, dict(next_turn, lang="mixed")], [initial, initial],
                     [dict(initial, delivered=None)], [dict(initial, accepted=False)],
                     [initial, dict(next_turn, delivered="example")]):
            with self.assertRaises(ValueError):
                binding_summary(rows)

    def test_supplied_controls_do_not_count_missing_verdicts_as_correct(self):
        rows = [dict(lang=lang, index=i, ms=625, reference="private",
                     returned=i in (0, 2), review=("accepted" if i in (0, 2) else
                                                  "incomplete" if i == 3 else "off-topic"))
                for lang in ("hi", "mixed", "en") for i in range(4)]
        report = supplied_summary(rows)
        self.assertNotIn("private", str(report))
        self.assertEqual(report["hi"]["kept"], 1)
        self.assertEqual(report["mixed"]["falseAccept"], 1)
        self.assertEqual(report["en"]["withheld"], 2)
        self.assertEqual(report["en"]["negativeVerdicts"], 1)
        self.assertEqual(report["en"]["incomplete"], 1)
        for invalid in (rows[:-1], rows + rows[:1], [dict(rows[0], returned=False), *rows[1:]]):
            with self.assertRaises(ValueError):
                supplied_summary(invalid)

    def test_host_comparison_requires_pairs_and_tracks_regressions(self):
        good = dict(index=1, language='mixed', expected=True, before=True, accepted=False, stage='deadline')
        bad = dict(good, expected=False, stage='method')
        report = comparison([good, bad])
        self.assertEqual(report['accepted']['permitted_regressed'], 1)
        self.assertEqual(report['accepted']['conflict_recovered'], 1)
        self.assertEqual(report['withheld']['permitted_deadline'], 1)
        measured = dict(good, late=True, failed=False, workerMs=7312)
        self.assertEqual(comparison([measured, bad])["isolatedWorker"]["late"], 1)
        for rows in ([good], [good, good], [dict(good, accepted=None), bad],
                     [dict(good, panel="fresh-scope"), bad], [dict(measured, accepted=True), bad]):
            with self.assertRaises(ValueError):
                comparison(rows)
