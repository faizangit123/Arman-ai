import tempfile
import unittest
from pathlib import Path

import io
import zipfile

from verify_review_editions import check_native, current_modules, isolated_assets


class ReviewSources(unittest.TestCase):
    def test_signed_dex_must_match_the_same_edition_and_channel_bridge(self):
        def apk(entries):
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, 'w') as payload:
                for name, body in entries.items():
                    payload.writestr(name, body)
            buf.seek(0)
            return buf

        bridge = b'dex\nreserveChannel\0revokeChannel\0notificationReply\0communicate\0'
        bridge += b'questionTiming\0readQuestion\0stopQuestion\0completedVoicePath\0'
        bridge += b'Lai/arman/personal/SpeechSession;\0ArmanSpeechStarted\0ArmanSpeechRange\0'
        bridge += b'ArmanVoiceStopped\0offlineLanguage\0offlineVoiceStatus\0voicePath\0optionalModelPath\0'
        bridge += b'Lai/arman/personal/SpeechSession$Probe;\0ArmanModelProgress\0'
        bridge += b'outputLost\0recheckOutput\0onAudioDevicesRemoved\0lastFrame\0'
        pair = {'classes.dex': bridge, 'classes2.dex': b'dex\nother'}
        with zipfile.ZipFile(apk(pair)) as signed:
            check_native('fixture', signed, apk(pair))
            for entries in [{}, {'classes.dex': bridge}, {**pair, 'classes2.dex': b'dex\nstale'},
                            {**pair, 'assets/alt.dex': bridge}]:
                with self.assertRaises(AssertionError):
                    check_native('fixture', signed, apk(entries))
        for bad in (b'dex\nother', bridge.replace(b'reserveChannel', b'old'), bridge[4:],
                    bridge.replace(b'stopQuestion', b'stopQuestionLater'),
                    bridge.replace(b'SpeechSession;', b'SpeechSessionLegacy;'),
                    bridge.replace(b'offlineVoiceStatus', b'offlineVoiceStatusOld'),
                    bridge.replace(b'ArmanSpeechRange', b'ArmanSpeechRangeLegacy'),
                    bridge.replace(b'SpeechSession$Probe;', b'SpeechSession$Unused;'),
                    bridge.replace(b'optionalModelPath', b'optionalModelPathLegacy'),
                    bridge.replace(b'outputLost', b'outputLostLegacy'),
                    bridge.replace(b'recheckOutput', b'other'),
                    bridge.replace(b'lastFrame', b'lastWord'),
                    bridge.replace(b'onAudioDevicesRemoved', b'onAudioDevicesAdded'),
                    bridge.replace(b'completedVoicePath', b'queued')):
            with zipfile.ZipFile(apk({'classes.dex': bad})) as signed:
                with self.assertRaises(AssertionError):
                    check_native('fixture', signed, apk({'classes.dex': bad}))

    def test_no_prompt_sheets_or_evaluation_data_in_android_runtime_assets(self):
        clean=['assets/index.android.bundle','lib/x86_64/libllama.so','assets/model.gguf']
        isolated_assets(clean)
        for extra in ['assets/verification/trials/example.json','res/raw/multilingual.json',
                      'assets/index.android.bundle','assets/weights.gguf.part',
                      'assets/results/INDEPENDENT-FLAGS.json',r'assets\partial.jsonl']:
            with self.assertRaises(AssertionError):
                isolated_assets(clean+[extra])

    def test_only_the_real_entry_and_unique_current_modules_count(self):
        with tempfile.TemporaryDirectory() as work:
            path = Path(work)
            (path / "App.tsx").write_text("first\nsecond\n", encoding="utf8")
            required = {"App.tsx"}
            mapping = {"sources": ["/App.tsx", "/node_modules/vendor/App.tsx"],
                       "sourcesContent": ["first\r\nsecond\n", "vendor"]}
            self.assertEqual(current_modules(mapping, path, required), required)
            for sources, contents in [
                (["/node_modules/vendor/App.tsx"], ["first\nsecond"]),
                (["/App.tsx"], ["older"]),
                (["/App.tsx"], [None]),
                (["/App.tsx"], []),
                (["/App.tsx", "/App.tsx"], ["first\nsecond"] * 2),
                (["/App.tsx", "/verification/suite/experiment.tsx"], ["first\nsecond", "case"]),
                (["/App.tsx", "/verification/languageCases.mjs"], ["first\nsecond", "case"]),
                (["/App.tsx", "/contextDispatch.test.mjs"], ["first\nsecond", "case"]),
                (["/App.tsx", "/verification/checkoutEntry.tsx"], ["first\nsecond", "fixture"]),
            ]:
                with self.assertRaises(AssertionError):
                    current_modules({"sources": sources, "sourcesContent": contents}, path, required)
