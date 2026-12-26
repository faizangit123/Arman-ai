import unittest


class PublicEnginePanel(unittest.TestCase):
    def test_measured_service_must_agree_with_grant(self):
        label='Last online request · Received · @cf/google/gemma-4-26b-a4b-it · 1350 ms · Free eligibility only · 82 in / 23 out tokens'
        for title in ('Cloudflare only','Cloudflare review','Automatic switching'):
            selected=title+' · Selected'
            result=online_panel([selected,label])
            self.assertEqual(result['provider'],'workers')
            self.assertEqual(result['billing'],'unverified')
            self.assertEqual(result['observed'],'Free eligibility only')
            self.assertEqual(result['delivery'],'unverified')
            self.assertIsNone(online_panel([selected,label.replace('@cf/google','@cf/other')]))
        self.assertIsNone(online_panel(['Review each turn · Selected',label]))
        self.assertIsNone(online_panel(['Cloudflare only · Selected',label.replace('@cf/google','synthetic')]))

    def test_route_and_usage_visible_do_not_establish_delivery(self):
        selected='Automatic · Free online AI · Selected'
        label='Last online request · Received · synthetic/model:free · 1324 ms · Reported $0 · 24 in / 15 out tokens'
        row=online_panel(['untrusted unrelated label',selected,label])
        self.assertEqual(row['output_tokens'],15)
        self.assertEqual(row['delivery'],'unverified')
        for labels in [[label],[selected,label,label],[selected,label.replace('$0','$1')],
                       [selected,label.replace('synthetic','sk-test')],[selected,label+' extra']]:
            self.assertIsNone(online_panel(labels))
        status='Last online request · Rate limited · Using phone · 111 ms'
        self.assertEqual(online_panel([selected,status])['observed'],'throttled')
        self.assertIsNone(online_panel([selected,'Last online request · Checking reply']))
from verification.engine_evidence import online_stages, online_panel, EnginePanel, ListeningPanel, inspect_panel, startup_samples
from verification.test_plan_evidence import CARD
from verification.plan_evidence import PlanCard


