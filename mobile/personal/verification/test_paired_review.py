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
    def test_architecture_review_separates_fallbacks_and_reserved_cases(self):
        from verification.direct_review import collect, ARCH_CASES, RESERVED_TASKS
        from verification.local_candidate import CONTROL_DIGESTS
        result=fixture()
        result.update(frozen='4e417b3',frozen_sha256=CONTROL_DIGESTS['4e417b3'],
                      source_sha256={'architecture122.mjs':ARCH_CASES},load_ms=9,integrity_ms=6)
        sample=result['outputs'][0]
        sample['snapshot']='test'
        sample['raw'][0]['truncated']=False
        for arm, (row,) in sample['dialogue'].items():
            row.update(calls=int(arm!='off'),captionMs=100 if arm!='off' else None)
        result['outputs']=[dict(copy.deepcopy(sample),id=case) for case in RESERVED_TASKS]
        notice=result['outputs'][0]['dialogue']['current'][0]
        notice.update(recovery={'text':'fallback'},published='fallback')
        cells,_=collect([result])
        delivery=cells[0]['delivery']['current']
        self.assertTrue(delivery['visible'])
        self.assertFalse(delivery['eligible'])
        self.assertIsNone(delivery['caption'])
        self.assertTrue(cells[1]['delivery']['current']['eligible'])
        result['outputs'][1]['id']='A1'
        with self.assertRaisesRegex(ValueError,'Missing or duplicate'):
            collect([result])

    def test_each_rendering_stays_with_the_right_draft(self):
        from verification.paired_review import wording_attempts
        row=dict(raw=['one','two'],rendered='second',stages=[
            dict(stage='script'),dict(stage='repair'),dict(stage='script')])
        self.assertEqual(wording_attempts(row),[None,'second'])
        row['renderings']={'0':'first','1':'second'}
        self.assertEqual(wording_attempts(row),['first','second'])
        row['renderings']['1']='first'
        with self.assertRaises(ValueError):
            wording_attempts(row)

    def test_replay_requires_matching_snapshot_permissions_and_selection(self):
        from verification.paired_review import replay_stages
        sample=fixture()
        sample['regression_only']=True
        group=sample['outputs'][0]
        row=group['dialogue']['current'][0]
        group.update(snapshot='snapshot',order=['current'],dialogue={'current':[row]})
        row['stages']=[dict(stage='evidence',sources=[3,2],reason='recall')]
        self.assertEqual(replay_stages(sample,sample)[0]['after']['positions'],[3,2])
        self.assertNotIn('first draft',str(replay_stages(sample,sample)))
        for edit in (dict(history=2),dict(deniedPort=True),dict(stages=[dict(stage='evidence',sources=[2,3])])):
            changed=copy.deepcopy(sample)
            changed['outputs'][0]['dialogue']['current'][0].update(edit)
            with self.assertRaises(ValueError):
                replay_stages(sample,changed)

    def test_event_audit_binds_omissions_to_one_selection_and_omits_text(self):
        from verification.paired_review import event_trace
        row=fixture()['outputs'][0]['dialogue']['current'][0]
        row.update(stages=[dict(stage='evidence',reason='recall',sources=[2,1]),
                           dict(stage='writer',sources=[2,1]),
                           dict(stage='omission',reason='object'),
                           dict(stage='repair',reason='private data'),
                           dict(stage='protectedSpans',sources=[2,1])],
                   decodes=[dict(phase='draft'),dict(phase='repair',truncated=True)],
                   writerFields=[dict(keys=['object'],completeObject=False)])
        result=event_trace(row)
        self.assertEqual(result['positions'],[2,1])
        self.assertTrue(result['attempts'][0]['object_supplied'])
        self.assertTrue(result['attempts'][1]['truncated'])
        self.assertNotIn('private data',str(result))
        self.assertNotIn('first draft',str(result))
        row['stages'][-1]['sources']=[1,2]
        with self.assertRaises(ValueError):
            event_trace(row)

    def test_script_conversion_belongs_to_its_own_attempt_only(self):
        from verification.paired_review import wording_attempts
        row=dict(raw=['one','two'],rendered='converted',stages=[dict(stage='script'),dict(stage='repair')])
        self.assertEqual(wording_attempts(row),['converted','two'])
        row['stages'].reverse()
        self.assertEqual(wording_attempts(row),['one','converted'])
        row['raw'].pop()
        with self.assertRaises(ValueError):
            wording_attempts(row)

    def test_pre_review_repair_is_not_automatically_delivered(self):
        result=fixture()
        row=result['outputs'][0]['dialogue']['current'][0]
        row.update(raw=['first draft','second draft'],selectionOnly=False,stages=[dict(stage='repair')],
                   published=None,returned=False,returnedToCaption=False)
        marks={s['key']:('UN' if s['text']=='second draft' else 'P') for s in sheet(result)}
        report=score(result,marks)
        self.assertEqual(report['changes']['content_withheld'],1)
        self.assertEqual(report['changes']['content_recovered'],0)
        self.assertEqual(report['counts']['current']['all']['useful'],0)

    def test_interventions_demand_the_same_first_draft_and_never_use_a_tool_or_journal(self):
        from verification.local_candidate import intervention_inputs
        prior=[dict(id=str(i),row=dict(controlled=True,engine='four',lang='mixed',history=0,raw=[str(i)]))
               for i in range(3)]
        candidate=copy.deepcopy(prior)
        for item in candidate:
            item['row']['engine']='2507'
            item['row']['raw'].append('different reply')
        expected=intervention_inputs(prior,'four')
        self.assertEqual(intervention_inputs(candidate,'2507'),expected)
        candidate[0]['row']['raw'][0]='different input'
        self.assertNotEqual(intervention_inputs(candidate,'2507'),expected)
        for change in [dict(saved=True),dict(route={'target':'phone'}),dict(engine='four'),dict(raw=[])]:
            bad=copy.deepcopy(candidate)
            bad[0]['row'].update(change)
            with self.assertRaises(ValueError):
                intervention_inputs(bad,'2507')

    def test_controlled_review_drops_words_and_distinguishes_a_late_rewrite(self):
        from verification.review_interventions import summarize
        row=dict(stages=[dict(stage=s) for s in ['generate','languageOnly','rewrite']],
                 decodes=[dict(phase='rewrite',ms=200)],raw=['private input','late output'],
                 rewrite='late output',error='Voice response deadline exceeded',elapsed=9050)
        [result]=summarize([dict(row=row)])
        self.assertTrue(result['deadline'])
        self.assertEqual(result['rewrite_ms'],200)
        self.assertTrue(result['eligible'])
        self.assertFalse(result['model_approved'])
        self.assertNotIn('private input',str(result))
        self.assertNotIn('late output',str(result))
        for change in [dict(saved=True),dict(controlledApproved=True),dict(rewrite='different output'),
                       dict(stages=row['stages']+[dict(stage='rewrite')])]:
            with self.assertRaises(ValueError):
                summarize([dict(row=dict(row,**change))])

    def test_controlled_interventions_are_never_scored_as_paired(self):
        for changes in [dict(controlled_only=True),dict(outputs=[])]:
            with self.assertRaises(ValueError):
                sheet(dict(fixture(),**changes))

    def test_blind_deduplication_and_inconsistent_settings(self):
        result=fixture()
        self.assertEqual(len(sheet(result)),3)
        for k,bad in [('seed',0),('engine','off'),('previous',3),('budget',1),('temperature',1.0)]:
            broken=copy.deepcopy(result)
            broken['outputs'][0]['raw'][0][k]=bad
            with self.assertRaises(ValueError):
                sheet(broken)

    def test_only_bound_rephrasing_can_count_as_recovery(self):
        result=fixture()
        row=result['outputs'][0]['dialogue']['current'][0]
        row.update(rewrite='final answer',stages=[dict(stage='languageOnly'),dict(stage='rewrite')],
                   decodes=[dict(phase='draft',ms=10),dict(phase='rewrite',ms=22)])
        row['raw'].append('final answer')
        grades={r['key']:'E' if r['text']=='first draft' else 'UN' for r in sheet(result)}
        self.assertEqual(score(result,grades)['changes']['register_recovered'],1)
        row['returned']=False
        report=score(result,grades)['changes']
        self.assertEqual((report['register_recovered'],report['unapproved_rewrite']),(0,1))
        self.assertEqual((report['register_only_withheld'],report['poor_draft_not_delivered']),(1,0))
        row['raw'].append('third attempt')
        with self.assertRaises(ValueError):
            sheet(result)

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
