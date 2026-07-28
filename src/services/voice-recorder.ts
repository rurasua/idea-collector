// SPEC-013 - Voice recorder wrapper (v2: expo-speech-recognition).
// Encapsula expo-speech-recognition con una API basada en callbacks + estado
// para que VoiceButton (React) sea facil de usar.

import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
  type ExpoSpeechRecognitionResultEvent,
  type ExpoSpeechRecognitionErrorEvent,
} from 'expo-speech-recognition';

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

  /**
   * Llamar una vez al mount del componente. Configura los listeners internos.
   * Los eventos se reciben a nivel de modulo (no se des-suscriben solos).
   */
  init() {
    // No hay setup explicito: los handlers se pasan via start().
  }

  destroy() {
    // Intenta parar por las dudas.
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {}
  }

  async start(locale: string = 'es-ES'): Promise<void> {
    try {
      this.setState({ transcript: '', error: null, status: 'listening' });
      const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!granted) {
        this.setState({ status: 'error', error: 'Permiso de microfono denegado' });
        return;
      }
      // start() registra los listeners y arranca la escucha.
      // El modulo mantiene los listeners globales; los manejamos a nivel modulo.
      ExpoSpeechRecognitionModule.start({
        lang: locale,
        interimResults: true,
        continuous: false,
      });
    } catch (err: any) {
      this.setState({ status: 'error', error: err?.message ?? 'No se pudo iniciar' });
    }
  }

  async stop(): Promise<void> {
    try {
      // Forzamos estado idle ANTES de pedir stop al plugin, para que la UI
      // se actualice inmediatamente. Si el stop falla, ya quedamos en idle.
      this.setState({ status: 'idle' });
      ExpoSpeechRecognitionModule.stop();
    } catch (err: any) {
      this.setState({ status: 'idle' });
    }
  }

  /**
   * Llamado por VoiceButton cuando recibe el evento 'end' del plugin.
   * Solo fuerza estado idle (el transcript ya se actualizo en handleResult).
   */
  markEnded() {
    this.setState({ status: 'idle' });
  }

  clear() {
    this.setState({ transcript: '', error: null, status: 'idle' });
  }

  /**
   * Llamar desde un hook de React (useSpeechRecognitionEvent) para recibir
   * los eventos en vivo. Este metodo solo delega a la API del plugin.
   */
  onResult(handler: (event: ExpoSpeechRecognitionResultEvent) => void) {
    return useSpeechRecognitionEvent('result', handler);
  }

  onError(handler: (event: ExpoSpeechRecognitionErrorEvent) => void) {
    return useSpeechRecognitionEvent('error', handler);
  }

  /**
   * Procesa un evento 'result' y actualiza el estado interno.
   * Llamado por VoiceButton (React component).
   */
  handleResult(event: ExpoSpeechRecognitionResultEvent) {
    // results es un array; el primero (o ultimo) suele ser el mas reciente.
    const last = event.results[event.results.length - 1];
    if (!last) return;
    this.setState({ transcript: last.transcript });
    if (event.isFinal) {
      this.setState({ status: 'idle' });
    }
  }

  /**
   * Procesa un evento 'error' y actualiza el estado interno.
   */
  handleError(event: ExpoSpeechRecognitionErrorEvent) {
    // 'no-speech' no es realmente un error: el usuario no hablo.
    if (event.error === 'no-speech') {
      this.setState({ status: 'idle' });
      return;
    }
    this.setState({ status: 'error', error: event.message || event.error });
  }

  async isAvailable(): Promise<boolean> {
    try {
      // getSpeechRecognitionServices devuelve los servicios de reconocimiento
      // instalados en el dispositivo. Si hay al menos uno, esta disponible.
      const services = ExpoSpeechRecognitionModule.getSpeechRecognitionServices();
      return Array.isArray(services) && services.length > 0;
    } catch {
      return false;
    }
  }
}

export const voiceRecorder = new VoiceRecorder();