class TestModelPanel(unittest.TestCase):
    def test_native_loader_must_match_every_model_pin_before_package_review(self):
        from verify_review_editions import optional_catalogue
        from pathlib import Path
        directory=Path(__file__).resolve().parents[1]
        policy=(directory/'adaptive.ts').read_text(encoding='utf8')
        native=(directory/'android/app/src/main/java/ai/arman/personal/PhoneModels.kt').read_text(encoding='utf8')
        pins=optional_catalogue(policy,native)
        self.assertIn('four',pins)
        self.assertIn('eight',pins)
        for value in pins['eight']:
            with self.assertRaises(AssertionError):
                optional_catalogue(policy,native.replace(value,'other'))

    def test_pending_listening_check_is_only_callback_evidence(self):
        labels = [
            "Mode · Automatic\nLast decision · Qwen3 4B · plan · mixed\nLast response · Qwen3 4B · chat · mixed · validated",
            "Qwen3 4B · mixed · 1800 ms to playback callback",
            "Resident model · Recognition 200 ms · Decision 650 ms · Reply 640 ms · Synthesis 150 ms · Playback complete 4200 ms after recognition",
            "Listening check · chat · One model load and one resident response are required per language and task.",
        ]
        sample = ListeningPanel.read(labels)
        traced = labels + ['plan → plan · mixed · Qwen3 4B → Qwen3 4B · Test',
                           'chat → chat · mixed · Qwen3 4B → Qwen3 4B · Test']
        self.assertEqual(inspect_panel(traced,'pending','chat'),sample)
        self.assertIsNone(inspect_panel(labels,'pending','chat'))
        for task in ('short', 'document'):
            renamed = [label.replace('chat', task) for label in labels]
            self.assertEqual(ListeningPanel.read(renamed).task, task)
            panel = EnginePanel.read(renamed)
            self.assertTrue(panel.observed_after(EnginePanel(None, None), 'Qwen3 4B', 'mixed', task))
            self.assertFalse(panel.observed_after(EnginePanel(None, None), 'Qwen3 4B', 'mixed', 'chat'))
        self.assertIsNone(ListeningPanel.read(labels[:-1]))
        self.assertIsNone(ListeningPanel.read(labels + [labels[-1]]))
        self.assertEqual((sample.first_callback, sample.recognition, sample.load), (1800, 200, 'Resident model'))
        for index, old, new in [(0, 'validated', 'withheld'), (0, 'chat', 'document'),
                                (1, 'Qwen3 4B', 'Qwen3 1.7B'), (1, 'mixed', 'en'),
                                (2, '4200', '500'), (2, '650', '3600'), (2, 'Resident model', 'Unknown')]:
            changed = labels.copy()
            changed[index] = labels[index].replace(old, new)
            self.assertIsNone(ListeningPanel.read(changed))
        self.assertIsNone(ListeningPanel.read(labels[:2]))
        self.assertIsNone(ListeningPanel.read(labels + [labels[1]]))

    def test_restored_history_never_promotes_incomplete_or_over_budget_rows(self):
        mode = "Mode · Automatic\nLast decision · None this session\nLast response · None this session"
        for task in ('chat', 'short', 'document'):
            for lang in ('hi', 'en', 'mixed'):
                line = f'Qwen3 4B · {lang} · {task} · Load 3199 ms · Resident 901 ms · Both reviews recorded'
                sample = inspect_panel([mode,line], 'history',task)
                self.assertEqual((sample[0].load_ms,sample[0].resident_ms), (3199,901))
                self.assertIsNone(inspect_panel([mode,line], 'pending', task))
                for invalid in ('pending','0 ms','3201 ms'):
                    self.assertIsNone(inspect_panel([mode,line.replace('3199 ms',invalid)],'history'))
                self.assertIsNone(inspect_panel([mode,line,line],'history'))
                self.assertIsNone(inspect_panel([mode.replace('Automatic','Manual'),line],'history'))

    def test_trace_attribution_keeps_attempt_separate_from_completion(self):
        labels = [
            "Mode · Automatic\nLast decision · Qwen3 4B · plan · en\nLast response · SmolLM2 360M · short · en · validated",
            "chat → short · en · Qwen3 4B → SmolLM2 360M · Load fallback",
            "plan → plan · en · Qwen3 4B → Qwen3 4B · Measured",
        ]
        panel = EnginePanel.read(labels)
        decision, answer = panel.matched_routes(labels)
        self.assertEqual(inspect_panel(labels,'routes','short'),(decision,answer))
        self.assertIsNone(inspect_panel(labels,'routes','document'))
        self.assertIsNone(inspect_panel(labels,'pending','short'))
        self.assertEqual((answer.selected, answer.completed), ('Qwen3 4B','SmolLM2 360M'))
        self.assertEqual((answer.requested,answer.routed), ('chat','short'))
        self.assertFalse(panel.observed_after(EnginePanel(None,None),'Qwen3 4B','en','short'))
        for old, new in [('short','document'),('SmolLM2 360M','Incomplete'),('chat','plan'),('en ·','hi ·')]:
            bad = labels.copy()
            bad[1] = bad[1].replace(old,new)
            self.assertIsNone(panel.matched_routes(bad))
        self.assertIsNone(panel.matched_routes(labels + [labels[1]]))

    def test_selected_is_not_completed(self):
        start = EnginePanel.read(["Mode · Automatic\nLast decision · None this session\nLast response · None this session"])
        row = "Mode · Automatic\nLast decision · Qwen3 4B · plan · hi\nLast response · Qwen3 4B · chat · hi · validated"
        active = EnginePanel.read([row])
        self.assertTrue(active.observed_after(start, 'Qwen3 4B', 'hi'))
        self.assertFalse(active.observed_after(active, 'Qwen3 4B', 'hi'))
        self.assertFalse(active.observed_after(start, 'Qwen3 4B', 'en'))
        self.assertFalse(EnginePanel.read([row.replace('validated', 'withheld')]).observed_after(start, 'Qwen3 4B', 'hi'))
        self.assertFalse(EnginePanel.read([row.replace('Qwen3 4B', 'SmolLM2 360M', 1)]).observed_after(start, 'Qwen3 4B', 'hi'))
        self.assertIsNone(EnginePanel.read([row.replace('Automatic', 'Qwen3 4B')]))
        self.assertIsNone(EnginePanel.read([row, row]))
        self.assertIsNone(EnginePanel.read(['Local model · Qwen3 4B']))

    def test_partial_plan_with_qualified_engine(self):
        labels = [CARD[0], CARD[1].replace('SmolLM2 360M', 'Qwen3 4B'), 'rail · unavailable', *CARD[2:]]
        self.assertEqual(PlanCard.read(labels, 'New Delhi', 0, 2100000000).engine, 'Qwen3 4B')
        self.assertIsNone(PlanCard.read(labels + [], 'Delhi', 0, 2100000000))


