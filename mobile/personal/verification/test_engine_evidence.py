import unittest
from verification.engine_evidence import EnginePanel, ListeningPanel
from verification.test_plan_evidence import CARD
from verification.plan_evidence import PlanCard


class TestModelPanel(unittest.TestCase):
    def test_pending_listening_check_is_only_callback_evidence(self):
        labels = [
            "Mode · Automatic\nLast decision · Qwen3 4B · plan · mixed\nLast response · Qwen3 4B · chat · mixed · validated",
            "Qwen3 4B · mixed · 1800 ms to playback callback",
            "Resident model · Recognition 200 ms · Decision 650 ms · Reply 640 ms · Synthesis 150 ms · Playback complete 4200 ms after recognition",
        ]
        sample = ListeningPanel.read(labels)
        self.assertEqual((sample.first_callback, sample.recognition, sample.load), (1800, 200, 'Resident model'))
        for index, old, new in [(0, 'validated', 'withheld'), (0, 'chat', 'document'),
                                (1, 'Qwen3 4B', 'Qwen3 1.7B'), (1, 'mixed', 'en'),
                                (2, '4200', '500'), (2, '650', '3600'), (2, 'Resident model', 'Unknown')]:
            changed = labels.copy()
            changed[index] = labels[index].replace(old, new)
            self.assertIsNone(ListeningPanel.read(changed))
        self.assertIsNone(ListeningPanel.read(labels[:2]))
        self.assertIsNone(ListeningPanel.read(labels + [labels[1]]))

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
