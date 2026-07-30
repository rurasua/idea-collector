import { View, Text, FlatList, Pressable, RefreshControl, TextInput, Alert } from 'react-native';
import { useState, useEffect, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Download } from 'lucide-react-native';
import { useIdeasStore } from '@/store/ideas';
import { useProyectosStore } from '@/store/proyectos';
import { CenteredModal } from '@/components/CenteredModal';
import { Linkify } from '@/components/Linkify';
import { VoiceButton } from '@/components/VoiceButton';
import { CaptureImageButton } from '@/components/CaptureImageButton';
import { exportProyecto, renameProyecto } from '@/services/export-import';
import type { Idea } from '@/db/schema';
function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

function IdeaCard({ idea, onPress, onDelete }: { idea: Idea; onPress: () => void; onDelete: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? '#252932' : '#1A1D24',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
      })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={{ color: '#F5F5F7', fontSize: 16, fontWeight: '700', flex: 1, marginRight: 12 }}>
          {idea.titulo}
        </Text>
        <Pressable
          onPress={onDelete}
          hitSlop={8}
          style={{ padding: 4 }}
        >
          <Text style={{ color: '#FF453A', fontSize: 12, fontWeight: '600' }}>Borrar</Text>
        </Pressable>
      </View>
      {idea.descripcion ? (
        <Linkify
          text={idea.descripcion}
          style={{ color: '#A0A0A8', fontSize: 14, lineHeight: 20, marginBottom: 8 }}
          numberOfLines={2}
        />
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: '#6B6B73', fontSize: 12 }}>{formatDate(idea.createdAt)}</Text>
        <Text style={{ color: '#0A84FF', fontSize: 12, fontWeight: '600' }}>Ver →</Text>
      </View>
    </Pressable>
  );
}