class TestAutomaticRestart(unittest.TestCase):
    @staticmethod
    def panel(pid=1, task='short', lang='hi', selection=None, change='', extra=None):
        from verification.engine_evidence import AutomaticSnapshot
        label = 'None this session'
        decision = answer = label
        lines = [
            f'Qwen3 4B · {lang} · {task} · Load 3170 ms · Resident 812 ms · Both reviews recorded',
            f'Listening check · {task} · Details',
            'Enable one isolated listening check',
        ]
        if extra:
            lines.append(extra)
        if selection:
            decision = f'Qwen3 4B · plan · {lang}'
            answer = f'{selection} · {task} · {lang} · validated'
            lines.extend([f'plan → plan · {lang} · Qwen3 4B → Qwen3 4B · Test',
                          f'chat → {task} · {lang} · Qwen3 4B → {selection} · sensitive explanation'])
        lines.append(f'Mode · Automatic\nLast decision · {decision}\nLast response · {answer}')
        if change:
            lines = [line.replace(*change) for line in lines]
        return AutomaticSnapshot.parse(lines, pid, task)

    def test_process_transition_requires_clean_session_and_both_stages(self):
        from verification.engine_evidence import RestartObservation
        for lang in ('hi', 'en', 'mixed'):
            for task in ('short', 'chat', 'document'):
                first = self.panel(5, task, lang)
                fresh = self.panel(6, task, lang)
                result = self.panel(6, task, lang, 'Qwen3 4B')
                record = RestartObservation.compare(first, fresh, result, 'Qwen3 4B', lang)
                self.assertEqual(record.disposition, 'matching engine labels')
                self.assertNotIn('sensitive', str(record))
                self.assertIsNone(RestartObservation.compare(first, result, result, 'Qwen3 4B', lang))

    def test_new_candidate_cannot_borrow_another_engines_listening_proof(self):
        from verification.engine_evidence import RestartObservation
        swap=('Qwen3 4B','Qwen3 8B')
        for task in ('short','chat','document'):
            first=self.panel(12,task,'mixed',change=swap)
            fresh=self.panel(14,task,'mixed',change=swap)
            result=self.panel(14,task,'mixed','Qwen3 8B',change=swap)
            record=RestartObservation.compare(first,fresh,result,'Qwen3 8B','mixed')
            self.assertEqual(record.disposition,'matching engine labels')
            self.assertIsNone(RestartObservation.compare(self.panel(12,task,'mixed'),fresh,result,'Qwen3 8B','mixed'))
            self.assertIsNone(RestartObservation.compare(first,fresh,result,'Qwen3 4B','mixed'))
        labels=[CARD[0], CARD[1].replace('SmolLM2 360M','Qwen3 8B'), 'rail · unavailable', *CARD[2:]]
        self.assertEqual(PlanCard.read(labels,'New Delhi',0,2100000000).engine,'Qwen3 8B')

    def test_late_callbacks_fallback_and_mismatches_cannot_be_promoted(self):
        from verification.engine_evidence import RestartObservation
        first, fresh = self.panel(), self.panel(2)
        def compare(after):
            return RestartObservation.compare(first, fresh, after, 'Qwen3 4B', 'hi')
        self.assertEqual(compare(self.panel(2, selection='SmolLM2 360M')).disposition, 'fallback observed')
        for mutation in [('3170 ms', '3100 ms'), ('812 ms', 'pending'), ('validated', 'withheld'),
                         ('Automatic', 'Manual'), ('short', 'chat'), ('hi', 'en'), ('3170', '3201')]:
            self.assertIsNone(compare(self.panel(2, selection='Qwen3 4B', change=mutation)), mutation)
        for bad in ['Cancel listening check', '3170 ms to playback callback', 'I heard and verified this reply']:
            self.assertIsNone(compare(self.panel(2, selection='Qwen3 4B', extra=bad)))
        self.assertIsNone(compare(self.panel(3, selection='Qwen3 4B')))
        self.assertIsNone(compare(self.panel(2)))

    def test_unchanged_process_stops_before_a_normal_request(self):
        from unittest.mock import patch
        import verify_listener_panel as cli
        prompts = []
        with patch.object(cli, 'inspect', return_value=self.panel()) as inspect:
            self.assertIsNone(cli.restart('unused', 'unused', 'short', 'Qwen3 4B', 'hi', prompts.append))
            self.assertEqual(inspect.call_count, 2)
        self.assertEqual(len(prompts), 1)


