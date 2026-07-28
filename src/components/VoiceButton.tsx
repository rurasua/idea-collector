// SPEC-013 - VoiceButton.
// Componente reutilizable: tap para empezar/parar de dictar.
// Estados visuales: idle (azul) / listening (rojo) / error (gris).
//
// Conecta useSpeechRecognitionEvent (hook de Expo) para recibir los
// eventos del plugin. Mantiene estado local via voiceRecorder singleton.

import { View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useEffect, useState, useRef } from 'react';
import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { voiceRecorder, type VoiceState } from '@/services/voice-recorder';

interface VoiceButtonProps {
  // Callback cuando hay transcript nuevo. El transcript se pasa al input.
  onTranscript: (text: string) => void;
  // Locale. Default es-ES.
  locale?: string;
  // Si true, append al transcript existente en vez de reemplazar.
  // Util en el caso de "editar idea con link" donde el link ya esta.
  appendMode?: boolean;
}

export function VoiceButton({ onTranscript, locale = 'es-ES', appendMode = false }: VoiceButtonProps) {
  const [state, setState] = useState<VoiceState>(voiceRecorder.getState());
  const [available, setAvailable] = useState<boolean | null>(null);
  // Ref para evitar stale closures en los handlers.
  const stateRef = useRef(state);
  stateRef.current = state;

  // Suscribirse al estado del recorder.
  useEffect(() => {
    voiceRecorder.init();
    const unsub = voiceRecorder.subscribe(setState);
    voiceRecorder.isAvailable().then(setAvailable);
    return () => {
      unsub();
    };
  }, []);

  // Hook de Expo: escuchar eventos del plugin. Usamos las funciones
  // exportadas del recorder para mantener la logica de estado centralizada.
  useSpeechRecognitionEvent('start', () => {
    // El plugin comenzo a escuchar. El recorder ya esta en 'listening'.
  });

  useSpeechRecognitionEvent('result', (event) => {
    // evento del plugin: el recorder actualiza su estado.
    voiceRecorder.handleResult(event);
  });

  useSpeechRecognitionEvent('error', (event) => {
    voiceRecorder.handleError(event);
  });

  useSpeechRecognitionEvent('end', () => {
    // El plugin termino de escuchar (por timeout del SO o stop manual).
    // Forzamos estado idle para que la UI se actualice.
    voiceRecorder.markEnded();
  });

  async function handlePress() {
    if (available === false) {
      Alert.alert(
        'Voz no disponible',
        'Tu celular no tiene servicio de reconocimiento de voz. Podes escribir la idea manualmente.',
      );
      return;
    }
    if (stateRef.current.status === 'listening') {
      await voiceRecorder.stop();
    } else {
      if (!appendMode) {
        voiceRecorder.clear();
      }
      await voiceRecorder.start(locale);
    }
  }

  // Cuando termina de escuchar (isFinal) y hay transcript nuevo, lo pasamos
  // al input del padre. Ademas forzamos status a idle (por si el evento
  // 'end' no llego todavia).
  useEffect(() => {
    if (state.status === 'idle' && state.transcript) {
      const t = state.transcript;
      voiceRecorder.clear();
      onTranscript(t);
    }
  }, [state.status, state.transcript]);

  // Visual segun estado.
  let bg = '#0A84FF';
  let icon = '🎙️';
  let label = 'Dictar';
  if (state.status === 'listening') {
    bg = '#FF453A';
    icon = '⏹️';
    label = 'Detener';
  } else if (available === false) {
    bg = '#252932';
    icon = '🎙️';
    label = 'No disponible';
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable
        onPress={handlePress}
        disabled={available === false}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: bg,
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 8,
          opacity: available === false ? 0.5 : 1,
          gap: 6,
        }}
      >
        <Text style={{ fontSize: 16 }}>{icon}</Text>
        <Text style={{ color: '#F5F5F7', fontSize: 12, fontWeight: '700' }}>{label}</Text>
        {state.status === 'listening' && (
          <ActivityIndicator size="small" color="#F5F5F7" style={{ marginLeft: 4 }} />
        )}
      </Pressable>
      {state.transcript ? (
        <Pressable
          onPress={() => {
            voiceRecorder.clear();
          }}
          style={{ padding: 6 }}
        >
          <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '600' }}>Limpiar</Text>
        </Pressable>
      ) : null}
      {state.error ? (
        <Text style={{ color: '#FF453A', fontSize: 11, flexShrink: 1 }} numberOfLines={1}>
          {state.error}
        </Text>
      ) : null}
    </View>
  );
}