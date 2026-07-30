import { View, Text, FlatList, Pressable, RefreshControl, TextInput, Alert } from 'react-native';
import { useState, useMemo, useEffect } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Upload } from 'lucide-react-native';
import { importProyecto, ImportError } from '@/services/export-import';
import { router } from 'expo-router';
import { useProyectosStore } from '@/store/proyectos';
import { useIdeasStore } from '@/store/ideas';
import { CenteredModal } from '@/components/CenteredModal';
import { UpdateBanner } from '@/components/UpdateBanner';
import { checkForUpdate, type UpdateInfo } from '@/services/update-checker';
import { APP_VERSION } from '@/constants/version';
import type { Proyecto } from '@/db/schema';

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

function ProyectoCard({ proyecto, count, onPress, onDelete }: {
  proyecto: Proyecto;
  count: number;
  onPress: () => void;
  onDelete: () => void;
}) {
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={{ color: '#F5F5F7', fontSize: 16, fontWeight: '700', marginBottom: 4 }}>
            {proyecto.titulo}
          </Text>
          {proyecto.descripcion ? (
            <Text style={{ color: '#A0A0A8', fontSize: 14, lineHeight: 20, marginBottom: 8 }} numberOfLines={2}>
              {proyecto.descripcion}
            </Text>
          ) : null}
          <Text style={{ color: '#6B6B73', fontSize: 12 }}>
            {count} {count === 1 ? 'idea' : 'ideas'} · {formatDate(proyecto.updatedAt)}
          </Text>
        </View>
        <Pressable
          onPress={() =>
            Alert.alert('Borrar proyecto', `¿Borrar "${proyecto.titulo}" y todas sus ideas?`, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Borrar', style: 'destructive', onPress: onDelete },
            ])
          }
          hitSlop={8}
          style={{ padding: 4 }}
        >
          <Text style={{ color: '#FF453A', fontSize: 12, fontWeight: '600' }}>Borrar</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const proyectos = useProyectosStore((s) => s.proyectos);
  const loadProyectos = useProyectosStore((s) => s.load);
  const prependProyecto = useProyectosStore((s) => s.prepend);
  const createProyecto = useProyectosStore((s) => s.create);
  const removeProyecto = useProyectosStore((s) => s.remove);
  const ideas = useIdeasStore((s) => s.ideas);
  const loadIdeas = useIdeasStore((s) => s.load);

  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [importing, setImporting] = useState(false);

  // SPEC-011: check de update al montar el Home.
  useEffect(() => {
    let cancelled = false;
    checkForUpdate(APP_VERSION).then((info) => {
      if (!cancelled) setUpdateInfo(info);
    });
    return () => { cancelled = true; };
  }, []);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of ideas) {
      if (i.proyectoId) map.set(i.proyectoId, (map.get(i.proyectoId) ?? 0) + 1);
    }
    return map;
  }, [ideas]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadProyectos(), loadIdeas()]);
    setRefreshing(false);
  };

  const closeForm = () => {
    setShowForm(false);
    setTitulo('');
    setDescripcion('');
  };

  const onCreate = async () => {
    if (!titulo.trim()) return;
    setSaving(true);
    try {
      const proyecto = await createProyecto({
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
      });
      closeForm();
      router.push(`/(main)/proyectos/${proyecto.id}`);
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      setSaving(false);
    }
  };

  // SPEC-015: importar proyecto desde archivo JSON.
  const handleImport = async () => {
    if (importing) return;
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) {
        setImporting(false);
        return;
      }
      const asset = result.assets?.[0];
      if (!asset) {
        setImporting(false);
        return;
      }
      const json = await FileSystem.readAsStringAsync(asset.uri);
      const importResult = await importProyecto(json);
      // Insertar el proyecto al inicio del store para que aparezca
      // al instante en la lista (loadProyectos() no hace nada si ya cargo).
      prependProyecto(importResult.proyecto);
      Alert.alert(
        'Importado',
        `"${importResult.nuevoTitulo}" con ${importResult.ideasCreadas} ${importResult.ideasCreadas === 1 ? 'idea' : 'ideas'} importadas.`,
        [
          { text: 'Ver proyecto', onPress: () => router.push(`/(main)/proyectos/${importResult.proyectoId}`) },
          { text: 'OK' },
        ],
      );
    } catch (err: any) {
      const msg = err instanceof ImportError ? err.message : (err?.message ?? 'No se pudo importar');
      Alert.alert('Error de importacion', msg);
    } finally {
      setImporting(false);
    }
  };

  // Header de la FlatList = hero con copy + botón "Mis proyectos".
  // Este header scrollea con la lista, así el concepto está siempre presente.
  const Hero = (
    <View style={{ paddingTop: 24, paddingBottom: 24 }}>
      <Text
        style={{
          color: '#FFD60A',
          fontSize: 14,
          fontWeight: '800',
          letterSpacing: 2,
          marginBottom: 8,
        }}
      >
        IDEA COLLECTOR
      </Text>
      <Text
        style={{
          color: '#F5F5F7',
          fontSize: 26,
          fontWeight: '800',
          lineHeight: 32,
          marginBottom: 12,
        }}
      >
        De una idea suelta{'\n'}al prompt de proyecto{'\n'}en menos de 10s
      </Text>
      <Text
        style={{
          color: '#A0A0A8',
          fontSize: 14,
          lineHeight: 22,
          marginBottom: 20,
        }}
      >
        Atrapa las ideas al vuelo desde varias fuentes. Cuando decidas desarrollar
        un proyecto, genera automáticamente un prompt estructurado listo para usar
        con un agente de IA.
      </Text>
      <Pressable
        onPress={() => {
          // Scroll a la lista de proyectos (asume que la lista está abajo).
          // FlatList acepta scrollToOffset si se pasa la ref, pero como simplificación,
          // hacemos un pequeño scroll programático via el input ref. Más simple: si hay
          // proyectos, hace scroll al inicio de la lista; si no hay, abre el form.
          if (proyectos.length > 0) {
            // Sin ref a la lista, le pedimos al usuario que deslice. Como UX minima
            // lo dejamos así; en v0.2 agregamos ref + scrollToOffset.
          } else {
            setShowForm(true);
          }
        }}
        style={({ pressed }) => ({
          backgroundColor: pressed ? '#0066CC' : '#0A84FF',
          paddingVertical: 14,
          paddingHorizontal: 20,
          borderRadius: 8,
          alignSelf: 'flex-start',
        })}
      >
        <Text style={{ color: '#F5F5F7', fontSize: 15, fontWeight: '700' }}>
          {proyectos.length > 0 ? `Mis proyectos (${proyectos.length}) →` : '+ Crear primer proyecto'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#0F1115' }}>
      <FlatList
        data={proyectos}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <ProyectoCard
            proyecto={item}
            count={counts.get(item.id) ?? 0}
            onPress={() => router.push(`/(main)/proyectos/${item.id}`)}
            onDelete={() => removeProyecto(item.id)}
          />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View>
            {updateInfo && (
              <UpdateBanner
                info={updateInfo}
                onDismiss={() => setUpdateInfo(null)}
              />
            )}
            {Hero}
            {proyectos.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ color: '#6B6B73', fontSize: 12, fontWeight: '700', letterSpacing: 1.5, flex: 1 }}>
                  MIS PROYECTOS
                </Text>
                <Text style={{ color: '#6B6B73', fontSize: 12 }}>
                  {proyectos.length} en total
                </Text>
              </View>
            )}
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0A84FF" />
        }
        ListEmptyComponent={
          proyectos.length === 0 ? null : (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ color: '#6B6B73', fontSize: 14, textAlign: 'center' }}>
                No hay proyectos que coincidan.
              </Text>
            </View>
          )
        }
      />

      {/* 📥 Importar (izquierda del Settings) - SPEC-015 */}
      <Pressable
        onPress={handleImport}
        disabled={importing}
        style={{
          position: 'absolute',
          top: 8,
          right: 258,
          backgroundColor: '#252932',
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
          opacity: importing ? 0.5 : 1,
        }}
      >
        <Upload size={18} color="#F5F5F7" strokeWidth={1.8} />
      </Pressable>

      {/* ⚙️ Settings (izquierda del FAB) */}
      <Pressable
        onPress={() => router.push('/(main)/settings' as any)}
        style={{
          position: 'absolute',
          top: 8,
          right: 210,
          backgroundColor: '#252932',
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
        }}
      >
        <Text style={{ color: '#F5F5F7', fontSize: 18 }}>⚙️</Text>
      </Pressable>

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
        <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '700' }}>Nuevo proyecto</Text>
      </Pressable>

      <CenteredModal
        visible={showForm}
        title="Nuevo proyecto"
        onClose={closeForm}
      >
        <Text style={{ color: '#A0A0A8', fontSize: 12, fontWeight: '600', marginBottom: 6 }}>
          NOMBRE
        </Text>
        <TextInput
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ej: App para contadores"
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
        <TextInput
          value={descripcion}
          onChangeText={setDescripcion}
          placeholder="¿Qué resuelve? ¿Para quién?"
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
              {saving ? 'Creando...' : 'Crear y abrir'}
            </Text>
          </Pressable>
        </View>
      </CenteredModal>
    </View>
  );
}