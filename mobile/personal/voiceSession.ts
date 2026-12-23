export type CaptureStatus = 'ready' | 'denied' | 'muted' | 'locked' | 'background';
export type VoiceStop = 'window' | 'route' | 'locked' | 'muted' | 'revoked' | 'unavailable' | 'hide' | 'quit';

// The microphone belongs to a foreground session. An async permission result,
// delayed recognizer retry or speech boundary cannot renew a cancelled session.
export class VoiceSession {
  private generation = 0;
  private pending = false;

  begin() {
    if (this.pending) return;
    this.pending = true;
    return ++this.generation;
  }

  owns(token: number) {
    return token === this.generation;
  }

  finishStart(token: number) {
    if (this.owns(token)) this.pending = false;
  }

  cancel() {
    ++this.generation;
    this.pending = false;
  }

  async check(read: () => Promise<CaptureStatus>, stillActive: () => boolean) {
    const token = this.generation;
    if (!stillActive()) return;
    const status = await read();
    return this.owns(token) && stillActive() ? status : undefined;
  }
}

export function microphoneIssue(status: CaptureStatus) {
  if (status === 'muted') return 'Android has muted the microphone. Turn microphone access on or use the keyboard.';
  if (status === 'denied') return 'Microphone access is off. Allow it in Android settings, or continue by typing.';
  return '';
}

export function closesPanel(reason: VoiceStop) {
  return reason === 'hide' || reason === 'quit' || reason === 'revoked' || reason === 'unavailable';
}

// ReactActivity changes theme by recreating its root. Serialize the existing
// encrypted checkpoint across roots without persisting microphone state.
export class ConversationWrites {
  private tail: Promise<void> = Promise.resolve();
  write(save: () => Promise<void>) {
    const result = this.tail.then(save);
    this.tail = result.catch(() => {});
    return result;
  }
  read<T>(load: () => Promise<T>) {
    return this.tail.then(load);
  }
}
