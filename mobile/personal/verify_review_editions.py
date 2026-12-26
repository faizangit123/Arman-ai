"""Check permissions and component visibility in the built x86_64 review pair."""
import argparse
import hashlib
import json
import zipfile
import os
import re
import subprocess
from pathlib import Path


def manifest(edition):
    directory = Path(__file__).resolve().parents[2] / "design/v6/review-apks"
    apk = directory / ("Arman-V7-" + edition + "-emulator.apk")
    aapt = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0" / (
        "aapt.exe" if os.name == "nt" else "aapt")
    return subprocess.check_output(
        [str(aapt), "dump", "xmltree", str(apk), "AndroidManifest.xml"],
        text=True, encoding="utf-8", errors="replace")


def current_modules(mapping, directory, required):
    sources, contents = mapping["sources"], mapping["sourcesContent"]
    if len(sources) != len(contents):
        raise AssertionError("Source map is incomplete")
    found = set()
    for source, bundled in zip(sources, contents):
        path = source.replace("\\", "/")
        if (path.endswith("checkoutEntry.tsx") or
                re.search(r'(?:^|/)verification/(?:.*/)?[^/]+\.(?:[cm]?[jt]sx?|json)$', path, re.I) or
                re.search(r'(?:^|/)[^/]+\.test\.[cm]?[jt]sx?$', path, re.I)):
            raise AssertionError("Fixture or frozen comparator bundled")
        if not re.fullmatch(r"/?(?:intelligence/)?[\w.-]+\.tsx?", path):
            continue
        name = path.lstrip("/")
        if name in found or not isinstance(bundled, str):
            raise AssertionError("Duplicate or unreadable source " + name)
        file = directory / name
        if not file.is_file() or file.read_text(encoding="utf8").strip() != bundled.replace("\r\n", "\n").strip():
            raise AssertionError("Source mismatch for " + name)
        found.add(name)
    if required - found:
        raise AssertionError("Missing production modules " + ", ".join(sorted(required - found)))
    return found


def native_payload(archive, edition):
    """Fingerprint actual compiled Android application code, independent of Metro."""
    entries = [item for item in archive.infolist() if item.filename.lower().endswith('.dex')]
    if not entries or len({item.filename for item in entries}) != len(entries):
        raise AssertionError('Missing or duplicate Android bytecode')
    required = {b'ArmanGenerationChunk', b'freeGeneration', b'workersGeneration', b'generationEligibility', b'cancelGeneration', b'generationAvailable',
                b'reserveChannel', b'revokeChannel', b'notificationReply', b'communicate',
                b'questionTiming', b'readQuestion', b'stopQuestion', b'completedVoicePath',
                b'Lai/arman/personal/SpeechSession;', b'ArmanSpeechStarted', b'ArmanSpeechRange',
                b'ArmanVoiceStopped', b'offlineLanguage', b'offlineVoiceStatus', b'voicePath', b'optionalModelPath',
                b'Lai/arman/personal/SpeechSession$Probe;', b'ArmanModelProgress',
                b'outputLost', b'recheckOutput', b'onAudioDevicesRemoved', b'lastFrame'}
    required.update({b'workersModelEligibility', b'@cf/google/gemma-4-26b-a4b-it',
                     b'@cf/meta/llama-3.3-70b-instruct-fp8-fast', b'zdr'})
    required.update({b'openPublicSource', b'voiceFile', b'releaseWorkspace',
                     b'Lai/arman/personal/VoiceFiles;', b'Lai/arman/personal/ArmanStage;'})
    orb = b'Lai/arman/personal/CompanionOrb;'
    if edition == 'full':
        required.update({orb, b'reflow', b'setMood'})
    signatures = {}
    for entry in entries:
        if not re.fullmatch(r'classes(?:[2-9]|[1-9][0-9]+)?\.dex', entry.filename):
            raise AssertionError('Unknown Android bytecode location')
        data = archive.read(entry)
        if not data.startswith(b'dex\n'):
            raise AssertionError('Invalid Android bytecode')
        if edition == 'shared' and orb + b'\0' in data:
            raise AssertionError('Shared contains the Full floating orb')
        signatures[entry.filename] = hashlib.sha256(data).digest()
        required = {key for key in required if key + b'\0' not in data}
    if required:
        raise AssertionError('Missing native methods ' + ', '.join(sorted(key.decode() for key in required)))
    return signatures


