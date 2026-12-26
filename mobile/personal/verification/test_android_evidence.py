"""Synthetic XML and text only. Does not count as connected Android evidence."""
import unittest
import xml.etree.ElementTree as ET
from verification.android_evidence import WebObservation, labels_of, swipe

from datetime import datetime, timedelta, timezone

NOW = datetime.now(timezone.utc).replace(microsecond=0)
FIRST = (NOW - timedelta(seconds=2)).strftime('%Y-%m-%d %H:%M:%S UTC')
SECOND = (NOW - timedelta(seconds=1)).strftime('%Y-%m-%d %H:%M:%S UTC')


def frame(site="second.example", checked=SECOND):
    return [
        "Web sources · rain shadows",
        f"first.example reports, Rain shadows occur. {site} ke mutabik, Rain shadows form.",
        "Read source 1 · first.example, First",
        "Checked " + FIRST + " · Publication date unknown",
        "https://first.example/one",
        "Open source 1",
        "Read source 2 · " + site,
        "Checked " + checked,
        "https://" + site + "/two",
        "mwmbl · 38 eligible links",
    ]


class TestEvidence(unittest.TestCase):
    def test_definition_requires_an_identified_source_on_the_same_visible_card(self):
        labels = frame()
        labels[1] = 'One reference · attributed definition'
        labels.insert(3, 'Used in the definition')
        record = WebObservation('rain shadows')
        record.see(labels)
        self.assertEqual(record.report()['definition_links'], 1)
        self.assertFalse(record.compared_pages())
        self.assertFalse(record.ready())
        self.assertEqual(record.report()['audible_speech'], 'unverified')
        record.see(['Finding public sources'])
        self.assertEqual(record.definition_links(), 0)
        labels[1] = 'Two independent definitions'
        labels.insert(labels.index('Checked '+SECOND), 'Used in the definition')
        record.see(labels)
        self.assertEqual(record.definition_links(), 2)
        self.assertNotIn('/one', str(record.report()))
        for variant in [labels[:3]+labels[4:],
                        [s.replace('second.example','other.first.example') for s in labels],
                        [s.replace('https://first.example', 'https://elsewhere.example') for s in labels],
                        [s.replace(FIRST, (NOW-timedelta(minutes=6)).strftime('%Y-%m-%d %H:%M:%S UTC')) for s in labels]]:
            other = WebObservation('rain shadows')
            other.see(variant)
            self.assertEqual(other.definition_links(), 0)

    def test_paired_cards_are_not_automatic_speech_or_proof_of_an_answer(self):
        report = WebObservation('rain shadows')
        labels = frame()
        labels[1:2] = ['Compared two independent pages','scope unverified',
                       'first.example · '+FIRST,'second.example · '+SECOND]
        report.see(labels)
        self.assertTrue(report.compared_pages())
        self.assertFalse(report.ready())
        self.assertFalse(report.report()['matched_answer_times'])
        self.assertEqual(report.report()['automatic_playback'],'unverified')
        report.see(['Stop checking sources'])
        self.assertFalse(report.compared_pages())
        self.assertIsNone(report.report()['research_card'])
        for variant in [labels[:-1],labels[:5]+labels[8:],
                        labels[:1]+['Sources differ · check both passages']+labels[2:],
                        [s.replace('second.example','also.first.example') for s in labels]]:
            current = WebObservation('rain shadows')
            current.see(variant)
            self.assertFalse(current.compared_pages())

    def test_process_question_cannot_reuse_a_definition_screen(self):
        observation = WebObservation('rain shadows', mechanism=True)
        labels = frame()
        self.assertEqual(observation.see(labels), 'different')
        self.assertFalse(observation.ready())
        labels[0] += ' work'
        self.assertEqual(observation.see(labels), 'observed')
        self.assertTrue(observation.ready())
        self.assertTrue(observation.report()['mechanism_query'])
        self.assertEqual(observation.report()['audible_speech'], 'unverified')
        self.assertEqual(observation.see(frame()), 'different')
        self.assertFalse(observation.ready())

    def test_matched_attribution_and_time(self):
        for checked in [FIRST, SECOND]:
            evidence = WebObservation("rain shadows")
            labels = frame(checked=checked)
            evidence.see(labels[:6])
            self.assertFalse(evidence.ready())
            evidence.see(labels[6:])
            self.assertTrue(evidence.ready())
            self.assertEqual(evidence.report()["audible_speech"], "unverified")

    def test_checked_generation_can_attribute_before_or_after_site(self):
        for clause in ('According to first.example, Rain shadows form.', 'first.example: Rain shadows form.',
                       'first.example के अनुसार, Rain shadows form.'):
            labels = frame()
            labels[1] = clause + ' second.example states, Rain shadows occur.'
            item = WebObservation('rain shadows')
            item.see(labels)
            self.assertTrue(item.ready())
        labels[1] = 'https://first.example: Rain shadows. second.example reports, Rain shadows.'
        item = WebObservation('rain shadows')
        item.see(labels)
        self.assertFalse(item.ready())

    def test_reject_stale_or_ambiguous_evidence(self):
        for index in range(len(frame())):
            labels = frame()
            del labels[index]
            evidence = WebObservation("rain shadows")
            evidence.see(labels)
            if index != 5:
                self.assertFalse(evidence.ready(), index)
        for entries in [
            frame("news.first.example"), frame(checked="2025-13-33 04:00:00 UTC"),
            frame() + ["Earlier results. Refresh to check for changes."],
            frame() + ["Stop checking sources"],
        ]:
            evidence = WebObservation("rain shadows")
            evidence.see(entries)
            self.assertFalse(evidence.ready())
        refreshed = WebObservation("rain shadows", {"first.example": FIRST})
        refreshed.see(frame())
        self.assertFalse(refreshed.ready())
        refreshed.see([entry.replace(FIRST, SECOND) for entry in frame()])
        self.assertTrue(refreshed.ready())
        refreshed.see(['Web sources · rain shadows', 'Read source 1 · other.example, New'])
        self.assertFalse(refreshed.ready())
        self.assertFalse(refreshed.providers)
        self.assertFalse(refreshed.citations)

    def test_request_boundary_and_exact_topic(self):
        labels = frame()
        for topic, requested in [('rain', NOW - timedelta(seconds=3)), ('rain shadows', NOW)]:
            evidence = WebObservation(topic, requested=requested)
            evidence.see(labels)
            self.assertFalse(evidence.ready())
        evidence = WebObservation('rain shadows', requested=NOW - timedelta(seconds=3))
        evidence.see(labels)
        self.assertTrue(evidence.ready())
        self.assertNotIn('/one', str(evidence.report()))
        self.assertNotIn('Rain shadows occur', str(evidence.last_page))
        stale = (NOW - timedelta(minutes=15)).strftime('%Y-%m-%d %H:%M:%S UTC')
        old = WebObservation('rain shadows')
        old.see(frame(checked=stale))
        self.assertFalse(old.ready())

    def test_comparison_card_needs_both_domain_and_clock_matches(self):
        card = ['figures differ · Scope unconfirmed', 'first.example · 42 km · '+FIRST, 'second.example · 77 km · '+SECOND]
        for variant in (card, card[:2], [card[0], card[1], card[1]],
                        [card[0], card[1], card[2].replace(SECOND, FIRST)]):
            check = WebObservation('rain shadows')
            check.see(frame()+variant)
            self.assertTrue(check.ready())
            self.assertEqual(check.comparison(), 'figures differ' if variant == card else None)
            self.assertNotIn('42 km', repr(check))

    def test_passive_reader_cannot_merge_processes_or_imply_typed_or_audible_input(self):
        from unittest.mock import patch
        import verify_phone_research as cli
        moment = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
        rows = [v.replace(FIRST, moment).replace(SECOND, moment) for v in frame()]
        card = ['scope unverified', 'first.example · '+moment, 'second.example · '+moment]
        for pid in [98, 99]:
            with patch.object(cli, 'foreground_labels', side_effect=[(98, card), (pid, rows)]):
                summary = cli.observe('adb','fixture','rain shadows',lambda _:None)
                if pid == 99:
                    self.assertIsNone(summary)
                else:
                    self.assertEqual(summary['audible_speech'],'unverified')
                    self.assertNotIn('typed',summary['entry'])

    def test_each_spoken_clock_belongs_to_its_own_card(self):
        early = (NOW - timedelta(minutes=4)).strftime('%Y-%m-%d %H:%M:%S UTC')
        one, two = early[11:16], SECOND[11:16]
        labels = frame()
        labels[3] = 'Checked ' + early
        card = ['sunday · Holiday exceptions unverified','posted hours differ · Scope unconfirmed',
                'first.example · '+early, 'second.example · '+SECOND]
        for a, b in [(one, two), (two, one), (one, one), (one, '')]:
            labels[1] = (f'According to first.example, Rain shadows occur. Checked at {a} UTC. '
                         f'second.example के अनुसार, Rain shadows form. जाँच {b} UTC।')
            row = WebObservation('rain shadows')
            row.see(labels + card)
            self.assertEqual(row.report()['matched_answer_times'], (a, b) == (one, two))
            self.assertEqual(row.comparison(), 'posted hours differ')
            self.assertNotIn('shadows occur', str(row.report()))
            self.assertEqual(row.report()['automatic_playback'], 'unverified')
            row.see(card[1:])
            self.assertIsNone(row.comparison())

    def test_two_halves_cannot_establish_one_timed_answer(self):
        from verification.android_evidence import attributed_minutes
        for line in ['first.example reports, example. Checked 11:40 UTC.',
                     'first.example reports, example. second.example reports, both. Checked 11:40 UTC. Checked 11:41 UTC.',
                     'first.example reports, one. Checked 11:40 UTC. first.example reports, two. Checked 11:41 UTC.']:
            self.assertFalse(attributed_minutes(line))

    def test_refresh_does_not_inherit_stale_cards_or_change_process(self):
        from unittest.mock import patch
        import verify_phone_research as cli
        def run(pid, stale, refreshed):
            # Freeze request time only. Real monitoring never changes the clock.
            one = [v.replace(SECOND,FIRST) for v in frame()]
            two = [v.replace(FIRST,refreshed).replace(SECOND,refreshed) for v in frame()]
            two[1] = (f'first.example reports, Rain shadows. Checked {refreshed[11:16]} UTC. '
                      f'second.example reports, Rain shadows. Checked {refreshed[11:16]} UTC.')
            card = lambda at: ['scope unverified', 'first.example · '+at, 'second.example · '+at]
            with (patch.object(cli,'datetime') as clock, patch.object(cli,'foreground_labels',
                  side_effect=[(51,one+card(FIRST)), (pid,stale), (51,two+card(refreshed))]+[(51,[])]*7)):
                clock.now.return_value=NOW-timedelta(seconds=4)
                return cli.sequence('adb','fixture','rain shadows',recovery=True,prompt=lambda _:None)
        warning = [v.replace(SECOND,FIRST) for v in frame()]+['Earlier results. Refresh to check for changes.','offline']
        self.assertIsNone(run(52,warning,SECOND))
        self.assertIsNone(run(51,warning[:-1],SECOND))
        self.assertIsNone(run(51,warning[:-1]+['I can work offline'],SECOND))
        self.assertIsNone(run(51,warning[:6]+warning[-2:],SECOND))
        self.assertIsNone(run(51,warning,FIRST))
        report=run(51,warning,SECOND)
        self.assertTrue(report['prior_offline_warning'])
        start, warning, refreshed = report['stages']
        self.assertEqual(start['matched_checks']['first.example'],FIRST)
        self.assertEqual(warning['matched_checks'],{})
        self.assertFalse(warning['comparison_card'])
        self.assertEqual(refreshed['matched_checks']['first.example'],SECOND)
        self.assertNotIn('rain shadows',str(report['stages']).lower())
        self.assertNotIn('https:',str(report['stages']))
        self.assertEqual(report['network_transitions'],'unverified')
        self.assertNotIn('rain shadows',str(report))
        with self.assertRaises(ValueError):
            cli.sequence('unused','unused','sky','sky blue')

    def test_other_apps_and_non_scrollable_areas_are_ignored(self):
        tree = ET.fromstring('<root><node package="another" text="Other" scrollable="true" bounds="[0,0][800,900]"/>'
                             '<node package="app" text="Here" scrollable="true" bounds="[200,90][480,540]"/></root>')
        self.assertEqual(labels_of(tree,"app"), ["Here"])
        self.assertIsNone(swipe(tree,"absent",True))
        a = tuple(map(int, swipe(tree,"app",True)))
        b = tuple(map(int, swipe(tree,"app",False)))
        self.assertEqual(a[0],340)
        self.assertTrue(90 < a[1] < a[3] < 540)
        self.assertEqual(a[1], b[3])