export default function ProyectoDetalleScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const proyectoId = params.id;

  const proyectos = useProyectosStore((s) => s.proyectos);
  const loadProyectos = useProyectosStore((s) => s.load);
  const renameProyectoStore = useProyectosStore((s) => s.rename);
  const proyecto = useMemo(() => proyectos.find((p) => p.id === proyectoId), [proyectos, proyectoId]);

  const ideasAll = useIdeasStore((s) => s.ideas);
  const loadIdeasByProyecto = useIdeasStore((s) => s.loadByProyecto);
  const createIdea = useIdeasStore((s) => s.create);
  const removeIdea = useIdeasStore((s) => s.remove);

  const ideas = useMemo(
    () => ideasAll.filter((i) => i.proyectoId === proyectoId),
    [ideasAll, proyectoId],
  );

  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [imagenPath, setImagenPath] = useState<string | null>(null);
  const [ocrTexto, setOcrTexto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    void loadProyectos();
    void loadIdeasByProyecto(proyectoId);
  }, [proyectoId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadIdeasByProyecto(proyectoId);
    setRefreshing(false);
  };

  const closeForm = () => {
    setShowForm(false);
    setTitulo('');
    setDescripcion('');
    setImagenPath(null);
    setOcrTexto(null);
  };

  const onRename = async () => {
    if (!renameValue.trim() || renaming) return;
    setRenaming(true);
    try {
      const trimmed = renameValue.trim();
      await renameProyecto(proyectoId, trimmed);
      await renameProyectoStore(proyectoId, trimmed);
      setShowRename(false);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'No se pudo renombrar');
    } finally {
      setRenaming(false);
    }
  };

  const onCreate = async () => {
    if (!titulo.trim()) return;
    setSaving(true);
    try {
      await createIdea({
        proyectoId,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        imagenPath,
        ocrTexto,
      });
      closeForm();
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!proyecto && proyectos.length > 0) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0F1115', padding: 24, justifyContent: 'center' }}>
        <Text style={{ color: '#F5F5F7', fontSize: 18, fontWeight: '700', marginBottom: 8 }}>
          Proyecto no encontrado
        </Text>
        <Text style={{ color: '#A0A0A8', marginBottom: 16 }}>
          Este proyecto ya no existe. Probablemente fue borrado.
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

  return (
    <View style={{ flex: 1, backgroundColor: '#0F1115' }}>
      <Pressable
        onPress={() => router.push('/(main)/home')}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 10,
          gap: 4,
        }}
      >
        <Text style={{ color: '#0A84FF', fontSize: 16, fontWeight: '700' }}>←</Text>
        <Text style={{ color: '#0A84FF', fontSize: 14, fontWeight: '600' }}>Proyectos</Text>
      </Pressable>
      <FlatList
        data={ideas}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => (
          <IdeaCard
            idea={item}
            onPress={() => router.push({ pathname: '/(main)/proyectos/[id]/ideas/[ideaId]' as any, params: { id: proyectoId, ideaId: item.id } })}
            onDelete={() =>
              Alert.alert('Borrar idea', `¿Borrar "${item.titulo}"?`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Borrar', style: 'destructive', onPress: () => removeIdea(item.id) },
              ])
            }
          />
        )}
        contentContainerStyle={{ padding: 16, paddingTop: 64, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0A84FF" />
        }
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '600', marginBottom: 4 }}>
              PROYECTO
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Text style={{ color: '#F5F5F7', fontSize: 20, fontWeight: '800', flex: 1 }}>
                {proyecto?.titulo ?? 'Cargando...'}
              </Text>
              <Pressable
                onPress={() => {
                  setRenameValue(proyecto?.titulo ?? '');
                  setShowRename(true);
                }}
                style={{
                  backgroundColor: '#252932',
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                }}
              >
                <Text style={{ color: '#0A84FF', fontWeight: '600', fontSize: 12 }}>
                  ✏️ Editar
                </Text>
              </Pressable>
            </View>
            {proyecto?.descripcion ? (
              <Text style={{ color: '#A0A0A8', fontSize: 14, lineHeight: 20 }}>
                {proyecto.descripcion}
              </Text>
            ) : null}
            <Text style={{ color: '#6B6B73', fontSize: 12, marginTop: 8 }}>
              {ideas.length} {ideas.length === 1 ? 'idea capturada' : 'ideas capturadas'}
            </Text>
            {ideas.length > 0 && (
              <Pressable
                onPress={() => router.push({ pathname: '/(main)/prompt', params: { proyectoId } })}
                style={{
                  marginTop: 12,
                  backgroundColor: '#0A84FF',
                  paddingVertical: 12,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>
                  🪄 Generar Prompt Maestro ({ideas.length})
                </Text>
              </Pressable>
            )}
            {/* Boton Exportar proyecto (SPEC-015) */}
            <Pressable
              onPress={async () => {
                try {
                  // expo-sharing abre el menu del sistema. El usuario elige
                  // destino (Archivos, WhatsApp, Drive, etc). No requiere Alert.
                  await exportProyecto(proyectoId);
                } catch (err: any) {
                  Alert.alert('Error', err?.message ?? 'No se pudo exportar');
                }
              }}
              style={{
                marginTop: 8,
                backgroundColor: '#252932',
                paddingVertical: 12,
                borderRadius: 8,
                alignItems: 'center',
                flexDirection: 'row',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Download size={14} color="#F5F5F7" strokeWidth={2} />
              <Text style={{ color: '#F5F5F7', fontWeight: '600', fontSize: 13 }}>
                Exportar proyecto
              </Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <View style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ color: '#6B6B73', fontSize: 14, textAlign: 'center' }}>
              Aún no hay ideas en este proyecto.{'\n'}Toca "+ Nueva idea" arriba a la derecha.
            </Text>
          </View>
        }
      />

      {/* FAB arriba a la derecha — siempre visible */}
      <Pressable
        onPress={() => setShowForm(true)}
        style={{
          position: 'absolute',
          top: 8,
          right: 16,
          backgroundColor: '#0A84FF',
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
        }}
      >
        <Text style={{ color: '#F5F5F7', fontSize: 18, fontWeight: '700', lineHeight: 20 }}>+</Text>
        <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '700' }}>Nueva idea</Text>
      </Pressable>

      <CenteredModal
        visible={showForm}
        title={`Nueva idea${proyecto ? ` en "${proyecto.titulo}"` : ''}`}
        onClose={closeForm}
      >
        <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '600', marginBottom: 6 }}>
          TÍTULO
        </Text>
        <TextInput
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ej: Vi un SaaS similar en YouTube"
          placeholderTextColor="#6B6B73"
          autoFocus
          style={{
            backgroundColor: '#252932',
            color: '#F5F5F7',
            borderRadius: 8,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 16,
            marginBottom: 16,
          }}
        />
        <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '600', marginBottom: 6 }}>
          DESCRIPCIÓN <Text style={{ color: '#6B6B73' }}>(opcional)</Text>
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
          <VoiceButton
            onTranscript={(t) => setDescripcion((prev) => prev ? `${prev} ${t}` : t)}
          />
          <CaptureImageButton
            onCapture={(r) => {
              setImagenPath(r.imagePath);
              if (r.ocrTexto) {
                setOcrTexto(r.ocrTexto);
                setDescripcion((prev) => prev ? `${prev}\n${r.ocrTexto}` : r.ocrTexto);
              }
            }}
          />
        </View>
        <TextInput
          value={descripcion}
          onChangeText={setDescripcion}
          placeholder="Detalles, links, contexto..."
          placeholderTextColor="#6B6B73"
          multiline
          numberOfLines={4}
          style={{
            backgroundColor: '#252932',
            color: '#F5F5F7',
            borderRadius: 8,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 14,
            minHeight: 96,
            marginBottom: 20,
          }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={closeForm}
            style={{ flex: 1, backgroundColor: '#252932', borderRadius: 8, paddingVertical: 14, alignItems: 'center' }}
          >
            <Text style={{ color: '#A0A0A8', fontWeight: '600' }}>Cancelar</Text>
          </Pressable>
          <Pressable
            onPress={onCreate}
            disabled={!titulo.trim() || saving}
            style={{
              flex: 1,
              backgroundColor: titulo.trim() ? '#0A84FF' : '#252932',
              borderRadius: 8,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: titulo.trim() ? '#F5F5F7' : '#6B6B73', fontWeight: '700' }}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Text>
          </Pressable>
        </View>
      </CenteredModal>

      <CenteredModal
        visible={showRename}
        title="Editar nombre del proyecto"
        onClose={() => setShowRename(false)}
      >
        <Text style={{ color: '#A0A0A8', fontSize: 12, marginBottom: 6 }}>NUEVO TITULO</Text>
        <TextInput
          value={renameValue}
          onChangeText={setRenameValue}
          autoFocus
          placeholder="Titulo del proyecto"
          placeholderTextColor="#6B6B73"
          style={{
            backgroundColor: '#1A1D24',
            color: '#F5F5F7',
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 16,
            fontSize: 14,
          }}
        />
        <Pressable
          onPress={onRename}
          disabled={renaming || !renameValue.trim()}
          style={{
            backgroundColor: renameValue.trim() ? '#0A84FF' : '#3A3F4A',
            paddingVertical: 12,
            borderRadius: 8,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>
            {renaming ? 'Guardando...' : 'Guardar'}
          </Text>
        </Pressable>
      </CenteredModal>
    </View>
  );
}