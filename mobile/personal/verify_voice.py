"""Test actual speech input on a disposable emulator with a token-protected gRPC microphone.

Uses host-generated 16 kHz mono PCM WAVs and emulator_controller protobuf bindings in
.arman-android/voice-audio. Install grpcio in the test interpreter. The release app
contains no test speech input. Use the same adb, serial and APK arguments as verify_meeting.
"""
import os
from pathlib import Path
import re
import sys
import time
import wave

wait_for_wake = "--wake" in sys.argv
hinglish = "--hinglish" in sys.argv
if hinglish:
    sys.argv.remove("--hinglish")
split_request = "--split" in sys.argv
if split_request:
    sys.argv.remove("--split")
if wait_for_wake:
    sys.argv.remove("--wake")
from verify_meeting import open_composer
from verify_meeting import account, calendar_uri, call, content, find, install_release, package, provider, reduced_motion, reset_activity, shell, stamp, tap, top


def inject(name,continuation=None):
    import grpc
    audio = Path(".arman-android/voice-audio").resolve()
    sys.path.insert(0, str(audio))
    import emulator_controller_pb2 as wire
    from emulator_controller_pb2_grpc import EmulatorControllerStub
    discovery = Path(os.environ["LOCALAPPDATA"]) / "Temp/avd/running"
    for ini in discovery.glob("pid*.ini"):
        keys = dict(line.split("=", 1) for line in ini.read_text().splitlines() if "=" in line)
        if keys.get("grpc.port") == "8562" and keys.get("grpc.token"):
            break
    else:
        raise RuntimeError("Start the test emulator with -grpc 8562 -grpc-use-token.")
    with wave.open(str(audio / (name + ".wav")), "rb") as wav:
        assert (wav.getnchannels(), wav.getframerate(), wav.getsampwidth()) == (1, 16000, 2)
        samples = b"\0" * 8000 + wav.readframes(wav.getnframes())
    if continuation:
        # The microphone receives one continuous stream, including a natural
        # two-and-a-half-second pause across Android recognition boundaries.
        with wave.open(str(audio/(continuation+'.wav')),'rb') as second:
            samples+=b"\0"*80000+second.readframes(second.getnframes())
    samples+=b"\0"*32000
    # A recognizer may briefly close the mic between segments. Emulate wall-clock
    # playback so that transition cannot block the entire gRPC write.
    fmt = wire.AudioFormat(samplingRate=16000, format=wire.AudioFormat.AUD_FMT_S16, mode=wire.AudioFormat.MODE_REAL_TIME)
    print(time.strftime('%H:%M:%S'), 'Playing', name, 'into the virtual microphone.', flush=True)
    def packets():
        for offset in range(0, len(samples), 640):
            yield wire.AudioPacket(format=fmt, audio=samples[offset:offset+640])
            time.sleep(.020)  # 320 mono samples at 16 kHz
    with grpc.insecure_channel("127.0.0.1:8562") as channel:
        EmulatorControllerStub(channel).injectAudio(packets(), timeout=25,
            metadata=(("authorization", "Bearer " + keys["grpc.token"]),))


def prepare_audio():
    # Load the native gRPC and protobuf modules before opening a short listening window.
    import grpc
    sys.path.insert(0, str(Path(".arman-android/voice-audio").resolve()))
    import emulator_controller_pb2_grpc


def check():
    prepare_audio()
    install_release()
    for permission in ("READ_CALENDAR","POST_NOTIFICATIONS","RECORD_AUDIO"):
        shell("pm", "grant", package, "android.permission." + permission)
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + account, "--bind", "calendar_displayName:s:Voice release check",
            "--bind", "calendar_access_level:i:700", "--bind", "ownerAccount:s:" + account,
            "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", provider + "/calendars", "--projection", "_id", "--where", "account_name='" + account + "'")
    calendar_id = re.search(r"_id=(\d+)", row)[1]
    try:
        begin = (int(shell("date", "+%s")) + 240) * 1000
        room = "Maple room " + stamp
        content("insert", provider + "/events", "--bind", "calendar_id:i:" + calendar_id,
                "--bind", "title:s:Planning session", "--bind", "dtstart:l:" + str(begin),
                "--bind", "dtend:l:" + str(begin+1800000), "--bind", "eventTimezone:s:UTC",
                "--bind", "eventLocation:s:" + room)
        reset_activity()
        pid = shell("pidof", package).split()[0]
        if wait_for_wake:
            tap("Open menu", exact_text=True)
            tap("Settings", exact_text=True)
        tap("Listen for “Hey Arman”" if wait_for_wake else "Speak to Arman", True, exact_text=True)
        # The emulator can drop audio while opening the virtual microphone for
        # the first time. Start playback after its first silent window closes.
        for _ in range(100):
            log = call("logcat", "-d", "--pid=" + pid, "-s", "ExpoSpeechService")
            if log.count("Start recognition.") >= 2:
                break
            time.sleep(.2)
        else:
            raise AssertionError("Android did not reopen the microphone after silence.")
        # The start log precedes Android opening the input device. Allow one
        # audio buffer to settle before the recording's own silent pre-roll.
        time.sleep(.35)
        def wait_for_next_turn(words):
            for _ in range(100):
                log = call("logcat", "-d", "--pid=" + pid, "-s", "ExpoSpeechService")
                heard=re.search(r'transcript=[^\n,]*'+re.escape(words),log,re.I)
                if heard and "Start recognition." in log[heard.end():]:
                    return
                time.sleep(.2)
            raise AssertionError("Android did not start a follow-up recognition turn.")
        if wait_for_wake:
            inject("wake")
            wait_for_next_turn("arm")
        if split_request:
            inject("prefix","suffix")
        else:
            inject("start")
        wait_for_next_turn("meeting")
        # A recording window also runs during playback to hear an interruption.
        # Give the ordinary follow-up only after Android has finished speaking.
        find("I’ll check your calendar", attempts=5)
        find("Listening", exact_text=True, attempts=8)
        inject("mixedLocation" if hinglish else "location")
        top()
        try:
            find("It’s at " + room + ".", exact_text=True, attempts=5)
        except AssertionError:
            # A voice answer can leave the live panel when TTS ends. Check the
            # exchange from this specific session in its durable conversation.
            # A unique event location prevents an earlier run from passing.
            if wait_for_wake:
                raise
            try:
                tap("End voice conversation", exact_text=True, attempts=1)
            except AssertionError:
                pass
            open_composer()
            find("It’s at " + room + ".", exact_text=True, attempts=3)
        print("Two virtual-microphone turns passed using", "wake-word entry." if wait_for_wake else "tap-to-talk entry.",
              "The follow-up contained no wake phrase.", "Mixed Hindi/English." if hinglish else "English.")
        if wait_for_wake:
            time.sleep(34)
        else:
            shell("input", "keyevent", "KEYCODE_HOME")
            shell("am", "start", "-W", "-n", package + "/.MainActivity")
        find("Speak to Arman", True, exact_text=True)
        print("Voice session closed after", "inactivity." if wait_for_wake else "backgrounding.")
    finally:
        content("delete", calendar_uri, "--where", "_id=" + calendar_id)

if __name__ == "__main__":
    with reduced_motion(): check()