def check_native(edition, archive, unsigned):
    with zipfile.ZipFile(unsigned) as reference:
        if native_payload(reference, edition) != native_payload(archive, edition):
            raise AssertionError('Signed Android bytecode differs from Gradle for ' + edition)
    print(edition, 'signed DEX matches Gradle and contains speech session, communication and research markers')


def optional_catalogue(policy, native):
    """Compare local policy to the exact allowlist in the Android loader."""
    rows = json.loads(policy.split("export const catalogue=", 1)[1].split(" as const", 1)[0])
    if not rows or rows[0][0] != "base":
        raise AssertionError("Missing offline fallback")
    expected = {}
    for key, _, repo, revision, filename, size, digest, _ in rows[1:]:
        if (key in expected or key == "base" or not re.fullmatch(r"[0-9a-f]{40}", revision)
                or not re.fullmatch(r"[0-9a-f]{64}", digest) or type(size) is not int or size <= 0
                or not re.fullmatch(r"[\w.-]+/[\w.-]+", repo)
                or not re.fullmatch(r"[\w.-]+\.gguf", filename)):
            raise AssertionError("Invalid optional model identity")
        url = "https://huggingface.co/" + repo + "/resolve/" + revision + "/" + filename
        expected[key] = (filename, url, str(size), digest)
    assets = re.findall(r'"(\w+)"\s+to\s+Asset\("([^"]+)",\s*"([^"]+)",\s*(\d+)L,\s*"([^"]+)"\)', native)
    if (not expected or len(assets) != len(expected) or
            {key: (name, url, size, sha) for key, name, url, size, sha in assets} != expected):
        raise AssertionError("Optional model allowlist differs between JS and Android")
    return expected


def check_optional_assets(directory, archive):
    pins = optional_catalogue((directory / "adaptive.ts").read_text(encoding="utf8"),
                              (directory / "android/app/src/main/java/ai/arman/personal/PhoneModels.kt").read_text(encoding="utf8"))
    markers = {item.encode("ascii") + b"\0" for name, url, _, digest in pins.values() for item in (name, url, digest)}
    for entry in archive.infolist():
        if entry.filename.endswith(".dex"):
            data = archive.read(entry)
            markers = {m for m in markers if m not in data}
    if markers:
        raise AssertionError("Signed Android loader is missing optional catalogue markers")
    print(len(pins), "optional model identities match JS and Kotlin with URL and digest markers in DEX")


def check_bundle(edition, archive):
    directory = Path(__file__).resolve().parent
    generated = directory / "android/app/build/generated"
    unsigned = generated.parent / 'outputs/apk' / edition / 'release' / ('app-' + edition + '-release-unsigned.apk')
    check_native(edition, archive, unsigned)
    check_optional_assets(directory, archive)
    variant = "createBundle" + edition.capitalize() + "ReleaseJsAndAssets"
    bundle = generated / "assets" / variant / "index.android.bundle"
    if archive.read("assets/index.android.bundle") != bundle.read_bytes():
        raise AssertionError("APK differs from generated bundle in " + edition)
    path = generated / "sourcemaps/react" / (edition + "Release") / "index.android.bundle.map"
    required = set("""
        App.tsx intelligence/androidOnline.ts intelligence/publicEvidence.ts intelligence/freeOnline.ts intelligence/routes.ts intelligence/reviewed.ts MobileEngine.tsx ServiceCheck.tsx PrivatePanels.tsx privateSession.ts OfflineLanguagePanel.tsx offlineLanguage.ts calendarRequest.ts EventComposer.tsx dialogue.ts draftReview.ts communication.ts
        mission.ts channelProof.ts conversationEvidence.ts allocation.ts allocationChange.ts tripObservations.ts briefingFacts.ts readTask.ts spokenForm.ts understanding.ts semanticReply.ts adaptive.ts qualification.ts PhoneTrialPanel.tsx
        PhoneModelPanel.tsx onDevice.ts contextFacts.ts productReview.ts phoneTrial.ts presence.ts
        assistant.ts turnTiming.ts goalPlan.ts marketplace.ts conversationPlan.ts webResearch.ts
        liveResearch.ts meaning.ts deviceCall.ts deviceLimits.ts companionTurn.ts goalRunner.ts forecastRain.ts
        useAssistantWindow.ts audioEvidence.ts MemoryLibrary.tsx memoryReview.ts DayAgenda.tsx
        GoalCenter.tsx meetingAlerts.ts meetingPrep.ts goalTools.ts nextAction.ts meaningCheck.ts
        replyDelivery.ts reminderDialogue.ts researchGroup.ts reviewRecovery.ts withdrawReview.ts
        spokenQuantity.ts voiceSession.ts Signature.tsx Ivory.tsx conversational.ts
        scheduleRecovery.ts reminderEdit.ts revisedClock.ts ReminderList.tsx ReminderStudio.tsx
        VoiceStage.tsx ivoryLogic.ts
    """.split())
    matched = current_modules(json.loads(path.read_bytes()), directory, required)
    print(edition, len(matched), "production sources match the map and APK bundle matches Gradle")