class TestPairedChecks(unittest.TestCase):
    def test_only_distinct_load_states_in_the_displayed_scope_can_match_history(self):
        from dataclasses import replace
        from verification.engine_evidence import AutomaticSnapshot, ReviewHistory, MatchedCallbacks
        from unittest.mock import patch
        import verify_listener_panel as cli
        for lang in ('en', 'hi', 'mixed'):
            for task in ('short', 'chat', 'document'):
                engine = 'Qwen3 4B'
                cold = ListeningPanel(engine, lang, task, 'Model load', 3200, 260, 1800, 620, 220, 4900)
                warm = replace(cold, load='Resident model', first_callback=1420, decision=210)
                row = ReviewHistory(engine, lang, task, 3200, 1420, 'Both reviews recorded')
                panel = AutomaticSnapshot(123, task, (row,), None)
                with patch.object(cli, 'inspect', side_effect=[cold, warm, panel]):
                    result = cli.paired_callbacks('adb', 'unused', task, engine, lang, lambda _: None)
                    self.assertEqual(result.history, row)
                for bad in [warm, replace(cold, first_callback=3201), replace(cold, engine='SmolLM2 360M'),
                            replace(cold, task='plan'), replace(cold, language='other')]:
                    self.assertIsNone(MatchedCallbacks.compare(bad, warm, panel))
                for changed in [replace(row, status='Review pending'), replace(row, resident_ms=1419),
                                replace(row, load_ms=3100), replace(row, task='plan')]:
                    self.assertIsNone(MatchedCallbacks.compare(cold, warm, replace(panel, history=(changed,))))
                with patch.object(cli, 'inspect', return_value=warm) as read:
                    self.assertIsNone(cli.paired_callbacks('adb', 'unused', task, engine, lang, self.fail))
                    self.assertEqual(read.call_count, 1)

    def test_combined_diagnostic_requires_matching_callbacks_and_restart_in_order(self):
        from unittest.mock import patch
        import verify_listener_panel as cli
        make = TestAutomaticRestart.panel
        saved = make(8)
        reloaded = make(9)
        answer = make(9, selection='Qwen3 4B')
        cold = ListeningPanel('Qwen3 4B','hi','short','Model load',3170,210,945,1450,220,4500)
        warm = ListeningPanel('Qwen3 4B','hi','short','Resident model',812,115,205,300,90,3120)
        for pid, history, fresh, expected in [(8,saved,reloaded,True),(9,saved,reloaded,False),
                (8,make(7),reloaded,False),(8,saved,saved,False),(8,saved,answer,False),
                (8,saved,make(9,change=('3170 ms','3090 ms')),False)]:
            prompts = []
            with (patch.object(cli,'foreground_labels',side_effect=[(8,[]),(pid,[])]),
                  patch.object(cli,'inspect_panel',side_effect=[cold,warm]),
                  patch.object(cli,'inspect',side_effect=[history,fresh,answer])):
                result = cli.journey('adb','unused','short','Qwen3 4B','hi',prompts.append)
                self.assertEqual(bool(result),expected)
                if expected:
                    self.assertEqual(result.disposition,'matching engine labels')
                    self.assertEqual(len(prompts),4)
                else:
                    self.assertLess(len(prompts),4)


