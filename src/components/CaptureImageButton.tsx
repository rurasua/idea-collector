// SPEC-012 - CaptureImageButton.
// Boton reutilizable: tap abre Alert (Camara / Galeria), captura,
// corre OCR, llama a onCapture con { imagePath, ocrTexto }.

import { View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useState } from 'react';
import { useCameraPermissions } from 'expo-camera';
import { pickFromGallery, type CaptureResult } from '@/services/image-ocr';

interface CaptureImageButtonProps {
  onCapture: (result: CaptureResult) => void;
  disabled?: boolean;
}

export function CaptureImageButton({ onCapture, disabled }: CaptureImageButtonProps) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);

  async function handlePress() {
    if (busy) return;
    // Alert con botones (mismo patron en iOS y Android).
    const choice = await new Promise<'camera' | 'gallery' | 'canceled'>((resolve) => {
      Alert.alert(
        'Capturar imagen',
        'De donde sacamos la imagen?',
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => resolve('canceled') },
          { text: 'Galeria', onPress: () => resolve('gallery') },
          { text: 'Camara', onPress: () => resolve('camera') },
        ],
      );
    });
    if (choice === 'canceled') return;

    setBusy(true);
    try {
      let result: CaptureResult | null = null;
      if (choice === 'gallery') {
        result = await pickFromGallery();
      } else {
        // Camara: pedir permiso + tomar foto. Para v0.4 simplificamos y
        // derivamos al picker (la app de camara del SO queda en galeria).
        if (!cameraPermission?.granted) {
          const r = await requestCameraPermission();
          if (!r.granted) {
            Alert.alert(
              'Permiso denegado',
              'Para tomar fotos, concedé permiso de camara en Ajustes',
            );
            return;
          }
        }
        // Por simplicidad: usamos picker (incluye fotos recien tomadas).
        result = await pickFromGallery();
      }
      if (result) onCapture(result);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'No se pudo capturar la imagen');
    } finally {
      setBusy(false);
    }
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