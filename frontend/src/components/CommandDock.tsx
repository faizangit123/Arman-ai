import { useEffect, useRef, useState } from "react";
import { ArrowUp, AudioLines, Mic, Square } from "lucide-react";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";

export function CommandDock({
  profile,
  disabled,
  onSend,
  onError,
  onListen,
}: {
  profile: number;
  disabled: boolean;
  onSend: (s: string) => void;
  onError: (s: string) => void;
  onListen: (b: boolean) => void;
}) {
  const [text, setText] = useState(""),
    [review, setReview] = useState(false);
  const field = useRef<HTMLInputElement>(null),
    down = useRef(0),
    wasActive = useRef(false);
  const voice = useVoiceRecorder(
    profile,
    (s) => {
      setText(s);
      setReview(true);
      field.current?.focus();
    },
    onError,
  );
  useEffect(() => {
    onListen(voice.mode === "recording");
  }, [voice.mode, onListen]);
  useEffect(() => {
    if (disabled && voice.mode === "recording") voice.stop();
  }, [disabled, voice.mode]);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      ) {
        e.preventDefault();
        field.current?.focus();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  const recording = voice.mode === "recording",
    waiting = voice.mode === "transcribing";
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim() && !disabled) {
      onSend(text.trim());
      setText("");
      setReview(false);
    }
  }
  return (
    <div className="command-area">
      <form className="dock" onSubmit={submit}>
        <button
          className={"mic " + (recording ? "recording" : "")}
          aria-label={recording ? "Stop recording" : "Record voice command"}
          type="button"
          disabled={disabled || waiting}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            down.current = performance.now();
            wasActive.current = recording;
            if (!recording) void voice.start();
          }}
          onPointerUp={() => {
            if (wasActive.current || performance.now() - down.current > 350)
              voice.stop();
          }}
          onPointerCancel={voice.stop}
          onClick={(e) => {
            if (e.detail === 0) {
              if (recording) voice.stop();
              else void voice.start();
            }
          }}
        >
          {recording ? <Square size={16} /> : <Mic size={19} />}
        </button>
        <input
          ref={field}
          aria-label="Command"
          value={text}
          disabled={disabled || waiting}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            disabled
              ? "Commands are paused or unavailable"
              : recording
                ? "Listening…"
                : waiting
                  ? "Transcribing locally…"
                  : "Ask Arman to do something…"
          }
        />
        {recording && (
          <AudioLines
            style={{ transform: "scaleY(" + (0.5 + voice.level) + ")" }}
          />
        )}
        <button
          className="send"
          aria-label="Send command"
          disabled={!text.trim() || disabled}
        >
          <ArrowUp size={19} />
        </button>
      </form>
      <div className="dock-foot">
        <span>
          <i className="tiny-led" />{" "}
          {review
            ? "Review transcription, then send · "+voice.duration+" ms"
            : recording
              ? "Recording · release hold or tap to stop"
              : "Voice & text input"}
        </span>
        <span>
          <kbd>/</kbd> Focus command
        </span>
      </div>
    </div>
  );
}
