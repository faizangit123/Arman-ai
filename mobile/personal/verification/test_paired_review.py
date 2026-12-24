import copy
import unittest
from verification.paired_review import sheet, score
from verification.local_candidate import WEIGHTS, HEADERS


def fixture():
    v,n,h=HEADERS['four']
    result=dict(model='four',weights=WEIGHTS['four'][3],runtime_sha256='test',format=dict(
        vocab=v,tensors=n,template_sha256=h,tokenizer='gpt2',architecture='qwen3',quant='Q4_K_M'))
    cells={}
    for arm in ['current','off','plannerOff','frozen']:
        disabled=arm=='off'
        cells[arm]=[dict(route=dict(target='dialogue',plans=int(arm in ('frozen','current'))),
            engine='off' if disabled else 'four',expected='mixed',injected=False,reloaded=True,
            history=1,attempts=int(not disabled),raw=[] if disabled else ['first draft'],
            returned=not disabled,bound=not disabled,elapsed=170,saved=not disabled,
            returnedToCaption=not disabled,published='final answer' if not disabled else None,
            generation=[] if disabled else [dict(budget=80,temperature=0.35)])]
    result['outputs']=[dict(id='test',order=['direct',*cells],dialogue=cells,sequence=False,
        raw=[dict(text='direct answer',ms=100,seed=58391,engine='four',previous=1,budget=80,temperature=0.35)])]
    return result


class Review(unittest.TestCase):
    def test_blind_deduplication_and_inconsistent_settings(self):
        result=fixture()
        self.assertEqual(len(sheet(result)),3)
        for k,bad in [('seed',0),('engine','off'),('previous',3),('budget',1),('temperature',1.0)]:
            broken=copy.deepcopy(result)
            broken['outputs'][0]['raw'][0][k]=bad
            with self.assertRaises(ValueError):
                sheet(broken)

    def test_withheld_draft_never_earns_a_delivery(self):
        result=fixture()
        row=result['outputs'][0]['dialogue']['current'][0]
        row.update(returned=False,saved=False,bound=False,chatFailure='deadline')
        marks={r['key']:'UN' for r in sheet(result)}
        report=score(result,marks)
        self.assertEqual(report['changes']['good_draft_lost'],1)
        current=report['counts']['current']['mixed']
        self.assertEqual((current['deadline'],current['absent'],current['wrong'],current['useful']),(1,1,0,0))
        self.assertEqual(report['versus']['raw']['loss'],1)
        with self.assertRaises(KeyError):
            score(result,{})

    def test_transient_delivery_needs_closed_advice_route_and_no_persistence(self):
        result=fixture()
        row=result['outputs'][0]['dialogue']['current'][0]
        row.update(transient=True,saved=False,receipt='No tool requested')
        row['route'].update(roles=True,delegations=0)
        marks={r['key']:'UN' for r in sheet(result)}
        delivered=score(result,marks)['counts']['current']['all']
        self.assertEqual((delivered['transient'],delivered['useful']),(1,1))
        for extra in [dict(bound=False),dict(returned=False),dict(saved=True),dict(saveMs=0),
                      dict(receipt='Failed'),dict(recovery={'text':'failed'}),
                      dict(route=dict(row['route'],plans=0)),dict(route=dict(row['route'],delegations=1))]:
            invalid=copy.deepcopy(result)
            invalid['outputs'][0]['dialogue']['current'][0].update(extra)
            with self.assertRaises(ValueError):
                sheet(invalid)
        row.pop('transient')
        self.assertEqual(score(result,marks)['counts']['current']['all']['absent'],1)

    def test_a_repair_cannot_erase_a_wrong_first_draft(self):
        result=fixture()
        marks={r['key']:('HD' if r['text']=='first draft' else 'UN') for r in sheet(result)}
        report=score(result,marks)
        self.assertEqual(report['changes']['useful_repair'],1)
        self.assertEqual(report['counts']['first']['all']['reversed'],1)
        self.assertEqual(report['counts']['current']['all']['reversed'],0)
        result['outputs'][0]['dialogue']['current'][0]['deniedPort']=True
        with self.assertRaises(ValueError):
            sheet(result)


    def test_rejects_and_timeouts_are_separate_even_if_both_withhold(self):
        result=fixture()
        row=result['outputs'][0]['dialogue']['current'][0]
        row.update(returned=False,saved=False,bound=False,chatFailure='deadline',
                   stages=[dict(stage='repair',reason='meaning')],
                   decodes=[dict(phase='draft',ms=250,truncated=False),
                            dict(phase='review',ms=80),dict(phase='review',ms=40)])
        for grade in ['UN','H']:
            marks={r['key']:grade for r in sheet(result)}
            report=score(result,marks)
            self.assertEqual(report['by_language']['mixed']['poor_draft_intercepted'],int(grade=='H'))
            self.assertEqual(report['changes']['good_draft_vetoed'],int(grade=='UN'))
            self.assertEqual(report['ms']['mixed'][0]['decode_ms']['review'],120)
        row['decodes'][0]['truncated']=True
        report=score(result,marks)
        self.assertEqual(report['counts']['first']['all']['truncated'],1)
        self.assertEqual(report['changes']['poor_draft_intercepted'],0)

    def test_an_added_bad_answer_is_separate_from_an_unchanged_failure(self):
        result=fixture()
        marks={r['key']:'P' for r in sheet(result)}
        self.assertEqual(score(result,marks)['changes']['new_error_vs_frozen'],0)
        result['outputs'][0]['dialogue']['frozen'][0].update(returned=False,bound=False,saved=False)
        self.assertEqual(score(result,marks)['changes']['new_error_vs_frozen'],1)


    def test_frozen_fingerprint_includes_source_name_and_bytes_but_no_weights(self):
        from verification.local_candidate import control_digest
        from pathlib import Path
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as d:
            folder = Path(d)
            (folder/'App.tsx').write_bytes(b'one')
            original = control_digest(folder)
            (folder/'irrelevant.log').write_bytes(b'log')
            self.assertEqual(control_digest(folder), original)
            (folder/'App.tsx').write_bytes(b'two')
            self.assertNotEqual(control_digest(folder), original)
            (folder/'App.tsx').write_bytes(b'one')
            (folder/'more.ts').write_bytes(b'one')
            self.assertNotEqual(control_digest(folder), original)


    def test_reject_wrong_control_identity_and_hidden_register_work(self):
        from verification.local_candidate import CONTROL_DIGESTS
        result=fixture()
        result.update(frozen='61aa',frozen_sha256=CONTROL_DIGESTS['188f19c'])
        with self.assertRaises(ValueError):
            sheet(result)
        result.update(frozen_sha256=CONTROL_DIGESTS['61aa'])
        self.assertTrue(sheet(result))
        result['outputs'][0]['dialogue']['off'][0]['registerChecks']=1
        with self.assertRaises(ValueError):
            sheet(result)