class TestVisibleSpeechTiming(unittest.TestCase):
    def test_explicit_voice_timing_never_infers_a_listener_or_uses_a_typed_turn(self):
        from unittest.mock import patch
        import verify_listener_panel as cli
        label = ('From request acceptance · Spoken correction · result ready 740 ms · reply playback 914 ms · '
                 'stop call returned in 45 ms. Android callbacks only. Audio not measured.')
        line = 'Wording · model resident · queue and setup 5 ms · draft 714 ms · facts 1 ms · complete 720 ms'
        with patch.object(cli,'foreground_labels', return_value=(7, [label,line,'Private conversation'])):
            result = cli.inspect('adb', 'test', 'timing')
            self.assertEqual(result['entry'], 'spoken correction')
            self.assertEqual(result['visible_clauses'][0]['total_ms'],720)
            self.assertEqual(result['physical_speaker'],'unverified')
            self.assertEqual(result['audible_speech'],'unverified')
            self.assertNotIn('Private', str(result))
        typed = label.replace('Spoken correction','Typed')
        for labels in [[typed], [typed,label], [label,label], [label, line+' extra text']]:
            with patch.object(cli,'foreground_labels', return_value=(7, labels)):
                self.assertIsNone(cli.inspect('adb', 'test', 'timing'))


class StartupEvidenceTest(unittest.TestCase):
    start = 'Recent local requests · milliseconds'
    end = 'Decoder includes validation. Playback timing is separate.'
    cold = ('plan · mixed · first load · Qwen3 4B → Qwen3 4B · ready\n'
            'queue 2 · selection 18 · file 750 · context 1452 · probe 601 · decoder 262')
    warm = 'short · mixed · resident · Qwen3 4B → Qwen3 4B · ready\nqueue 0 · selection 6 · decoder 477'
    reload = ('chat · hi · reload · Qwen3 4B → SmolLM2 360M · fallback\n'
              'queue 0 · selection 22 · file 187 · context 430 · decoder 158')

    def test_phases_and_serving_engine_are_separate(self):
        rows = startup_samples(['unrelated message',self.start,self.cold,self.warm,self.reload,self.end])
        self.assertEqual([row.phase for row in rows],['first load','resident','reload'])
        self.assertEqual(rows[-1].serving,'SmolLM2 360M')
        self.assertEqual(dict(rows[0].durations)['probe'],601)
        self.assertNotIn('unrelated',repr(rows))
        stopped = 'document · en · switch · Qwen3 4B → Pending · cancelled\nqueue 12 · selection 45 · file 50'
        self.assertEqual(startup_samples([self.start,stopped,self.end])[0].outcome,'cancelled')

    def test_reject_partial_or_inconsistent_stage_labels(self):
        for line in [self.cold.replace(' · probe 601',''),self.cold.replace('750','-4'),
                     self.cold.replace('750','50 · file 40'),self.cold.replace('ready','pending'),
                     self.cold.replace('Qwen3','a name'),self.cold.replace('plan','private'),
                     self.warm.replace('resident','reload'),self.reload.replace('fallback','ready'),
                     self.warm.replace('decoder 477','file 177 · decoder 100'),
                     self.cold.replace('queue 2 · selection 18','selection 18 · queue 2'),
                     self.cold.replace('first load','resident'),self.cold+' · text private']:
            self.assertIsNone(startup_samples([self.start,line,self.end]),line)
        for lines in [[self.start,self.warm,self.cold,self.end],[self.start,self.cold],
                      [self.start,self.warm,self.end,self.start],[self.start,self.end],
                      [self.start]+[self.warm]*4+[self.end]]:
            self.assertIsNone(startup_samples(lines))

    def test_startup_arrows_are_distinct_from_actual_automatic_route_traces(self):
        labels = ['Mode · Automatic\nLast decision · Qwen3 4B · plan · mixed\nLast response · Qwen3 4B · short · mixed · validated',
                  self.start, self.cold, self.warm, self.end,
                  'plan → plan · mixed · Qwen3 4B → Qwen3 4B · Measured',
                  'chat → short · mixed · Qwen3 4B → Qwen3 4B · Measured']
        panel = EnginePanel.read(labels)
        self.assertEqual(panel.matched_routes(labels)[1].routed,'short')
        for other in [self.warm.replace('ready','cancelled'),self.warm.replace('mixed','en'),
                      self.warm.replace('Qwen3 4B','SmolLM2 360M')]:
            self.assertIsNone(panel.matched_routes(labels[:3]+[other]+labels[4:]))
        self.assertIsNone(panel.matched_routes(labels[:2]+labels[3:]))
        self.assertIsNone(panel.matched_routes(labels+['untrusted → extra']))
        self.assertIsNone(panel.matched_routes(labels[:4]+labels[5:]))


