import unittest
from verification.direct_review import checked_extract


class ExtractionEvidence(unittest.TestCase):
    def test_direct_fact_needs_completed_review_and_a_caption(self):
        record=dict(returned=True,bound=True,saved=True,returnedToCaption=True,
            route=dict(target='dialogue'),captionMs=410,attempts=0,published='Satin finish',
            receipt='No tool requested',stages=[
                dict(stage='evidence',reason='recall',sources=[2]),
                dict(stage='writer',reason='activity',sources=[2]),
                dict(stage='extract',reason='activity'),
                dict(stage='meaning',reason='supported'),
                dict(stage='validated')])
        self.assertEqual(checked_extract(record),'activity')
        for patch in (dict(returnedToCaption=False),dict(saved=False),dict(chatFailure='timeout'),
                      dict(deniedPort=True),dict(attempts=1),dict(injected=True),dict(fact='answerGap'),
                      dict(stages=record['stages'][:-1]),dict(stages=list(reversed(record['stages'])))):
            self.assertIsNone(checked_extract({**record,**patch}))
