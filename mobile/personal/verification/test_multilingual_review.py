import unittest
from verification.multilingual_review import score, comparison, TASKS


class Panel(unittest.TestCase):
    def setUp(self):
        self.cells=[]
        for engine in ('four','2507','phi4mini'):
            for case in TASKS:
                self.cells.append(dict(case=case,model=engine,lang='en',raw_ms=70,raw_incomplete=False,
                    attempts={'first':'a','raw':'a','candidate':'a'},
                    delivery={arm:dict(visible=False,eligible=False,elapsed=900,caption=None,
                                       denied=False,failure='deadline')
                              for arm in ('current','plannerOff','frozen','off')}))

    def test_deadlines_and_typed_limits_never_count_as_usable_speech(self):
        sample=self.cells[0]
        sample['raw_incomplete']=True
        sample['attempts']['current']='a'
        sample['delivery']['current'].update(visible=True,failure=None)
        report=score(self.cells,{'a':'GRUF'})['four']['en']
        self.assertEqual(report['current'],0)
        self.assertEqual(report['raw'],8)
        self.assertEqual(report['lost_good'],9)
        self.assertEqual(report['other_visible'],1)
        self.assertEqual(report['deadline'],8)
        with self.assertRaises(ValueError):
            score(self.cells,{'a':'GGUF'})

    def test_compare_arms_without_pooling_answers(self):
        c=self.cells[2]
        c['delivery']['current'].update(eligible=True,visible=True,failure=None,caption=170)
        c['attempts']['current']='a'
        table=comparison(self.cells,{'a':'GRUF'})
        self.assertEqual(table['four']['handler']['gains'],[c['case']])
        self.assertEqual(table['four']['current']['useful_caption'],[170,170])
        self.assertEqual(table['2507']['engine']['losses'],[c['case']])
        self.assertEqual(table['2507']['handler']['losses'],[])
        self.assertIsNone(table['phi4mini']['current']['useful_caption'])
        self.assertEqual(table['four']['current']['elapsed'],[900,900])
        with self.assertRaises(ValueError):
            comparison(self.cells[:-1],{'a':'GRUF'})