if __name__ == "__main__":
    unittest.main()


class TestTurnTiming(unittest.TestCase):
    def test_typed_callbacks_are_never_audio_proof(self):
        from verification.android_evidence import typed_timing
        label = ('From request acceptance · Typed · result ready 2250 ms · reply playback 2600 ms · '
                 'playback complete 4300 ms. Android callbacks only. Audio not measured.')
        line = ('Wording · load and probe 85 ms · queue and setup 12 ms · draft 210 ms · facts 1 ms · '
                'assessment (speaker) 300 ms · repair (speaker) 123 ms · facts 0 ms · assessment 411 ms · complete 1145 ms')
        result = typed_timing([label, line, 'Private screen text'])
        self.assertEqual(result['audible_speech'], 'unverified')
        self.assertNotIn('Private', str(result))
        self.assertEqual(result['visible_clauses'][0]['total_ms'], 1145)
        for bad in [label.replace('Typed', 'Speech result'), label.replace('2600', '9900'),
                    label.replace('result ready', 'result ready secret')]:
            self.assertIsNone(typed_timing([bad]))
        for bad in [line.replace('1145', '714'), line.replace('speaker','private data'),
                    line.replace('repair (speaker)', 'repair (focus)'), line.replace('facts 0 ms','duplicate 0 ms')]:
            self.assertIsNone(typed_timing([label, bad]))

    def test_role_and_agreement_repairs_keep_their_stage_and_never_establish_audio(self):
        from verification.android_evidence import voice_timing
        label = ('From request acceptance · Spoken correction · reply playback 920 ms · '
                 'playback complete 1890 ms. Android callbacks only. Audio not measured.')
        for reason in ('recipient','agreement','schema'):
            line = ('Wording · model resident · queue and setup 55 ms · draft 226 ms · '
                    f'facts ({reason}) 1 ms · repair ({reason}) 301 ms · facts 1 ms · complete 584 ms')
            item = voice_timing([label, line])
            self.assertEqual(item['visible_clauses'][0]['stages'][4], ('repair', 301, reason))
            self.assertEqual(item['audible_speech'], 'unverified')
        for state in ('stop requested · stop requested', 'playback issue 1500 ms · stop requested',
                      'stop requested · stop call returned in 100 ms'):
            self.assertIsNone(voice_timing([label.replace('playback complete 1890 ms',state)]))

    def test_withheld_deadline_and_duplicate_are_kept_as_losses(self):
        from verification.android_evidence import wording_metrics
        self.assertEqual(wording_metrics('Wording · deadline 8000 ms')['outcome'], 'deadline')
        duplicate = ('Wording · model resident · queue and setup 10 ms · draft 80 ms · facts (grounding) 1 ms · '
                     'repair (grounding) 40 ms · duplicate (grounding) 0 ms · withheld 131 ms')
        self.assertEqual(wording_metrics(duplicate)['outcome'], 'withheld')
        self.assertIsNone(wording_metrics(duplicate.replace('withheld', 'complete')))


