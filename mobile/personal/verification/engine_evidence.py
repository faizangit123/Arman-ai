'''Inspect one foreground Android AI Engine panel. No voice or user content stored.'''
from dataclasses import dataclass
import re

MODELS = {'SmolLM2 360M', 'SmolLM2 1.7B', 'Qwen2.5 0.5B', 'Qwen3 1.7B', 'Qwen3 4B'}


@dataclass(frozen=True)
class Completion:
    engine: str
    task: str
    register: str
    validation: str

    @staticmethod
    def read(label):
        fields = label.split(" · ")
        if len(fields) not in (3, 4) or fields[0] not in MODELS:
            return None
        engine, task, register, *status = fields
        if task not in {'short', 'chat', 'document', 'plan'} or register not in {'en', 'hi', 'mixed'}:
            return None
        if status and status[0] not in {'validated', 'withheld'}:
            return None
        return Completion(engine, task, register, status[0] if status else 'not measured')


@dataclass(frozen=True)
class EnginePanel:
    decision: Completion | None
    answer: Completion | None

    @classmethod
    def read(cls, labels):
        groups = [row for row in labels if row.startswith("Mode · ")]
        if len(groups) != 1:
            return None
        parts = re.fullmatch(r"Mode · Automatic\nLast decision · ([^\n]+)\nLast response · ([^\n]+)", groups[0])
        if not parts:
            return None
        values = [None if item == 'None this session' else Completion.read(item) for item in parts.groups()]
        if any(value is None and raw != 'None this session' for value, raw in zip(values, parts.groups())):
            return None
        if values[0] and values[0].task != 'plan' or values[1] and values[1].task == 'plan':
            return None
        return cls(*values)

    def observed_after(self, start, engine, lang):
        # A cached preference, retained panel or loaded probe is insufficient.
        return bool(start == EnginePanel(None, None) and self.decision and self.answer and
                    self.decision.engine == self.answer.engine == engine and
                    self.decision.register == self.answer.register == lang and
                    self.answer.validation == 'validated')


@dataclass(frozen=True)
class ListeningPanel:
    """Only the pending foreground review. Never an acoustic or approval result."""
    engine: str
    language: str
    load: str
    first_callback: int
    recognition: int
    decision: int
    generation: int
    synthesis: int
    completion: int

    @classmethod
    def read(cls, labels):
        panel = EnginePanel.read(labels)
        if not panel or not panel.decision or not panel.answer:
            return None
        if panel.answer.task != 'chat' or panel.answer.validation != 'validated':
            return None
        headers = [line for line in labels if line.endswith(' ms to playback callback')]
        durations = [line for line in labels if ' · Recognition ' in line and ' · Playback complete ' in line]
        if len(headers) != 1 or len(durations) != 1:
            return None
        heading = re.fullmatch(r'(.+) · (hi|mixed|en) · (\d{1,6}) ms to playback callback', headers[0])
        timing = re.fullmatch(
            r'(Model load|Resident model) · Recognition (\d{1,6}) ms · Decision (\d{1,6}) ms · '
            r'Reply (\d{1,6}) ms · Synthesis (\d{1,6}) ms · Playback complete (\d{1,6}) ms after recognition',
            durations[0])
        if not heading or not timing:
            return None
        engine, lang, first = heading.groups()
        if (engine == 'SmolLM2 360M' or engine != panel.answer.engine or engine != panel.decision.engine
                or lang != panel.answer.register or lang != panel.decision.register):
            return None
        load, *stages = timing.groups()
        row = cls(engine, lang, load, int(first), *map(int, stages))
        # Synthesis and planning use the app monotonic clock. Acquisition
        # and UI work can add time outside the measured intervals.
        elapsed = row.first_callback - row.recognition
        if (elapsed <= 0 or row.recognition > 30000 or row.completion < elapsed or
                row.decision + row.generation + row.synthesis > elapsed + 5):
            return None
        return row
