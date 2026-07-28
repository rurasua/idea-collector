// SPEC-013 - VoiceButton.
// Componente reutilizable: tap para empezar/parar de dictar.
// Estados visuales: idle (azul) / listening (rojo) / error (gris).

import { View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useEffect, useState } from 'react';
import { voiceRecorder, type VoiceState } from '@/services/voice-recorder';

interface VoiceButtonProps {
  // Texto actual del input de descripcion. Se concatena al transcript
  // cuando el usuario quiere agregar sin perder lo que ya tiene.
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

  useEffect(() => {
    voiceRecorder.init();
    const unsub = voiceRecorder.subscribe(setState);
    // Verificar disponibilidad del servicio de voz.
    voiceRecorder.isAvailable().then(setAvailable);
    return () => {
      unsub();
      // No destruimos el recorder aca porque es un singleton.
      // Si el componente se desmonta y se vuelve a montar, el listener se re-suscribe.
    };
  }, []);

  async function handlePress() {
    if (!available) {
      Alert.alert(
        'Voz no disponible',
        'Tu celular no tiene servicio de reconocimiento de voz. Podes escribir la idea manualmente.',
      );
      return;
    }
    if (state.status === 'listening') {
      await voiceRecorder.stop();
    } else {
      // Si estamos en appendMode, arrancamos vacio (concatenamos al parar).
      // Si NO, limpiamos el transcript previo.
      if (!appendMode) {
        voiceRecorder.clear();
      }
      await voiceRecorder.start(locale);
    }
  }

  // Cuando termina de escuchar y hay transcript nuevo, lo pasamos al input.
  useEffect(() => {
    if (state.status === 'idle' && state.transcript) {
      onTranscript(state.transcript);
      voiceRecorder.clear();
    }
  }, [state.status, state.transcript]);

  // Visual segun estado.
  let bg = '#0A84FF'; // idle (azul accent)
  let icon = '🎙️';
  let label = 'Dictar';
  if (state.status === 'listening') {
    bg = '#FF453A'; // rojo cuando escucha
    icon = '⏹️';
    label = 'Detener';
  } else if (available === false) {
    bg = '#252932'; // gris si no disponible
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
            // Tambien limpiamos el transcript local para que se re-renderice.
            setState({ ...state, transcript: '' });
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