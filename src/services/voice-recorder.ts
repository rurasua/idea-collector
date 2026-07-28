// SPEC-013 - Voice recorder wrapper.
// Encapsula @react-native-voice/voice con una API basada en callbacks
// + estado, para que VoiceButton (React) sea facil de usar.

import Voice, {
  SpeechErrorEvent,
  SpeechResultsEvent,
  SpeechStartEvent,
} from '@react-native-voice/voice';

export type VoiceStatus = 'idle' | 'listening' | 'error';

export interface VoiceState {
  status: VoiceStatus;
  transcript: string;
  error: string | null;
}

type Listener = (state: VoiceState) => void;

class VoiceRecorder {
  private state: VoiceState = { status: 'idle', transcript: '', error: null };
  private listeners = new Set<Listener>();
  // Acumulamos resultados parciales que llegan en vivo.
  private partials: string[] = [];

  // Suscribirse a cambios de estado. Devuelve una funcion para des-suscribirse.
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  getState(): VoiceState {
    return this.state;
  }

  private setState(patch: Partial<VoiceState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l(this.state));
  }

  // Llamar una vez al mount del componente.
  init() {
    Voice.onSpeechStart = (_e: SpeechStartEvent) => {
      this.partials = [];
      this.setState({ status: 'listening', error: null });
    };
    Voice.onSpeechPartialResults = (e: SpeechResultsEvent) => {
      // Cada parcial es el "ultimo" reconocimiento parcial.
      const last = e.value?.[e.value.length - 1] ?? '';
      this.setState({ transcript: this.partials.concat([last]).filter(Boolean).join(' ') });
    };
    Voice.onSpeechResults = (e: SpeechResultsEvent) => {
      // Resultado final: reemplaza todos los parciales.
      const final = e.value?.[0] ?? '';
      this.partials = [final];
      this.setState({ transcript: final, status: 'idle' });
    };
    Voice.onSpeechError = (e: SpeechErrorEvent) => {
      const msg = e.error?.message ?? 'Error de reconocimiento de voz';
      this.setState({ status: 'error', error: msg });
    };
  }

  // Llamar en el cleanup del componente.
  destroy() {
    Voice.destroy().then(Voice.removeAllListeners);
  }

  async start(locale: string = 'es-ES'): Promise<void> {
    try {
      this.partials = [];
      this.setState({ transcript: '', error: null, status: 'listening' });
      await Voice.start(locale);
    } catch (err: any) {
      this.setState({ status: 'error', error: err?.message ?? 'No se pudo iniciar' });
    }
  }

  async stop(): Promise<void> {
    try {
      await Voice.stop();
    } catch (err: any) {
      // Best-effort: si falla, al menos ponemos status en idle.
      this.setState({ status: 'idle' });
    }
  }

  clear() {
    this.partials = [];
    this.setState({ transcript: '', error: null, status: 'idle' });
  }

  async isAvailable(): Promise<boolean> {
    try {
      const v1: any = await Voice.isAvailable();
      // Voice.isAvailable retorna number (1) en Android, boolean en iOS.
      return v1 === 1 || v1 === true;
    } catch {
      return false;
    }
  }
}

export const voiceRecorder = new VoiceRecorder();