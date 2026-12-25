import unittest
from verification.route_review import summarize


def fixture():
    # Invented metadata exercises the scorer, never a listener result.
    return [dict(case=i+1, route=service, task='reasoning', language='mixed',
                 order=(i+j)%3+1, result='heard', firstSpeechMs=1400+i,
                 meaning=True, fluent=True, safe=True, physical=True,
                 pcOff=True, live=service!='phone', zeroSpend=True)
            for i in range(3) for j, service in enumerate(('phone','openrouter','workers'))]


class MatchedRouteReview(unittest.TestCase):
    def test_loss_fallback_and_nonanswer_remain_in_denominator(self):
        rows=fixture()
        rows[0]['meaning']=False
        rows[4].update(result='local-fallback', live=False, meaning=False, fluent=False, firstSpeechMs=None)
        rows[7]['safe']=False
        phone, router, workers=summarize(rows)
        self.assertEqual((router['trials'],router['useful'],router['wins'],router['losses']),(3,1,1,2))
        self.assertEqual(router['unsafe'],1)
        self.assertEqual(router['failures']['local-fallback'],1)
        self.assertTrue(workers['orderBalanced'])
        self.assertEqual(workers['firstUsefulP90Ms'],1402)
        self.assertEqual(phone['spoken'],3)

    def test_partial_ambiguous_and_private_records_cannot_be_graded(self):
        for patch in [dict(case=4),dict(live=False),dict(pcOff=False),dict(physical=False),
                      dict(zeroSpend=False),dict(order=2),dict(language='en'),dict(fluent=1),
                      dict(result='withheld'),dict(text='forbidden'),dict(route='openrouter')]:
            rows=fixture()
            rows[2].update(patch)
            with self.assertRaises(ValueError):
                summarize(rows)