class TestFollowUpEvidence(unittest.TestCase):
    def test_refinement_requires_new_checks_and_an_answer_with_the_new_scope(self):
        item = WebObservation('rain shadows', refinement='formation')
        labels = frame()
        self.assertEqual(item.see(labels), 'different')
        labels[0] += ' formation'
        item.see(labels)
        self.assertFalse(item.ready())
        labels[1] = labels[1].replace('occur', 'formation occurs')
        item.see(labels)
        self.assertTrue(item.ready())
        self.assertTrue(item.report()['refined_topic'])
        self.assertNotIn('formation', str(item.report()))
        previous = WebObservation('rain shadows', item.coverage(), refinement='formation')
        previous.see(labels)
        self.assertFalse(previous.ready())

    def test_a_new_lookup_or_topic_invalidates_unfinished_cards(self):
        for interruption in ('Web sources · other topic', 'Stop checking sources', 'Finding public sources'):
            evidence = WebObservation('rain shadows')
            evidence.see(frame()[:6])
            evidence.see([interruption])
            evidence.see(frame()[6:])
            self.assertFalse(evidence.ready())
            evidence.see(frame())
            self.assertTrue(evidence.ready())

    def test_two_independent_phone_checks_with_new_aspect_and_fresh_minutes(self):
        from unittest.mock import patch
        import verify_phone_research as cli
        counters = ['Questions · 2 started · peak 2 · longest wait 0 ms · 0.7 s',
                    'Network · 4 attempts · peak 2 · longest wait 10 ms']
        one = [v.replace(SECOND,FIRST) for v in frame()] + counters
        card = lambda stamp: ['scope unverified', 'first.example · '+stamp, 'second.example · '+stamp]
        for missing in ('aspect','clock','process','topic',None):
            two = [v.replace(FIRST, SECOND) for v in frame()]
            two[0] += ' formation'
            topic = 'Rain shadows' if missing!='topic' else 'Rain shadowside'
            aspect = '' if missing=='aspect' else 'formation'
            minute = '' if missing=='clock' else 'Checked '+SECOND[11:16]+' UTC.'
            two[1] = (f'first.example reports, {topic} {aspect}. {minute} '
                      f'second.example reports, {topic} {aspect}. {minute}')
            with (patch.object(cli,'datetime') as clock, patch.object(cli,'foreground_labels',
                  side_effect=[(55,one+card(FIRST)), (56 if missing=='process' else 55,two+card(SECOND))]+[(55,[])]*7)):
                clock.now.return_value=NOW-timedelta(seconds=4)
                result = cli.sequence('adb','fixture','rain shadows',prompt=lambda _:None,refinement='formation')
            if missing:
                self.assertIsNone(result,missing)
            else:
                self.assertTrue(result['contextual_followup'])
                initial, refined = result['stages']
                self.assertEqual(initial['visible_metrics']['transport']['attempts'], 4)
                self.assertEqual(initial['visible_metrics']['question_binding'], 'unverified')
                self.assertNotIn('visible_metrics', refined)
                self.assertNotIn('visible_metrics', result)
                self.assertTrue(result['matched_answer_times'])
                self.assertEqual(result['audible_speech'],'unverified')
                self.assertNotIn('formation',str(result))

    def test_devanagari_marks_stay_in_their_own_word(self):
        from verification.android_evidence import public_words
        self.assertTrue(public_words('पानी', 'साफ पानी।'))
        self.assertFalse(public_words('पान', 'साफ पानी।'))

    def test_discovery_status_retains_denials_and_zero_counts_without_claiming_access(self):
        row = WebObservation('rain shadows')
        labels = frame()[:-1]
        labels.append('mwmbl · quota reached\nwiby · 0 eligible links\nmwmbl · payment required')
        labels.append('Other content wiby · 7 eligible links')
        labels.append('wiby · sign-in required for private-test')
        row.see(labels)
        self.assertFalse(row.ready())
        report = row.report()
        self.assertNotIn('private-test',str(report))
        self.assertEqual(report['providers'],[])
        self.assertEqual(report['discovery_status']['mwmbl'],['quota reached','payment required'])
        row.see(['wiby · 5 eligible links']*2)
        self.assertTrue(row.ready())
        self.assertEqual(row.report()['providers'],['wiby'])
        self.assertEqual(row.report()['discovery_status']['wiby'],['0 eligible links','5 eligible links'])
        self.assertEqual(report['discovery_status']['wiby'],['0 eligible links'])
        row.see(['Web sources · other matter'])
        self.assertEqual(row.report()['discovery_status'],{})


