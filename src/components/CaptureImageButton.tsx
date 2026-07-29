// SPEC-012 - CaptureImageButton.
// Tap abre Alert: Camara (vista en vivo) / Galeria (picker).
// Caso camara: abre el componente <CameraCapture> full-screen.
// Caso galeria: usa expo-image-picker.
// En ambos casos corre OCR on-device y llama onCapture.

import { View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useState, useEffect } from 'react';
import { CameraCapture } from './CameraCapture';
import { pickFromGallery, type CaptureResult } from '@/services/image-ocr';

interface CaptureImageButtonProps {
  onCapture: (result: CaptureResult) => void;
  disabled?: boolean;
}

type Source = 'menu' | 'camera' | 'gallery';

export function CaptureImageButton({ onCapture, disabled }: CaptureImageButtonProps) {
  const [source, setSource] = useState<Source>('menu');
  const [busy, setBusy] = useState(false);

  function handlePress() {
    if (busy) return;
    Alert.alert(
      'Capturar imagen',
      'De donde sacamos la imagen?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Camara', onPress: () => setSource('camera') },
        { text: 'Galeria', onPress: () => setSource('gallery') },
      ],
    );
  }

  async function handleCameraCapture(uri: string) {
    setBusy(true);
    try {
      const { processImage } = await import('@/services/image-ocr');
      const result = await processImage(uri);
      setSource('menu');
      onCapture(result);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'No se pudo procesar la imagen');
    } finally {
      setBusy(false);
    }
  }

  // Galeria: disparar el picker SOLO cuando source cambia a 'gallery'.
  // useEffect evita el loop infinito de "Too many re-renders".
  useEffect(() => {
    if (source !== 'gallery') return;
    let cancelled = false;
    (async () => {
      setBusy(true);
      try {
        const result = await pickFromGallery();
        if (!cancelled) {
          setSource('menu');
          if (result) onCapture(result);
        }
      } catch (err: any) {
        if (!cancelled) {
          Alert.alert('Error', err?.message ?? 'No se pudo abrir la galeria');
          setSource('menu');
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [source]);

  if (source === 'camera') {
    return (
      <CameraCapture
        onCapture={handleCameraCapture}
        onCancel={() => setSource('menu')}
      />
    );
  }

  if (source === 'gallery') {
    return (
      <View style={{ padding: 20 }}>
        <ActivityIndicator size="large" color="#0A84FF" />
      </View>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || busy}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: busy ? '#252932' : '#0A84FF',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 8,
        opacity: disabled || busy ? 0.5 : 1,
        gap: 6,
      }}
    >
      <Text style={{ fontSize: 16 }}>📷</Text>
      <Text style={{ color: '#F5F5F7', fontSize: 12, fontWeight: '700' }}>
        {busy ? 'Procesando...' : 'Camara'}
      </Text>
      {busy && <ActivityIndicator size="small" color="#F5F5F7" />}
    </Pressable>
  );
}