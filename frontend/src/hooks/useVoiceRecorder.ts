import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

export function useVoiceRecorder(
  profile: number,
  onText: (text: string) => void,
  onError: (message: string) => void,
) {
  const [mode, setMode] = useState<
    "idle" | "starting" | "recording" | "transcribing"
  >("idle");
  const [duration,setDuration]=useState<number>();
  const [level, setLevel] = useState(0);
  const recorder = useRef<MediaRecorder>(),
    alive = useRef(true),
    stopPending = useRef(false),
    busy = useRef(false);
  const context = useRef<AudioContext>(),
    frame = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout>>();
  const stream = useRef<MediaStream>();
  function release() {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    if (context.current && context.current.state !== "closed")
      void context.current.close();
    if (alive.current) setLevel(0);
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    };
  }, []);
  function stop() {
    stopPending.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }
  async function start() {
    if (busy.current) return;
    busy.current = true;
    stopPending.current = false;
    setMode("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: {echoCancellation:true,noiseSuppression:true,autoGainControl:true} });
      if (!alive.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const rec = new MediaRecorder(media);
      recorder.current = rec;
      const parts: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      rec.onstop = async () => {
        release();
        if (!alive.current) return;
        setMode("transcribing");
        const form = new FormData();
        form.append(
          "file",
          new Blob(parts, { type: rec.mimeType }),
          "command.audio",
        );
        try {
          const r = await api<{ text: string; transcription_ms:number }>("/voice", profile, form);
          if (alive.current) {
            setDuration(r.transcription_ms);
            if (r.text) onText(r.text);
            else onError("No speech detected. Try again.");
          }
        } catch (e) {
          if (alive.current) onError((e as Error).message);
        } finally {
          busy.current = false;
          if (alive.current) setMode("idle");
        }
      };
      context.current = new AudioContext();
      const analyser = context.current.createAnalyser();
      analyser.fftSize = 256;
      context.current.createMediaStreamSource(media).connect(analyser);
      const samples = new Uint8Array(analyser.frequencyBinCount);
      const meter = () => {
        analyser.getByteFrequencyData(samples);
        setLevel(samples.reduce((a, b) => a + b, 0) / samples.length / 96);
        frame.current = requestAnimationFrame(meter);
      };
      rec.start();
      setMode("recording");
      meter();
      timer.current = setTimeout(stop, 60000);
      if (stopPending.current) stop();
    } catch {
      release();
      busy.current = false;
      if (alive.current) {
        setMode("idle");
        onError(
          "Microphone unavailable. Check browser permission or type your command.",
        );
      }
    }
  }
  return { mode, level,duration, start, stop };
}