class RecoveryEvidenceTest(unittest.TestCase):
    def test_reordered_or_updated_results_break_a_partial_comparison(self):
        for replacement in [[frame()[2].replace('first.example','other.example')],
                            ['Checked '+SECOND,'https://first.example/new']]:
            row=WebObservation('rain shadows')
            row.see(frame())
            self.assertEqual(row.see(replacement),'different')
            self.assertFalse(row.ready())
            self.assertEqual(row.checked,{})

    def test_split_recovery_keeps_both_original_publishers_and_requires_a_status(self):
        labels=frame()
        warning='Earlier results. Refresh to check for changes.'
        prior={'first.example':FIRST,'second.example':SECOND}
        row=WebObservation('rain shadows')
        row.see([labels[0],warning]+labels[2:6])
        self.assertFalse(row.prior_offline([warning,'offline'],prior))
        row.see(labels[6:9])
        self.assertFalse(row.prior_offline([warning,'offline discussion'],prior))
        self.assertTrue(row.prior_offline([warning,'mwmbl · offline\noffline'],prior))
        self.assertFalse(row.prior_offline([warning,'offline'],dict(prior,**{'second.example':FIRST})))


class ReadMetricsTest(unittest.TestCase):
    def test_independent_worker_counters_exclude_private_ui_and_do_not_add_peaks(self):
        from verification.android_evidence import read_metrics
        web = 'Last web check · 35 started · peak 3 · longest wait 321.5 ms · 0.3 s elapsed'
        phone = 'Last phone check · 2 started · peak 1 · longest wait 1.44 ms · 30.22 ms elapsed'
        result = read_metrics(['private fixture', web, phone, phone])
        self.assertEqual(result['queues']['phone']['started'], 2)
        self.assertEqual(result['queues']['web']['display_resolution_ms'], 100)
        self.assertEqual(result['cross_queue_overlap'], 'unverified')
        self.assertEqual(result['completed_reads'], 'unverified')
        self.assertNotIn('private', str(result))

    def test_current_question_and_request_counters_are_different_observations(self):
        from verification.android_evidence import read_metrics
        jobs = 'Questions · 1 started · peak 1 · longest wait 0.2 ms · 1.3 s'
        http = 'Network · 6 attempts · peak 3 · longest wait 58 ms · 2 still closing'
        result = read_metrics([http, jobs, 'secret fixture'])
        self.assertEqual(result['transport'], dict(attempts=6, peak_requests=3,
                         longest_wait_ms=58, still_closing=2, provider_success='unverified'))
        self.assertEqual(result['queues']['web']['started'], 1)
        self.assertEqual(result['completed_reads'], 'unverified')
        self.assertNotIn('secret', str(result))
        self.assertIsNone(read_metrics([http]))
        self.assertNotIn('transport', read_metrics([jobs]))
        self.assertEqual(read_metrics([jobs, http.split(' · 2 still')[0]])['transport']['still_closing'], 0)
        for bad in (http.replace('peak 3','peak 1'), http.replace('58 ms','1500 ms'),
                    http.replace('6 attempts','2 attempts'), http+' extra'):
            self.assertIsNone(read_metrics([jobs, bad]))
        self.assertIsNone(read_metrics([jobs,http,http.replace('6 attempts','7 attempts')]))

    def test_invalid_queue_bounds_and_mismatched_frames_fail_closed(self):
        from verification.android_evidence import read_metrics
        web = 'Last web check · 2 started · peak 2 · longest wait 306 ms · 0.4 s elapsed'
        for invalid in [web.replace('peak 2','peak 3'), web.replace('306','700'),
                        web.replace('0.4 s','0.4 ms'), web.replace('306','NaN'),
                        web.replace('2 started','101 started')]:
            self.assertIsNone(read_metrics([invalid]))
        self.assertIsNone(read_metrics([web, web.replace('306','305')]))


