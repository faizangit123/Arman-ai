import unittest
from verification.offline_status import offline_status


class OfflineStatus(unittest.TestCase):
    def test_output_and_input_never_supply_each_others_proof(self):
        listed = 'Android lists an offline voice for en-US.'
        recognition = 'Android lists en-US for offline recognition.'
        unknown = 'Android could not verify the installed voices.'
        self.assertIsNone(offline_status([listed, unknown], 'recognition', 'en-US'))
        self.assertIsNone(offline_status([recognition], 'output', 'en-US'))
        self.assertIsNone(offline_status([listed, recognition], 'output', 'hi-IN'))
        self.assertEqual(offline_status([unknown, recognition], 'output', 'en-US'), 'unknown')
        self.assertEqual(offline_status([listed, recognition], 'recognition', 'en-US'), recognition)
        self.assertEqual(offline_status([recognition, listed], 'output', 'en-US'), 'installed')
        with self.assertRaises(ValueError):
            offline_status([listed, unknown], 'output', 'en-US')