class OnlineStages(unittest.TestCase):
    def setUp(self):
        self.panel=[
            'Automatic switching · Selected',
            'Cloudflare Workers AI · Recovery · reasoning · mixed · Unrated · multilingual default',
            'Last online request · Received · @cf/google/gemma-4-26b-a4b-it · 1750 ms · Free eligibility only · 31 in / 17 out tokens',
            'Account checks · 318 ms · Consent · 0 ms',
            'OpenRouter · Request +410 ms · First content +— ms · Accepted +— ms',
            'Cloudflare Workers AI · Request +650 ms · First content +1234 ms · Accepted +2160 ms',
            'Android playback callbacks · Start +2522 ms · End +4110 ms',
        ]

    def test_two_attempts_do_not_count_as_two_answers(self):
        row=online_stages(self.panel+['unrelated control'])
        self.assertEqual(row['playback_callback_ms'],2522)
        self.assertEqual(row['attempts'][1]['content_ms'],1234)
        self.assertEqual(row['audible'],'unverified')
        self.assertEqual(row['billing'],'unverified')
        self.assertFalse(row['rated'])
        self.assertEqual(row['language'],'mixed')

    def test_invalid_order_duplicate_and_cross_scope_are_rejected(self):
        changes=[(0,'Automatic switching','Cloudflare only'),(1,'reasoning','followup'),
                 (1,'Recovery · ',''),(3,'318','899'),(4,'+—','+470'),
                 (4,'OpenRouter','Cloudflare Workers AI'),(5,'1234','3000'),
                 (6,'2522','2017'),(6,'4110','2400'),(6,'2522','—')]
        for index,old,new in changes:
            panel=self.panel.copy()
            panel[index]=panel[index].replace(old,new)
            self.assertIsNone(online_stages(panel),(index,old,new))
        for label in self.panel:
            self.assertIsNone(online_stages(self.panel+[label]))
        self.assertIsNone(online_stages(self.panel[:-1]))

    def test_interruption_cannot_be_relabelled_as_delivery(self):
        self.panel[-1]='Android playback callbacks · Start +2500 ms · Interrupted'
        row=online_stages(self.panel)
        self.assertIsNone(row['end_callback_ms'])
        self.assertTrue(row['interrupted'])
        self.assertEqual(row['delivery'],'unverified')

class CurrentTimeline(unittest.TestCase):
    def test_integrity_and_optional_check_do_not_create_a_listener_result(self):
        model='@cf/meta/llama-3.3-70b-instruct-fp8-fast'
        common=[
            'Cloudflare only · Selected',
            'Cloudflare Workers AI · conversation · hi · Unrated · multilingual default',
            f'Last online request · Received · {model} · 900 ms · Free eligibility only · 32 in / 19 out tokens',
            'Account checks · 48 ms · Consent · 0 ms',
            'Caption +700 ms · First spoken range +810 ms',
            'Android playback callbacks · Start +780 ms · End +2300 ms',
        ]
        line=('Cloudflare Workers AI · Request +51 ms · First content +310 ms · Parsed +500 ms'
              ' · Review integrity · accepted +650 ms · Accepted +690 ms')
        separate=line.replace('integrity','same service').replace(' · Accepted',
            f' · Separate check · {model} · Cost not reported · HTTP 200 · Accepted')
        for label,path in [(line,'integrity'),(separate,'same service')]:
            row=online_stages([*common,label])
            self.assertEqual(row['attempts'][0]['check_path'],path)
            self.assertEqual(row['range_callback_ms'],810)
            self.assertEqual(row['caption_ms'],700)
            self.assertEqual(row['audible'],'unverified')
            self.assertEqual(row['billing'],'unverified')
        for invalid in (line.replace('+500','+751'),line.replace('+650','+290'),
                        separate.replace(model,'other'),line.replace('integrity','same service'),
                        separate.replace('HTTP 200','HTTP 500'),line.replace('accepted','partial')):
            self.assertIsNone(online_stages([*common,invalid]))
        self.assertIsNone(online_stages([s.replace('+810','+200') for s in common]+[line]))


