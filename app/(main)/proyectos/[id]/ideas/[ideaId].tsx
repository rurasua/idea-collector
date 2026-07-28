import { View, Text, TextInput, Pressable, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Linkify } from '@/components/Linkify';
import { VoiceButton } from '@/components/VoiceButton';
import { useState, useEffect, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useIdeasStore } from '@/store/ideas';
import { useProyectosStore } from '@/store/proyectos';
import type { Idea } from '@/db/schema';

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function IdeaDetalleScreen() {
  const params = useLocalSearchParams<{ id: string; ideaId: string }>();
  const { id: proyectoId, ideaId } = params;

  const ideas = useIdeasStore((s) => s.ideas);
  const updateIdea = useIdeasStore((s) => s.update);
  const removeIdea = useIdeasStore((s) => s.remove);
  const proyectos = useProyectosStore((s) => s.proyectos);
  const proyecto = useMemo(() => proyectos.find((p) => p.id === proyectoId), [proyectos, proyectoId]);

  const idea = useMemo(() => ideas.find((i) => i.id === ideaId), [ideas, ideaId]);

  const [editing, setEditing] = useState(false);
  const [titulo, setTitulo] = useState(idea?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(idea?.descripcion ?? '');
  const [saving, setSaving] = useState(false);

  // Sincroniza los inputs cuando la idea cambie (por si vuelve desde otra pantalla).
  useEffect(() => {
    if (!editing && idea) {
      setTitulo(idea.titulo);
      setDescripcion(idea.descripcion ?? '');
    }
  }, [idea, editing]);

  if (!idea) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0F1115', padding: 24, justifyContent: 'center' }}>
        <Text style={{ color: '#F5F5F7', fontSize: 18, fontWeight: '700', marginBottom: 8 }}>
          Idea no encontrada
        </Text>
        <Text style={{ color: '#A0A0A8', marginBottom: 16 }}>
          Esta idea ya no existe. Probablemente fue borrada.
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={{ backgroundColor: '#0A84FF', borderRadius: 8, paddingVertical: 12, alignItems: 'center' }}
        >
          <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>← Volver</Text>
        </Pressable>
      </View>
    );
  }

  const startEdit = () => {
    setTitulo(idea.titulo);
    setDescripcion(idea.descripcion ?? '');
    setEditing(true);
  };

  const cancelEdit = () => {
    setTitulo(idea.titulo);
    setDescripcion(idea.descripcion ?? '');
    setEditing(false);
  };

  const saveEdit = async () => {
    if (!titulo.trim()) {
      Alert.alert('Título requerido', 'La idea necesita un título.');
      return;
    }
    setSaving(true);
    try {
      await updateIdea(idea.id, {
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
      });
      setEditing(false);
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    Alert.alert(
      'Borrar idea',
      `¿Borrar "${idea.titulo}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await removeIdea(idea.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#0F1115' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header con contexto del proyecto */}
        {proyecto && (
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: '#A0A0A8', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 4 }}>
              IDEA EN PROYECTO
            </Text>
            <Text style={{ color: '#6B6B73', fontSize: 13 }}>{proyecto.titulo}</Text>
          </View>
        )}

        {!editing ? (
          // ────── MODO LECTURA ──────
          <View>
            <Text style={{ color: '#F5F5F7', fontSize: 24, fontWeight: '800', marginBottom: 12, lineHeight: 32 }}>
              {idea.titulo}
            </Text>
            <Text style={{ color: '#6B6B73', fontSize: 12, marginBottom: 20 }}>
              Creada {formatDate(idea.createdAt)}
              {idea.updatedAt > idea.createdAt && ` · Editada ${formatDate(idea.updatedAt)}`}
            </Text>

            {idea.descripcion ? (
              <View
                style={{
                  backgroundColor: '#1A1D24',
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 20,
                }}
              >
                <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10 }}>
                  DESCRIPCIÓN
                </Text>
                <Linkify
                  text={idea.descripcion}
                  style={{ color: '#F5F5F7', fontSize: 15, lineHeight: 24 }}
                />
              </View>
            ) : (
              <View
                style={{
                  backgroundColor: '#1A1D24',
                  borderRadius: 12,
                  padding: 20,
                  marginBottom: 20,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#6B6B73', fontSize: 13, textAlign: 'center' }}>
                  Esta idea no tiene descripción.{'\n'}Toca "Editar" para agregarla.
                </Text>
              </View>
            )}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={onDelete}
                style={{
                  flex: 1,
                  backgroundColor: '#1A1D24',
                  borderColor: '#FF453A',
                  borderWidth: 1,
                  borderRadius: 8,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#FF453A', fontWeight: '700' }}>Borrar</Text>
              </Pressable>
              <Pressable
                onPress={startEdit}
                style={{
                  flex: 2,
                  backgroundColor: '#0A84FF',
                  borderRadius: 8,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>Editar</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          // ────── MODO EDICIÓN ──────
          <View>
            <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8 }}>
              TÍTULO
            </Text>
            <TextInput
              value={titulo}
              onChangeText={setTitulo}
              placeholder="Título de la idea"
              placeholderTextColor="#6B6B73"
              style={{
                backgroundColor: '#1A1D24',
                color: '#F5F5F7',
                borderRadius: 8,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 18,
                fontWeight: '700',
                marginBottom: 20,
              }}
            />

            <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8 }}>
              DESCRIPCIÓN
            </Text>
            {/* VoiceButton en appendMode: concatena al texto existente (ej: link)
                sin pisarlo. Caso de uso estrella: editar idea con link y agregar
                contexto dictado. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
              <VoiceButton
                appendMode
                onTranscript={(t) => setDescripcion((prev) => prev ? `${prev} ${t}` : t)}
              />
            </View>
            <TextInput
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Detalles, links, contexto..."
              placeholderTextColor="#6B6B73"
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              style={{
                backgroundColor: '#1A1D24',
                color: '#F5F5F7',
                borderRadius: 8,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 15,
                lineHeight: 22,
                minHeight: 180,
                marginBottom: 24,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={cancelEdit}
                disabled={saving}
                style={{
                  flex: 1,
                  backgroundColor: '#1A1D24',
                  borderRadius: 8,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#A0A0A8', fontWeight: '600' }}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={saveEdit}
                disabled={!titulo.trim() || saving}
                style={{
                  flex: 2,
                  backgroundColor: titulo.trim() ? '#0A84FF' : '#252932',
                  borderRadius: 8,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: titulo.trim() ? '#F5F5F7' : '#6B6B73', fontWeight: '700' }}>
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}