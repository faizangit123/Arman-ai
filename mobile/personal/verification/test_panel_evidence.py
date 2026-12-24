import unittest
from xml.etree import ElementTree as ET
from verification.panel_evidence import displayed_clock, focused_panel


class PanelEvidence(unittest.TestCase):
    def test_activity_not_overlay_or_other_package(self):
        active = 'mCurrentFocus=Window{1abc9 u0 demo.app/demo.app.MainActivity}'
        self.assertEqual(focused_panel(active,'demo.app'),'1abc9')
        for line in [active.replace('demo.app/', 'other.app/'),active.replace('MainActivity','Overlay'),
                     active+'\n'+active, 'mCurrentFocus=null']:
            self.assertIsNone(focused_panel(line, 'demo.app'))

    def test_only_same_turn_own_window_clock_counts(self):
        tree = ET.Element('root')
        def label(text, package='demo.app'):
            return ET.SubElement(tree,'node',{'text':text,'package':package})
        label('01:02:03')
        label('Question')
        label('12:34:56','system')
        label('24:90:30')
        first = label('Minimize assistant')
        second = label('Expand assistant window')
        def stamp(compact=True):
            return displayed_clock(tree,'demo.app','question',compact)
        self.assertIsNone(stamp())
        label('Time 08:45:12 AM')
        self.assertEqual(stamp(),'08:45:12')
        label('Conversation history')
        self.assertIsNone(stamp(False))
        tree.remove(first)
        tree.remove(second)
        self.assertIsNone(stamp())
        self.assertEqual(stamp(False),'08:45:12')
        label('A different 08:45:15')
        self.assertIsNone(stamp(False))

    def test_foreground_handoff_never_reports_a_phrase_process_or_time(self):
        from unittest.mock import patch
        import verify_listener_panel as cli
        q = 'अभी कितने बजे हैं'
        compact = ['Minimize assistant','Expand assistant window',q,'12:21:32']
        chat = ['Conversation history',q,'12:21:32']
        for change in ('process','token','clock',None):
            expanded = (34 if change=='process' else 33, 'xyz' if change=='token' else 'abc',chat)
            returned = compact[:-1]+['13:45:32'] if change=='clock' else compact
            sequence = [(33,'abc',compact),expanded,(33,'def',returned)]
            with patch.object(cli,'foreground_labels',side_effect=sequence):
                result=cli.panel_continuity('none','none','hi',lambda _:None)
            if change:
                self.assertIsNone(result)
            else:
                self.assertEqual(result['physical_audio'],'unverified')
                for private in (q,'12:21','abc','33'):
                    self.assertNotIn(private,str(result))


class AllocationHistory(unittest.TestCase):
    def test_three_scoped_turns_require_correct_revision_and_changed_process(self):
        from verification.panel_evidence import allocation_sequence

        def replay(processes=(11,11,12), change=None):
            prompts=[]
            def prompt(text):
                if '“' in text:
                    prompts.append(text.split('“')[1].split('”')[0])
            def screen():
                i=len(prompts)-1
                labels = [prompts[-1], 'Arman','Allocation','Arithmetic checked',
                          ['Each share gets 21 minutes.', 'Har hisse mein 18 minutes hain.',
                           'हर हिस्से को २४ मिनट मिलेंगे।'][i],
                          ['(96 − 12) ÷ 4 = 21 minutes', '(96 − 24) ÷ 4 = 18 minutes',
                           '(96 − 24) ÷ 3 = 24 minutes'][i]]
                if i==2 and change:
                    labels[change[0]]=change[1]
                return processes[i],labels
            return allocation_sequence(screen,prompt)
        result=replay()
        self.assertEqual(result['checked_formulas'],3)
        self.assertEqual(result['speech'],'unverified')
        self.assertNotIn('minutes',str(result))
        self.assertIsNone(replay((11,11,11)))
        self.assertIsNone(replay((11,12,13)))
        for change in [(1,'Task details'),(4,'Each share is 24 minutes.'),(4,'हर हिस्से को १८ मिनट मिलेंगे।'),
                       (5,'(96 − 24) ÷ 4 = 18 minutes'),(3,'Partial result')]:
            self.assertIsNone(replay(change=change))