class ServiceCardTests(unittest.TestCase):
    def setUp(self):
        self.title='Cloudflare Workers AI · Llama 3.3 70B · Playback callback complete'
        self.model='@cf/meta/llama-3.3-70b-instruct-fp8-fast'
        self.body=(self.model+' · Cost not reported\n'
            'First content +1300 ms · Parsed +1650 ms · Accepted +1700 ms\n'
            'Review · Local checks · no second model · accepted\n'
            'Caption +1822 ms · First spoken range +2100 ms\n'
            'Playback +2090 ms · End +4600 ms · Caption range observed')
        self.rows=[self.title,'synthetic non-exportable answer',self.body,'Clear test']

    def test_read_only_callback_observation(self):
        from verification.engine_evidence import sample_observation
        result=sample_observation(self.rows)
        self.assertEqual(result['service'],'workers')
        self.assertEqual(result['range_callback_ms'],2100)
        self.assertEqual(result['audible'],'unverified')
        self.assertNotIn('non-exportable',str(result))
        self.assertIsNone(sample_observation(self.rows,True))
        for bad in [self.rows+[self.title], self.rows+['Stop test'], self.rows[:-1],
                    self.rows+['Separate check · fake/model · Reported $0 · HTTP 200']]:
            self.assertIsNone(sample_observation(bad))
        for src,dst in [('Llama 3.3 70B','Gemma 4'),('2100','1600'),('1822','4699'),
                        ('1300','1970'),('accepted','incomplete'),('4600','—')]:
            self.assertIsNone(sample_observation([s.replace(src,dst) for s in self.rows]))

    def test_isolate_sample_correction_and_gateway_routing(self):
        from verification.engine_evidence import sample_observation
        data=self.rows+['Original sample · '+self.model,'Correction · non-exportable subject',
            'Accepted +1640 ms · Playback callback complete\nUseful · Yes · Heard · Yes']
        self.assertIsNone(sample_observation(data))
        result=sample_observation(data,True)
        self.assertTrue(result['same_model'])
        self.assertEqual(result['initial_heard_selection'],'Yes')
        self.assertEqual(result['audible'],'unverified')
        data[-3]='Original sample · @cf/google/gemma-4-26b-a4b-it'
        self.assertIsNone(sample_observation(data,True))
        data[-3]='Original sample · different/router-model'
        data[0]='OpenRouter · Playback callback complete'
        data[2]=self.body.replace(self.model,'provider/test-only')
        self.assertIsNone(sample_observation(data,True))
        data[2]=data[2].replace('Cost not reported','Reported $0')
        result=sample_observation(data,True)
        self.assertFalse(result['same_model'])
        for hidden in ['different','non-exportable','test-only']:
            self.assertNotIn(hidden,str(result))
        data[2]=data[2].replace('provider/test-only','openrouter/free')
        self.assertIsNone(sample_observation(data,True))

    def test_muted_turn_without_audio_or_raw_text(self):
        from verification.engine_evidence import sample_observation
        title=self.title.replace('Playback callback complete','Accepted · muted')
        body=self.body.replace('2100','—').replace('2090','—').replace('4600','—')
        body=body.replace('Caption range observed','No caption range confirmed')
        card=[title,body,'Clear test']
        result=sample_observation(card)
        self.assertIsNone(result['completed_callback_ms'])
        self.assertEqual(result['caption_ms'],1822)
        self.assertIsNone(sample_observation([title,self.body,'Clear test']))
