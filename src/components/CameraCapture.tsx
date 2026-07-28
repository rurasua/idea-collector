// SPEC-012 - CameraCapture.
// Pantalla full-screen con <CameraView> + boton de captura.
// Cuando el usuario toma la foto, llama a onCapture(uri) y cierra.

import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { useRef, useState } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';

interface CameraCaptureProps {
  // Callback cuando el usuario toma una foto. uri es el path local.
  onCapture: (uri: string) => void;
  // Callback para cancelar (boton X o back gesture).
  onCancel: () => void;
}

export function CameraCapture({ onCapture, onCancel }: CameraCaptureProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);

  if (!permission) {
    return (
      <View style={styles.full}>
        <ActivityIndicator size="large" color="#F5F5F7" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.full}>
        <Text style={styles.title}>Permiso de camara requerido</Text>
        <Text style={styles.body}>
          Concede permiso para tomar fotos y extraer texto de las mismas.
        </Text>
        <Pressable onPress={requestPermission} style={[styles.btn, styles.btnPrimary]}>
          <Text style={styles.btnText}>Conceder permiso</Text>
        </Pressable>
        <Pressable onPress={onCancel} style={[styles.btn, styles.btnGhost]}>
          <Text style={[styles.btnText, { color: '#A0A0A8' }]}>Cancelar</Text>
        </Pressable>
      </View>
    );
  }

  async function handleShoot() {
    if (busy || !cameraRef.current) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });
      if (photo?.uri) {
        onCapture(photo.uri);
      }
    } catch (err) {
      console.warn('takePictureAsync failed:', String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.full}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
      />
      {/* Header con X para cancelar */}
      <Pressable
        onPress={onCancel}
        style={styles.closeBtn}
      >
        <Text style={{ color: '#F5F5F7', fontSize: 24, fontWeight: '700' }}>✕</Text>
      </Pressable>
      {/* Footer con boton de captura */}
      <View style={styles.footer}>
        <Pressable
          onPress={handleShoot}
          disabled={busy}
          style={[styles.shutter, busy && { opacity: 0.5 }]}
        >
          {busy ? (
            <ActivityIndicator size="large" color="#0A84FF" />
          ) : (
            <View style={styles.shutterInner} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: '#F5F5F7',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  body: {
    color: '#A0A0A8',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 32,
  },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginVertical: 6,
    minWidth: 200,
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: '#0A84FF',
  },
  btnGhost: {
    backgroundColor: '#252932',
  },
  btnText: {
    color: '#F5F5F7',
    fontSize: 14,
    fontWeight: '700',
  },
  closeBtn: {
    position: 'absolute',
    top: 56,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F5F5F7',
    borderWidth: 4,
    borderColor: '#0A84FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F5F5F7',
  },
});