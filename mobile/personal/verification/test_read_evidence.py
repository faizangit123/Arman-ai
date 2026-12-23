import unittest
from unittest.mock import patch
from verification.read_evidence import meeting_answer, partial_restart, read_only_calendar, resumed_pair
from verify_phone_research import read_recovery


class ReadEvidence(unittest.TestCase):
    def test_read_only_grants_are_explicit(self):
        ok = ('  android.permission.READ_CALENDAR: granted=true, flags=[]\n'
              '  android.permission.WRITE_CALENDAR: granted=false, flags=[]\n'
              '  android.permission.POST_NOTIFICATIONS: granted=false, flags=[]\n')
        self.assertTrue(read_only_calendar(ok))
        for denied in ('', ok + ok, ok.replace('true','false'), ok.replace('false','true')):
            self.assertFalse(read_only_calendar(denied))

    def test_resumed_pair_is_bound_to_two_fresh_headers_and_room(self):
        room = 'Sample fixture'
        meeting = 'Next meeting · 21/08 11:21\nWorkshop\n12:00\n' + room
        clock = 'Local time · 21/08 11:21\n11:21:00'
        self.assertTrue(resumed_pair([clock,meeting],room))
        for bad in ([clock,meeting,'Resume phone task'], [clock,clock,meeting], [clock,room],
                    [clock.replace('11:21:00','25:21:00'),meeting],
                    ['Local time · Earlier reading\n11:21:00',meeting],
                    [clock,meeting.replace(room,'Wrong room'),room]):
            self.assertFalse(resumed_pair(bad,room))

    def test_location_must_belong_to_new_answer(self):
        q, room = 'follow up', 'Sample 204'
        answer = [q, 'Arman', 'Meeting details', 'Event verified', 'Location is ' + room]
        self.assertTrue(meeting_answer([room]+answer, q, room, True))
        for wrong in ([room]+answer[:-1], answer[:-1]+['Unknown', room],
                      [q, room], answer+[q], answer[:2]+[room], [q, 'Task details']+answer[2:]):
            self.assertFalse(meeting_answer(wrong, q, room, True))

    def test_partial_marker_never_proves_audio_or_tool_identity(self):
        labels = ['Partial result','Phone task','1 of 2 sources checked','Saved notes · 12:01',
                  'Private fixture','Next meeting','Pending','Resume phone task','Cancel phone task']
        with patch('verify_phone_research.foreground_labels', side_effect=[(13,labels),(17,labels)]):
            report = read_recovery('mock','phone',prompt=lambda _:None)
        self.assertEqual(report['visible_counts']['remaining'], 1)
        self.assertNotIn('Private', str(report))
        self.assertNotIn('Saved notes', str(report))
        self.assertEqual(report['audio'], 'unverified')
        self.assertIsNone(partial_restart((13,labels),(13,labels)))
        for stale in [labels[1:],labels[:-1],labels+labels,
                      labels[:3]+['Local time · Earlier reading']+labels[4:],
                      labels[:2]+['2 of 2 sources checked']+labels[3:],
                      ['Partial result · Earlier check']+labels[1:]]:
            self.assertIsNone(partial_restart((13,labels),(17,stale)))