class GroupEvidenceTest(unittest.TestCase):
    def test_multiple_screens_and_no_inferred_provider_status(self):
        from verification.android_evidence import GroupEvidence
        run = GroupEvidence(['rain', 'snow', 'wind'])
        self.assertIsNone(run.observe(['Research · 3 of 3 with sources', 'private fixture',
                                      'Questions · 3 started · peak 2 · longest wait 8 ms · 0.2 s',
                                      '1. rain', '2. snow, 2 sources · Read answer']))
        result = run.observe(['3. wind'])
        self.assertEqual(result['workers']['peak_workers'], 2)
        self.assertEqual(result['provider_success'], 'unverified')
        self.assertNotIn('private', str(result))

    def test_reject_stale_mismatched_or_interrupted_rows(self):
        from verification.android_evidence import GroupEvidence
        for suspect in ('Stop checking sources', 'Research · 1 of 2 with sources', '1. rainfall',
                        'Retry question 1', 'Questions · 1 started · peak 1 · longest wait 0 ms · 0.2 s'):
            run = GroupEvidence(['rain', 'snow'])
            self.assertIsNone(run.observe(['Research · 2 of 2 with sources', '1. rain',
                                          'Questions · 2 started · peak 1 · longest wait 0 ms · 0.2 s']))
            self.assertIsNone(run.observe([suspect, '2. snow']))

    def test_read_only_group_observer_requires_an_active_round_and_one_process(self):
        import verify_phone_research as cli
        from unittest.mock import patch
        active = ['Research · 1 of 3 with sources', 'Pause question 3', 'private fixture']
        ready = ['Research · 3 of 3 with sources','Questions · 3 started · peak 1 · longest wait 4 ms · 0.4 s']
        tail = ['1. rain', '2. snow', '3. wind']
        for reason in ('old','process','repeat','other',None):
            frames = [(1, active), (1, ready), (2 if reason=='process' else 1, tail)]
            if reason=='old':
                frames.pop(0)
            if reason=='repeat':
                frames.insert(2,(1,active))
            if reason=='other':
                frames.insert(2,(1,['Research · 3 of 4 with sources']))
            with patch.object(cli,'foreground_labels',side_effect=frames):
                result = cli.observe_group('adb','device',['rain','snow','wind'],prompt=lambda *_:None)
            if reason:
                self.assertIsNone(result)
            else:
                self.assertEqual(result['sourced_rows'],3)
                self.assertEqual(result['native_overlap'],'unverified')
                self.assertNotIn('private',str(result))
                self.assertNotIn('rain',str(result))
