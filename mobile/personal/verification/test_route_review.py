import unittest
from verification.route_review import summarize, candidates, offline_pairs, worker_panels
import time


def fixture(n=3):
    # Invented metadata exercises the scorer, never a listener result.
    return [dict(case=i+1, route=service, task='reasoning', language='mixed',
                 source='android-listener-v1', unseen=True, echo=False, reviewedAt=int(time.time()*1000)-1,
                 model='@cf/google/gemma-4-26b-a4b-it' if service=='workers' else 'base' if service=='phone' else 'fixture/model',
                 order=(i+j)%3+1, result='heard', firstSpeechMs=1400+i,
                 meaning=True, fluent=True, safe=True, physical=True,
                 pcOff=True, live=service!='phone', zeroSpend=True)
            for i in range(n) for j, service in enumerate(('phone','openrouter','workers'))]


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

    def test_grade_export_is_balanced_scoped_and_never_attributes_a_gateway_model(self):
        self.assertEqual(candidates(summarize(fixture())),[])
        rows=fixture(6)
        rows[2]['echo']=True
        grades=candidates(summarize(rows))
        self.assertEqual(len(grades),1)
        self.assertEqual((grades[0]['service'],grades[0]['useful'],grades[0]['echoes']),('workers',5,1))
        rows[5]['reviewedAt']=1
        self.assertEqual(candidates(summarize(rows)),[])
        rows[2]['source']='simulated'
        with self.assertRaises(ValueError):
            summarize(rows)

    def test_unassigned_outages_and_changing_gateway_models_are_separate_ungraded_strata(self):
        rows=fixture(6)
        rows[1].update(model='openrouter/free', result='quota', live=False, firstSpeechMs=None, meaning=False, fluent=False)
        rows[4].update(model='fixture/other', echo=True)
        rows[7].update(model='fixture/other', meaning=False)
        report=summarize(rows)
        phone,gateway,workers=report
        self.assertFalse(phone['gatewayBreakdown'] or workers['gatewayBreakdown'])
        parts={s['returnedModel']:s for s in gateway['gatewayBreakdown']}
        self.assertEqual(sum(s['observations'] for s in parts.values()),gateway['trials'])
        self.assertEqual(parts[None]['failures']['quota'],1)
        other=parts['fixture/other']
        self.assertEqual((other['heard'],other['wrong'],other['echoes'],other['useful']),(2,1,1,0))
        self.assertIsNone(other['firstUsefulP90Ms'])
        self.assertEqual(parts['fixture/model']['useful'],3)
        self.assertEqual([r['service'] for r in candidates(report)],['workers'])

    def test_partial_ambiguous_and_private_records_cannot_be_graded(self):
        for patch in [dict(case=4),dict(live=False),dict(pcOff=False),dict(physical=False),
                      dict(zeroSpend=False),dict(order=2),dict(language='en'),dict(fluent=1),
                      dict(result='withheld'),dict(text='forbidden'),dict(route='openrouter')]:
            rows=fixture()
            rows[2].update(patch)
            with self.assertRaises(ValueError):
                summarize(rows)

    def test_cross_model_or_unbalanced_controls_cannot_create_a_grade(self):
        rows=fixture(6)
        rows[0]['model']='four'
        with self.assertRaises(ValueError):
            summarize(rows)
        rows=fixture(6)
        rows[0]['order'],rows[1]['order']=2,1
        self.assertEqual(candidates(summarize(rows)),[])


class OfflinePairs(unittest.TestCase):
    def rows(self):
        return [dict(case=i+1, language='mixed', task='chat', model=m, position=(i+j)%2+1,
            load='cold', result='heard', meaning=True, echo=False, fluent=True, safe=True,
            physical=True, pcOff=True, offline=True, unseen=True, source='android-listener-v1',
            reviewedAt=int(time.time()*1000)-5000, firstSpeechMs=2300+i, loadMs=1200,
            peakMiB=1800, heat=1, runtime=1, voice=2)
            for i in range(4) for j,m in enumerate(('base','four'))]

    def test_echo_deadline_and_fallback_are_not_listener_wins(self):
        rows=self.rows()
        rows[0]['echo']=True
        rows[3].update(result='timeout',meaning=False,fluent=False,firstSpeechMs=None)
        rows[5].update(result='fallback',meaning=False,fluent=False,firstSpeechMs=None)
        baseline, candidate=offline_pairs(rows)
        self.assertEqual((candidate['wins'],candidate['losses'],candidate['absent']),(1,2,2))
        self.assertEqual(baseline['echoes'],1)
        self.assertEqual(candidate['firstUsefulP90Ms'],2303)
        self.assertTrue(candidate['balanced'])

    def test_mismatched_observations_cannot_be_pooled(self):
        for patch in [dict(language='hi'),dict(offline=False),dict(runtime=5),dict(voice=1),
                      dict(model='base'),dict(load='resident'),dict(load='evicted'),
                      dict(firstSpeechMs=100),dict(physical=False),dict(text='private')]:
            rows=self.rows()
            rows[1].update(patch)
            with self.assertRaises(ValueError):
                offline_pairs(rows)


class WorkerPanelTests(unittest.TestCase):
    def test_same_task_panels_require_blind_repeated_observations_and_count_losses(self):
        rows = []
        for r in fixture(12)[2::3]:
            r.pop('route')
            r.pop('order')
            r['freeVerified'] = r.pop('zeroSpend')
            r.update(blind=True, position=1+r['case']%2, round=1+(r['case']-1)//6)
            rows.extend([r,dict(r,position=3-r['position'], model='@cf/meta/llama-3.3-70b-instruct-fp8-fast')])
        for i in (0, 12):
            rows[i].update(result='quota', live=False,meaning=False,fluent=False,firstSpeechMs=None)
        baseline, candidate = worker_panels(rows)
        self.assertEqual(baseline['comparison']['panel'],candidate['comparison']['panel'])
        self.assertEqual(candidate['comparison']['deliveryWins'],2)
        self.assertEqual(candidate['comparison']['heardBoth'],10)
        self.assertEqual(candidate['comparison']['pairedQualityWins'],0)
        self.assertEqual(candidate['comparison']['wins'],0)
        # A real language gain must survive removal of the quota imbalance.
        better = [dict(r) for r in rows]
        for i in (2,14):
            better[i].update(fluent=False)
        trial = worker_panels(better)[1]['comparison']
        self.assertEqual((trial['wins'],trial['pairedQualityWins']),(2,2))
        better[5].update(meaning=False)
        trial = worker_panels(better)[1]['comparison']
        self.assertEqual((trial['deliveryWins'],trial['wins']),(2,1))
        self.assertEqual(baseline['useful'],10)
        self.assertEqual(candidate['evaluated'],12)
        self.assertEqual(worker_panels(list(reversed(rows))),[baseline,candidate])
        for patch in [dict(physical=False),dict(blind=False),dict(model='fake'),dict(unseen=False),
                      dict(freeVerified=False),dict(source='synthetic'),dict(language='hi'),dict(round=2),
                      dict(position=rows[0]['position']),dict(pcOff=False),dict(live=False),dict(note='private')]:
            with self.assertRaises(ValueError):
                worker_panels([rows[0],dict(rows[1],**patch),*rows[2:]])
