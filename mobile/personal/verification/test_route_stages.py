import unittest
from verification.route_review import service_stages
from verification.route_report import comparison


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

    def test_early_failure_survives_without_credentials_or_speech(self):
        failed = dict(self.attempt, service='openrouter', access='unavailable', cost='unknown',
                      request=None, firstContent=None, parsed=None, accepted=None, caption=None,
                      playback=None, stop='access')
        rejected = dict(self.attempt, accepted=None, caption=None, playback=None, stop='method')
        first, second = service_stages([failed, rejected])
        self.assertEqual(first['stop'], {'access': 1})
        self.assertEqual(second['stages']['parsed'], 1)
        self.assertEqual(second['stages']['accepted'], 0)

    def test_rejects_identifiers_and_impossible_observations(self):
        for changes in [dict(prompt='private'), dict(access='declined'), dict(stop='safety'),
                        dict(parsed=880), dict(heard=1000), dict(accepted=None),
                        dict(listener='heard'), dict(cost='subscribed'), dict(playback=True)]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                service_stages([dict(self.attempt, **changes)])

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
