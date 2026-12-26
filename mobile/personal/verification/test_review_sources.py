import tempfile
import unittest
from pathlib import Path

import io
import zipfile

from verify_review_editions import check_native, current_modules, isolated_assets


class ReviewSources(unittest.TestCase):
    def test_model_traces_never_ship_in_review_packages(self):
        for path in ('assets/four-methods.jsonl', 'assets/private/FOUR-task.JSONL',
                     'res/raw-hi/multilingual.json', 'four.log', 'files/diagnostic.ndjson'):
            with self.subTest(path=path), self.assertRaises(AssertionError):
                isolated_assets([path])
        isolated_assets(['assets/index.android.bundle', 'res/raw-hi/intro.json'])

    def test_signed_dex_must_match_the_same_edition_and_channel_bridge(self):
        def apk(entries):
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, 'w') as payload:
                for name, body in entries.items():
                    payload.writestr(name, body)
            buf.seek(0)
            return buf

        bridge = b'dex\nreserveChannel\0revokeChannel\0notificationReply\0communicate\0'
        bridge += b'ArmanGenerationChunk\0generationEligibility\0workersGeneration\0freeGeneration\0cancelGeneration\0generationAvailable\0'
        bridge += b'workersModelEligibility\0@cf/google/gemma-4-26b-a4b-it\0'
        bridge += b'@cf/meta/llama-3.3-70b-instruct-fp8-fast\0zdr\0'
        bridge += b'questionTiming\0readQuestion\0stopQuestion\0completedVoicePath\0'
        bridge += b'Lai/arman/personal/SpeechSession;\0ArmanSpeechStarted\0ArmanSpeechRange\0'
        bridge += b'ArmanVoiceStopped\0offlineLanguage\0offlineVoiceStatus\0voicePath\0optionalModelPath\0'
        bridge += b'Lai/arman/personal/SpeechSession$Probe;\0ArmanModelProgress\0'
        bridge += b'outputLost\0recheckOutput\0onAudioDevicesRemoved\0lastFrame\0'
        bridge += b'openPublicSource\0voiceFile\0releaseWorkspace\0'
        bridge += b'Lai/arman/personal/VoiceFiles;\0Lai/arman/personal/ArmanStage;\0'
        pair = {'classes.dex': bridge, 'classes2.dex': b'dex\nother'}
        orb = b'Lai/arman/personal/CompanionOrb;\0reflow\0setMood\0'
        for edition, body in [('shared', bridge + orb), ('full', bridge), ('full', bridge + orb.replace(b'reflow', b'old'))]:
            package = {'classes.dex': body}
            with zipfile.ZipFile(apk(package)) as signed, self.assertRaises(AssertionError):
                check_native(edition, signed, apk(package))
        with zipfile.ZipFile(apk(pair)) as signed:
            check_native('fixture', signed, apk(pair))
            for entries in [{}, {'classes.dex': bridge}, {**pair, 'classes2.dex': b'dex\nstale'},
                            {**pair, 'assets/alt.dex': bridge}]:
                with self.assertRaises(AssertionError):
                    check_native('fixture', signed, apk(entries))
        for bad in (bridge.replace(b'openPublicSource', b'openPublicSourceLater'),
                    bridge.replace(b'voiceFile', b'oldFile'), b'dex\nother', bridge.replace(b'reserveChannel', b'old'), bridge[4:],
                    bridge.replace(b'workersModelEligibility',b'missingModelCheck'),
                    bridge.replace(b'@cf/meta/llama-3.3-70b-instruct-fp8-fast',b'other'),
                    bridge.replace(b'zdr',b'other'),
                    bridge.replace(b'workersGeneration', b'workersGenerationDisabled'),
                    bridge.replace(b'generationEligibility', b'otherEligibility'),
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

    def test_release_catalogue_must_match_the_actual_source_and_cannot_use_a_fixture(self):
        with tempfile.TemporaryDirectory() as work:
            path=Path(work)
            (path/'intelligence').mkdir()
            source='intelligence/reviewed.ts'
            (path/source).write_text('export const reviews=[];', encoding='utf8')
            required={source}
            data={'sources':['/'+source], 'sourcesContent':['export const reviews=[];']}
            self.assertEqual(current_modules(data,path,required),required)
            for change in ({'sources':['/verification/'+source]}, {'sourcesContent':['stale grade']},
                           {'sources':['/intelligence/not-reviewed.ts']}):
                with self.assertRaises(AssertionError):
                    current_modules({**data,**change},path,required)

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
