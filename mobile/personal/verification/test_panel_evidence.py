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