def isolated_assets(names):
    # Synthetic cases contain complete prompts and can never ship as
    # application data. The bundle map alone cannot account for assets
    # copied into a package by a native build step.
    seen = set()
    for name in names:
        path = name.replace("\\", "/").lower()
        if path in seen and (path.startswith("assets/") or path.startswith("lib/")):
            raise AssertionError("Duplicate runtime asset")
        seen.add(path)
        # Diagnostic records include raw synthetic drafts and private
        # model reasoning. Never ship them, even in a localized resource
        # folder or a renamed top-level trace.
        if path.endswith((".jsonl", ".ndjson", ".log")):
            raise AssertionError("Diagnostic trace in review package")
        if not path.startswith(("assets/", "res/raw/", "res/raw-")):
            continue
        parts = path.split("/")
        if ("verification" in parts or ".." in parts or
                parts[-1] in {"multilingual.json", "independent-flags.json", "direct-results.json",
                               "partial.jsonl", "languagecases.mjs", "worker.log"} or
                path.endswith((".gguf.part", ".safetensors", ".onnx.part"))):
            raise AssertionError("Unexpected evaluation data or incomplete model in review package")


def standalone_assets(edition, current=False):
    directory = Path(__file__).resolve().parents[2] / "design/v6/review-apks"
    apk = directory / ("Arman-V7-" + edition + "-emulator.apk")
    with zipfile.ZipFile(apk) as z:
        isolated_assets(z.namelist())
        name = "assets/SmolLM2-360M-Instruct-Q4_K_M.gguf"
        expected = "2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2"
        if [p for p in z.namelist() if p.lower().endswith(".gguf")] != [name]:
            raise AssertionError("Missing or unexpected phone model in " + edition)
        if z.getinfo(name).file_size != 270590880 or z.getinfo("assets/index.android.bundle").file_size < 100000:
            raise AssertionError("Invalid GGUF or missing local JavaScript bundle")
        if current:
            check_bundle(edition, z)
        h = hashlib.sha256()
        with z.open(name) as source:
            for chunk in iter(lambda: source.read(1048576), b""):
                h.update(chunk)
        if h.hexdigest() != expected:
            raise AssertionError("Phone model digest mismatch in " + edition)
        print(edition, "bundled SmolLM2 digest and offline JavaScript verified")


def check(current=False):
    for edition in ("full", "shared"):
        standalone_assets(edition, current)
    full, shared = manifest("full"), manifest("shared")
    for name in ("android.permission.SYSTEM_ALERT_WINDOW", "android.permission.SEND_SMS",
                 "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
                 "ai.arman.personal.MailAlerts", "ai.arman.personal.StopOneReply",
                 "ai.arman.personal.FloatingAssistant"):
        if name not in full or name in shared:
            raise AssertionError("Edition mismatch for " + name)
    parts = re.split(r"(?m)^\s*E: ", full)
    for kind, name in (("receiver", "StopOneReply"), ("service", "MailAlerts")):
        blocks = [part for part in parts if part.startswith(kind + " ") and
                  '"ai.arman.personal.' + name + '"' in part]
        if len(blocks) != 1 or not re.search(
                r"android:exported\([^)]*\)=\(type 0x12\)0x0\b", blocks[0]):
            raise AssertionError("Expected exactly one non-exported " + name)
        if name == "MailAlerts" and "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE" not in blocks[0]:
            raise AssertionError("Missing listener permission")
    print("Full receiver and permission-bound listener are private. Shared excludes both, SMS send and overlay.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--current-sources", action="store_true",
                        help="Compare the APK to Gradle bytecode, local assets and all top-level Metro TypeScript sources")
    check(parser.parse_args().current_sources)
