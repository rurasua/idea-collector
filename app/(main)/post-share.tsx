// SPEC-008 - Pantalla Post-Share.
// Se abre cuando el usuario comparte una URL/texto desde otra app.
// Muestra el contenido + un selector de proyecto + boton Guardar.

import { View, Text, TextInput, Pressable, Alert, ScrollView, Image, ActivityIndicator } from 'react-native';
import { useState, useEffect, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import ReceiveSharingIntent from 'react-native-receive-sharing-intent';
import { useProyectosStore } from '@/store/proyectos';
import { useIdeasStore } from '@/store/ideas';
import { parseSharedIntent, extractDomain, type SharedContent } from '@/services/share-handler';
import { processImage } from '@/services/image-ocr';

export default function PostShareScreen() {
  const proyectos = useProyectosStore((s) => s.proyectos);
  const loadProyectos = useProyectosStore((s) => s.load);
  const createIdea = useIdeasStore((s) => s.create);

  const params = useLocalSearchParams<{ url?: string; text?: string; message?: string }>();
  const [content, setContent] = useState<SharedContent | null>(null);
  const [selectedProyectoId, setSelectedProyectoId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [ocrTexto, setOcrTexto] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);

  // 1. Intentar leer de query params (cuando se navega manualmente).
  useEffect(() => {
    const fromParams = parseSharedIntent(params);
    if (fromParams) {
      setContent(fromParams);
      return;
    }
    // 2. Fallback: leer del intent nativo (cuando se abre desde Share Sheet).
    ReceiveSharingIntent.getReceivedFiles(
      (files: any) => {
        if (!files || files.length === 0) return;
        const f = files[0];
        // SPEC-012: el plugin devuelve files[] con uri y mimeType para imagenes.
        const parsed = parseSharedIntent({
          url: f.weblink || f.url,
          text: f.text,
          message: f.message,
          files: f.filePath ? [{ uri: f.filePath, mimeType: f.mimeType }] : undefined,
        });
        if (parsed) setContent(parsed);
      },
      (_err: any) => { /* silent: no hay nada compartido */ },
    );
  }, []);

  // SPEC-012: cuando el contenido es imagen, correr OCR automaticamente.
  useEffect(() => {
    if (content?.type !== 'image' || !content.imagePath) return;
    setProcessingImage(true);
    processImage(content.imagePath)
      .then((r) => setOcrTexto(r.ocrTexto || null))
      .catch(() => setOcrTexto(null))
      .finally(() => setProcessingImage(false));
  }, [content]);

  useEffect(() => {
    loadProyectos();
  }, []);

  const filteredProyectos = useMemo(() => {
    if (!search) return proyectos;
    const q = search.toLowerCase();
    return proyectos.filter(
      (p) => p.titulo.toLowerCase().includes(q) || (p.descripcion ?? '').toLowerCase().includes(q),
    );
  }, [proyectos, search]);

  async function handleSave() {
    if (!content || !selectedProyectoId) return;
    setSaving(true);
    try {
      const proyecto = proyectos.find((p) => p.id === selectedProyectoId);
      const tags = content.domain ? [content.domain] : [];
      let titulo: string;
      let descripcion: string | null;
      let imagenPath: string | null = null;
      let ocr: string | null = null;
      if (content.type === 'image') {
        titulo = 'Imagen capturada';
        descripcion = ocrTexto || null;
        imagenPath = content.imagePath ?? null;
        ocr = ocrTexto;
      } else if (content.type === 'url') {
        titulo = `Referencia: ${content.domain ?? 'web'}`;
        descripcion = content.url ?? '';
      } else {
        titulo = content.text?.slice(0, 60) ?? 'Idea compartida';
        descripcion = content.text ?? '';
      }
      await createIdea({
        proyectoId: selectedProyectoId,
        titulo,
        descripcion,
        tags,
        imagenPath,
        ocrTexto: ocr,
      });
      Alert.alert('Guardado', `Idea guardada en "${proyecto?.titulo}".`, [
        { text: 'OK', onPress: () => router.replace(`/(main)/proyectos/${selectedProyectoId}`) },
      ]);
    } finally {
      setSaving(false);
    }
  }

  if (!content) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0F1115', padding: 20, justifyContent: 'center' }}>
        <Text style={{ color: '#F5F5F7', fontSize: 16, textAlign: 'center' }}>
          Esperando contenido compartido...
        </Text>
        <Text style={{ color: '#6B6B73', fontSize: 13, textAlign: 'center', marginTop: 8 }}>
          Si llegaste aca sin compartir nada, volve atras.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#0F1115' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        CONTENIDO COMPARTIDO
      </Text>
      <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 14, marginBottom: 20 }}>
        {content.type === 'url' ? (
          <>
            <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '700', marginBottom: 4 }}>
              {content.domain ?? 'web'}
            </Text>
            <Text style={{ color: '#A0A0A8', fontSize: 12, lineHeight: 18 }}>{content.url}</Text>
          </>
        ) : content.type === 'image' ? (
          <>
            <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '700', marginBottom: 8 }}>
              Imagen compartida
            </Text>
            {content.imagePath && (
              <Image
                source={{ uri: content.imagePath }}
                style={{ width: '100%', height: 200, borderRadius: 8, marginBottom: 8 }}
                resizeMode="contain"
              />
            )}
            {processingImage ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <ActivityIndicator size="small" color="#0A84FF" />
                <Text style={{ color: '#A0A0A8', fontSize: 12 }}>Extrayendo texto...</Text>
              </View>
            ) : ocrTexto ? (
              <>
                <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>
                  TEXTO DETECTADO
                </Text>
                <Text style={{ color: '#F5F5F7', fontSize: 12, lineHeight: 18 }} numberOfLines={6}>
                  {ocrTexto}
                </Text>
              </>
            ) : (
              <Text style={{ color: '#6B6B73', fontSize: 12 }}>
                No se detecto texto en la imagen.
              </Text>
            )}
          </>
        ) : (
          <Text style={{ color: '#F5F5F7', fontSize: 14, lineHeight: 20 }}>{content.text}</Text>
        )}
      </View>

      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        GUARDAR COMO IDEA EN
      </Text>

      {proyectos.length === 0 ? (
        <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 20, alignItems: 'center' }}>
          <Text style={{ color: '#A0A0A8', fontSize: 14, marginBottom: 12, textAlign: 'center' }}>
            No tenes proyectos todavia. Crea uno primero para guardar la idea.
          </Text>
          <Pressable
            onPress={() => router.replace('/(main)/home')}
            style={{ backgroundColor: '#0A84FF', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 }}
          >
            <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>Ir a Home</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar proyecto..."
            placeholderTextColor="#6B6B73"
            style={{
              backgroundColor: '#0F1115',
              color: '#F5F5F7',
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 8,
              fontSize: 14,
              marginBottom: 10,
            }}
          />
          {filteredProyectos.map((p) => {
            const isSelected = selectedProyectoId === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setSelectedProyectoId(p.id)}
                style={{
                  backgroundColor: isSelected ? '#0A84FF' : '#1A1D24',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: '#F5F5F7', fontSize: 15, fontWeight: '700' }}>{p.titulo}</Text>
                {p.descripcion && (
                  <Text
                    style={{ color: isSelected ? '#F5F5F7' : '#A0A0A8', fontSize: 12, marginTop: 2 }}
                    numberOfLines={1}
                  >
                    {p.descripcion}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </>
      )}

      {proyectos.length > 0 && (
        <Pressable
          disabled={!selectedProyectoId || saving}
          onPress={handleSave}
          style={{
            backgroundColor: selectedProyectoId && !saving ? '#0A84FF' : '#252932',
            paddingVertical: 14,
            borderRadius: 10,
            alignItems: 'center',
            marginTop: 16,
          }}
        >
          <Text style={{ color: '#F5F5F7', fontSize: 15, fontWeight: '700' }}>
            {saving ? 'Guardando...' : 'Guardar como idea'}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}