class RecallHandoff(unittest.TestCase):
    def test_only_the_corrected_visible_answer_survives_a_process_and_window_change(self):
        from verification.panel_evidence import recall_handoff
        answers = {'en':'You are learning guitar on Wednesday.',
                   'hi':'आप बुधवार को गिटार सीख रहे हैं।',
                   'mixed':'Aap Wednesday ko guitar seekh rahe hain.'}
        def observe(lang, invalid=None):
            asked=[]
            def prompt(message):
                if '“' in message:
                    asked.append(message.split('“')[1].split('”')[0])
            def read():
                i = len(asked)
                if i <= 2:
                    return 10,'aa',[asked[-1]]
                asked.append('')
                expanded = i == 4
                labels = ['Conversation history'] if expanded else ['Minimize assistant','Expand assistant window']
                answer = answers[lang]
                if invalid == 'stale':
                    answer = answer.replace('guitar','violin')
                if invalid == 'different' and expanded:
                    answer += ' Again.'
                if invalid == 'actor':
                    answer = answer.replace('You','I')
                if invalid == 'wrong day':
                    answer = answer.replace('Wednesday','Monday')
                labels.extend([asked[2], 'Task details' if invalid=='details' else 'Arman', answer])
                return 10 if invalid=='process' else 11, 'bb' if invalid=='window' and expanded else 'aa', labels
            return recall_handoff(read,prompt,lang)
        for lang in answers:
            report=observe(lang)
            self.assertTrue(report['visible_answer_unchanged'])
            self.assertEqual(report['speech'],'unverified')
            self.assertNotIn('guitar',str(report))
        for issue in ('process','window','stale','different','actor','wrong day','details'):
            self.assertIsNone(observe('en',issue),issue)

    def test_relative_handoff_requires_possession_complete_object_and_same_visible_turn(self):
        from verification.panel_evidence import recall_handoff
        def observe(lang, answer, change=False):
            asked=[]
            def prompt(message):
                if '“' in message:
                    asked.append(message.split('“')[1].split('”')[0])
            def read():
                if len(asked)<=3:
                    return 10, 'old', [asked[-1]]
                asked.append('')
                expanded=len(asked)==6
                controls=['Conversation history'] if expanded else ['Minimize assistant','Expand assistant window']
                return 11, 'new', controls+[asked[3],'Arman',answer+('!' if change and expanded else '')]
            return recall_handoff(read,prompt,lang,relative=True)
        for lang, text, relation, other in (
                ('en','Your sister is learning classical guitar on Wednesday.', 'Your sister','My sister'),
                ('mixed','Aapki behen Wednesday ko classical guitar seekh rahi hai.', 'Aapki','Meri'),
                ('hi','आपकी बहन बुधवार को क्लासिकल गिटार सीख रही है।','आपकी','मेरी')):
            report=observe(lang,text)
            self.assertTrue(report['relationship_visible'])
            self.assertEqual(report['speech'],'unverified')
            self.assertNotIn(text,str(report))
            self.assertIsNone(observe(lang,text.replace(relation,other)))
            self.assertIsNone(observe(lang,text,True))
            self.assertIsNone(observe(lang,text+' together'))
            self.assertIsNone(observe(lang,text.replace('classical ','').replace('क्लासिकल ','')))

    def test_another_participant_cannot_supply_the_day_in_the_competing_panel(self):
        from verification.panel_evidence import recall_handoff
        def observe(answer):
            asked=[]
            def prompt(message):
                if '“' in message:
                    asked.append(message.split('“')[1].split('”')[0])
            def read():
                if len(asked) <= 3:
                    return 10, 'a', [asked[-1]]
                asked.append('')
                controls = ['Conversation history'] if len(asked)==6 else ['Minimize assistant','Expand assistant window']
                return 20, 'b', controls + [asked[3], 'Arman', answer]
            return recall_handoff(read, prompt, 'mixed', competing=True)
        full='Aap Wednesday ko classical guitar seekh rahe hain.'
        result=observe(full)
        self.assertTrue(result['competing_source_observed'])
        self.assertEqual(result['speech'],'unverified')
        self.assertEqual(result['event_meaning'],'unverified')
        self.assertNotIn('guitar',str(result))
        for damaged in (full.replace('Wednesday','Friday'),full.replace('classical ',''),full.replace('seekh','sikha')):
            self.assertIsNone(observe(damaged))
